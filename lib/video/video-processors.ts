'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, formatBytes, formatDuration, replaceExtension, stripExtension } from '@/lib/utils/format';
import { inspectMagicBytes } from '@/lib/validation/file-validation';
import { getFFmpeg, readFileBytes } from './ffmpeg-client';

export type ProgressCallback = (percent: number, message?: string) => void;

async function readVideoMetadata(file: File): Promise<{
  width: number;
  height: number;
  duration: number;
}> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  try {
    return await new Promise((resolve, reject) => {
      video.onloadedmetadata = () => {
        resolve({
          width: video.videoWidth,
          height: video.videoHeight,
          duration: video.duration,
        });
      };
      video.onerror = () => reject(new Error('Browser could not decode this video format.'));
      video.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function runVideoEngine(
  engineId: string,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: ProgressCallback
): Promise<ProcessingReport> {
  switch (engineId) {
    case 'video-inspect': {
      const file = files[0];
      onProgress(35, 'Reading video metadata...');
      const meta = await readVideoMetadata(file);
      const magic = await inspectMagicBytes(file);
      const bitrateKbps =
        meta.duration > 0 ? Math.round((file.size * 8) / meta.duration / 1000) : null;

      const info = {
        fileName: file.name,
        fileSizeBytes: file.size,
        fileSizeFormatted: formatBytes(file.size),
        declaredMime: file.type || 'unknown',
        detectedMime: magic.mime || file.type || 'unknown',
        magicBytesHex: magic.hexHeader,
        resolution: `${meta.width}×${meta.height}`,
        width: meta.width,
        height: meta.height,
        durationSeconds: Math.round(meta.duration * 100) / 100,
        durationFormatted: formatDuration(meta.duration),
        estimatedBitrateKbps: bitrateKbps,
      };
      const jsonText = JSON.stringify(info, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-video-info.json`,
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
        summary: `${meta.width}×${meta.height} • ${formatDuration(meta.duration)} • ~${bitrateKbps ?? '?'} kbps`,
      };
    }

    case 'video-frames': {
      const file = files[0];
      const count = Math.max(1, Math.min(30, Number(options.frameCount || 6)));
      const format = String(options.format || 'image/png');
      const ext = format === 'image/jpeg' ? 'jpg' : 'png';

      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;

      try {
        await new Promise<void>((resolve, reject) => {
          video.onloadeddata = () => resolve();
          video.onerror = () => reject(new Error('Browser cannot decode this video codec for frame capture.'));
          video.src = url;
        });

        const duration = video.duration || 1;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d')!;
        const outputs: ProcessedFileOutput[] = [];
        const base = stripExtension(file.name);

        for (let i = 0; i < count; i++) {
          const ts = count === 1 ? duration * 0.2 : (duration * (i + 0.5)) / count;
          onProgress(Math.round(((i + 1) / count) * 95), `Capturing frame ${i + 1} of ${count}...`);
          await new Promise<void>((resolve) => {
            video.onseeked = () => resolve();
            video.currentTime = Math.min(duration - 0.05, Math.max(0, ts));
          });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error('Frame capture failed'))),
              format,
              0.92
            )
          );
          outputs.push({
            id: createId('out'),
            fileName: `${base}-frame-${String(i + 1).padStart(2, '0')}.${ext}`,
            mimeType: format,
            blob,
            size: blob.size,
            previewUrl: URL.createObjectURL(blob),
          });
        }

        onProgress(100, 'Done');
        return {
          outputs,
          summary: `Captured ${outputs.length} ${canvas.width}×${canvas.height} frame(s).`,
        };
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    case 'ffmpeg-video': {
      const file = files[0];
      const op = String(options.operation || 'compress');
      const ffmpeg = await getFFmpeg(onProgress);
      const srcExt = file.name.split('.').pop()?.toLowerCase() || 'mp4';
      const inName = `in-${Date.now()}.${srcExt}`;

      let outExt = 'mp4';
      let outMime = 'video/mp4';
      const args: string[] = ['-i', inName];

      if (op === 'convert') {
        const target = String(options.targetFormat || 'mp4');
        const q = String(options.quality || 'medium');
        outExt = target;
        outMime = target === 'webm' ? 'video/webm' : 'video/mp4';
        if (target === 'webm') {
          args.push('-c:v', 'libvpx', '-crf', q === 'high' ? '20' : q === 'fast' ? '34' : '28', '-b:v', '0', '-c:a', 'libvorbis');
        } else {
          args.push('-c:v', 'libx264', '-preset', q === 'fast' ? 'ultrafast' : 'veryfast', '-crf', q === 'high' ? '20' : '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac');
        }
      } else if (op === 'compress') {
        const crf = String(options.crf || 28);
        const maxH = String(options.maxHeight || '720');
        if (maxH !== 'keep') {
          args.push('-vf', `scale=-2:'min(${maxH},ih)'`);
        }
        args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k');
      } else if (op === 'trim') {
        const startSec = Math.max(0, Number(options.startSec || 0));
        const durSec = Math.max(0.5, Number(options.durationSec || 10));
        args.unshift('-ss', String(startSec));
        args.push('-t', String(durSec), '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac');
      } else if (op === 'rotate') {
        const angle = String(options.angle || '90');
        const vf = angle === '180' ? 'transpose=2,transpose=2' : angle === '270' ? 'transpose=2' : 'transpose=1';
        args.push('-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'copy');
      } else if (op === 'speed') {
        const speed = Math.max(0.5, Math.min(2, Number(options.speed || 1.5)));
        const pts = (1 / speed).toFixed(3);
        args.push('-filter:v', `setpts=${pts}*PTS`, '-filter:a', `atempo=${speed}`, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p');
      } else if (op === 'mute') {
        outExt = srcExt === 'webm' ? 'webm' : 'mp4';
        outMime = outExt === 'webm' ? 'video/webm' : 'video/mp4';
        args.push('-c:v', 'copy', '-an');
      } else if (op === 'extract-audio') {
        const af = String(options.audioFormat || 'mp3');
        outExt = af === 'wav' ? 'wav' : 'mp3';
        outMime = af === 'wav' ? 'audio/wav' : 'audio/mpeg';
        args.push('-vn');
        if (outExt === 'mp3') args.push('-b:a', '192k');
      } else if (op === 'to-gif') {
        outExt = 'gif';
        outMime = 'image/gif';
        const fps = Math.max(5, Math.min(24, Number(options.fps || 12)));
        const width = Math.max(160, Math.min(960, Number(options.width || 480)));
        const maxDur = Math.max(1, Math.min(30, Number(options.maxDuration || 10)));
        args.push(
          '-t',
          String(maxDur),
          '-vf',
          `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`
        );
      }

      const outName = `out-${Date.now()}.${outExt}`;
      args.push(outName);

      const progressHandler = ({ progress }: { progress: number }) => {
        onProgress(Math.min(98, Math.max(10, Math.round(progress * 100))), 'Processing video with FFmpeg.wasm...');
      };
      ffmpeg.on('progress', progressHandler);

      try {
        await ffmpeg.writeFile(inName, await readFileBytes(file));
        const code = await ffmpeg.exec(args);
        if (code !== 0) {
          throw new Error('FFmpeg returned a non-zero exit code. The input codec or resolution may exceed browser WASM limits.');
        }
        const data = await ffmpeg.readFile(outName);
        const raw = data instanceof Uint8Array ? new Uint8Array(data) : new TextEncoder().encode(data);
        const blob = new Blob([raw], { type: outMime });
        onProgress(100, 'Done');
        return {
          outputs: [
            {
              id: createId('out'),
              fileName: replaceExtension(file.name, outExt),
              mimeType: outMime,
              blob,
              size: blob.size,
              originalSize: file.size,
              previewUrl: outMime.startsWith('image/') || outMime.startsWith('audio/') || outMime.startsWith('video/') ? URL.createObjectURL(blob) : undefined,
            },
          ],
        };
      } finally {
        ffmpeg.off('progress', progressHandler);
        await ffmpeg.deleteFile(inName).catch(() => {});
        await ffmpeg.deleteFile(outName).catch(() => {});
      }
    }

    default:
      throw new Error(`Unknown video engine "${engineId}".`);
  }
}
