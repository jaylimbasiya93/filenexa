'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, formatDuration, replaceExtension, stripExtension } from '@/lib/utils/format';
import { audioBufferToWavBlob } from './wav-encoder';
import { getFFmpeg, readFileBytes } from '@/lib/video/ffmpeg-client';

export type ProgressCallback = (percent: number, message?: string) => void;

async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    const buf = await file.arrayBuffer();
    return await ctx.decodeAudioData(buf);
  } finally {
    await ctx.close();
  }
}

export async function runAudioEngine(
  engineId: string,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: ProgressCallback
): Promise<ProcessingReport> {
  switch (engineId) {
    case 'audio-to-wav': {
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Decoding ${file.name}...`);
        const audioBuf = await decodeAudioFile(file);
        const wavBlob = audioBufferToWavBlob(audioBuf);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'wav'),
          mimeType: 'audio/wav',
          blob: wavBlob,
          size: wavBlob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(wavBlob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'audio-webaudio-edit': {
      const file = files[0];
      const op = String(options.operation || 'trim');
      onProgress(20, 'Decoding audio buffer...');
      const src = await decodeAudioFile(file);
      let outBuf: AudioBuffer;

      if (op === 'trim') {
        const startSec = Math.max(0, Number(options.startSec || 0));
        const endSecRaw = Number(options.endSec || 0);
        const endSec = endSecRaw > 0 ? Math.min(src.duration, endSecRaw) : src.duration;
        if (endSec <= startSec) {
          throw new Error(`End time (${endSec.toFixed(1)}s) must be greater than start time (${startSec.toFixed(1)}s).`);
        }
        const startSample = Math.floor(startSec * src.sampleRate);
        const endSample = Math.floor(endSec * src.sampleRate);
        const len = Math.max(1, endSample - startSample);
        const offline = new OfflineAudioContext(src.numberOfChannels, len, src.sampleRate);
        outBuf = offline.createBuffer(src.numberOfChannels, len, src.sampleRate);
        for (let c = 0; c < src.numberOfChannels; c++) {
          outBuf.getChannelData(c).set(src.getChannelData(c).subarray(startSample, endSample));
        }
      } else if (op === 'reverse') {
        const offline = new OfflineAudioContext(src.numberOfChannels, src.length, src.sampleRate);
        outBuf = offline.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
        for (let c = 0; c < src.numberOfChannels; c++) {
          const data = src.getChannelData(c);
          const dst = outBuf.getChannelData(c);
          for (let i = 0; i < src.length; i++) {
            dst[i] = data[src.length - 1 - i];
          }
        }
      } else if (op === 'speed') {
        const speed = Math.max(0.5, Math.min(2, Number(options.speed || 1.25)));
        const newLen = Math.max(1, Math.floor(src.length / speed));
        const offline = new OfflineAudioContext(src.numberOfChannels, newLen, src.sampleRate);
        const node = offline.createBufferSource();
        node.buffer = src;
        node.playbackRate.value = speed;
        node.connect(offline.destination);
        node.start(0);
        outBuf = await offline.startRendering();
      } else {
        // volume / normalize
        const normalize = Boolean(options.normalize);
        let gain = Math.max(0.1, Number(options.volumePercent || 100) / 100);
        if (normalize) {
          let peak = 0;
          for (let c = 0; c < src.numberOfChannels; c++) {
            const ch = src.getChannelData(c);
            for (let i = 0; i < ch.length; i++) {
              const abs = Math.abs(ch[i]);
              if (abs > peak) peak = abs;
            }
          }
          if (peak > 0.0001) {
            gain = Math.pow(10, -1 / 20) / peak; // -1 dBFS target
          }
        }
        const offline = new OfflineAudioContext(src.numberOfChannels, src.length, src.sampleRate);
        outBuf = offline.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
        for (let c = 0; c < src.numberOfChannels; c++) {
          const ch = src.getChannelData(c);
          const dst = outBuf.getChannelData(c);
          for (let i = 0; i < ch.length; i++) {
            dst[i] = Math.max(-1, Math.min(1, ch[i] * gain));
          }
        }
      }

      onProgress(85, 'Encoding WAV...');
      const wavBlob = audioBufferToWavBlob(outBuf);
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-${op}.wav`,
            mimeType: 'audio/wav',
            blob: wavBlob,
            size: wavBlob.size,
            previewUrl: URL.createObjectURL(wavBlob),
          },
        ],
        summary: `Processed ${formatDuration(outBuf.duration)} audio (${outBuf.sampleRate} Hz, ${outBuf.numberOfChannels} ch).`,
      };
    }

    case 'audio-merge': {
      if (files.length < 2) throw new Error('Upload at least 2 audio clips to merge.');
      const decoded: AudioBuffer[] = [];
      for (let i = 0; i < files.length; i++) {
        onProgress(Math.round(((i + 0.5) / files.length) * 60), `Decoding ${files[i].name}...`);
        decoded.push(await decodeAudioFile(files[i]));
      }
      const targetRate = decoded[0].sampleRate;
      const targetChannels = Math.max(...decoded.map((d) => d.numberOfChannels));

      // Resample any mismatched sampleRate tracks via OfflineAudioContext
      const normalized: AudioBuffer[] = [];
      for (const buf of decoded) {
        if (buf.sampleRate === targetRate && buf.numberOfChannels === targetChannels) {
          normalized.push(buf);
        } else {
          const targetLen = Math.ceil(buf.duration * targetRate);
          const off = new OfflineAudioContext(targetChannels, targetLen, targetRate);
          const srcNode = off.createBufferSource();
          srcNode.buffer = buf;
          srcNode.connect(off.destination);
          srcNode.start(0);
          normalized.push(await off.startRendering());
        }
      }

      const totalLength = normalized.reduce((s, b) => s + b.length, 0);
      const off = new OfflineAudioContext(targetChannels, totalLength, targetRate);
      const merged = off.createBuffer(targetChannels, totalLength, targetRate);
      let cursor = 0;
      for (const buf of normalized) {
        for (let c = 0; c < targetChannels; c++) {
          merged.getChannelData(c).set(buf.getChannelData(c % buf.numberOfChannels), cursor);
        }
        cursor += buf.length;
      }

      const wavBlob = audioBufferToWavBlob(merged);
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: 'merged-audio.wav',
            mimeType: 'audio/wav',
            blob: wavBlob,
            size: wavBlob.size,
            previewUrl: URL.createObjectURL(wavBlob),
          },
        ],
        summary: `Merged ${files.length} tracks into ${formatDuration(merged.duration)} WAV.`,
      };
    }

    case 'audio-waveform': {
      const file = files[0];
      const waveColor = String(options.waveColor || '#2563eb');
      const bgColor = String(options.bgColor || '#f8fafc');
      const buf = await decodeAudioFile(file);
      const data = buf.getChannelData(0);

      const width = 1200;
      const height = 320;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);

      const bars = 240;
      const step = Math.max(1, Math.floor(data.length / bars));
      const barWidth = width / bars;
      ctx.fillStyle = waveColor;

      for (let i = 0; i < bars; i++) {
        let peak = 0;
        const start = i * step;
        for (let j = 0; j < step && start + j < data.length; j++) {
          const v = Math.abs(data[start + j]);
          if (v > peak) peak = v;
        }
        const barH = Math.max(4, peak * (height - 40));
        ctx.fillRect(i * barWidth + 1, (height - barH) / 2, Math.max(2, barWidth - 2), barH);
      }

      const pngBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
      );
      const info = JSON.stringify(
        {
          fileName: file.name,
          durationSeconds: Math.round(buf.duration * 100) / 100,
          durationFormatted: formatDuration(buf.duration),
          sampleRateHz: buf.sampleRate,
          channels: buf.numberOfChannels,
          totalSamples: buf.length,
        },
        null,
        2
      );

      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-waveform.png`,
            mimeType: 'image/png',
            blob: pngBlob,
            size: pngBlob.size,
            previewUrl: URL.createObjectURL(pngBlob),
          },
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-audio-info.json`,
            mimeType: 'application/json',
            blob: new Blob([info], { type: 'application/json' }),
            size: info.length,
            textPreview: info,
          },
        ],
        summary: `${formatDuration(buf.duration)} • ${buf.sampleRate} Hz • ${buf.numberOfChannels} channel(s)`,
      };
    }

    case 'ffmpeg-audio': {
      const file = files[0];
      const targetFormat = String(options.targetFormat || 'mp3');
      const bitrate = String(options.bitrate || '192k');
      const mono = Boolean(options.mono);
      const ffmpeg = await getFFmpeg(onProgress);

      const inName = `input-${Date.now()}.${file.name.split('.').pop() || 'wav'}`;
      const outName = `output-${Date.now()}.${targetFormat}`;

      const progressHandler = ({ progress }: { progress: number }) => {
        onProgress(Math.min(98, Math.max(10, Math.round(progress * 100))), `Transcoding to ${targetFormat.toUpperCase()}...`);
      };
      ffmpeg.on('progress', progressHandler);

      try {
        await ffmpeg.writeFile(inName, await readFileBytes(file));
        const args = ['-i', inName, '-vn'];
        if (mono) args.push('-ac', '1');
        args.push('-b:a', bitrate, outName);
        const exitCode = await ffmpeg.exec(args);
        if (exitCode !== 0) throw new Error('FFmpeg failed to encode the audio stream.');
        const data = await ffmpeg.readFile(outName);
        const raw = data instanceof Uint8Array ? new Uint8Array(data) : new TextEncoder().encode(data);
        const mime = targetFormat === 'ogg' ? 'audio/ogg' : 'audio/mpeg';
        const blob = new Blob([raw], { type: mime });
        onProgress(100, 'Done');
        return {
          outputs: [
            {
              id: createId('out'),
              fileName: replaceExtension(file.name, targetFormat),
              mimeType: mime,
              blob,
              size: blob.size,
              originalSize: file.size,
              previewUrl: URL.createObjectURL(blob),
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
      throw new Error(`Unknown audio engine "${engineId}".`);
  }
}
