'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, formatBytes, replaceExtension, stripExtension } from '@/lib/utils/format';
import { inspectMagicBytes } from '@/lib/validation/file-validation';

export type ProgressCallback = (percent: number, message?: string) => void;

function mimeToExt(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'png';
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error(`Browser could not encode ${mime}.`));
        else resolve(blob);
      },
      mime,
      quality
    );
  });
}

async function decodeToCanvasSource(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Browser failed to decode image format.'));
      el.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Pure TypeScript ICO container builder wrapping PNG frames.
 */
async function buildIcoFromCanvas(source: HTMLCanvasElement, sizes: number[]): Promise<Blob> {
  const frames: Array<{ size: number; bytes: Uint8Array }> = [];
  for (const size of sizes) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const ratio = Math.min(size / source.width, size / source.height);
    const dw = source.width * ratio;
    const dh = source.height * ratio;
    ctx.drawImage(source, (size - dw) / 2, (size - dh) / 2, dw, dh);
    const pngBlob = await canvasToBlob(c, 'image/png', 1);
    frames.push({ size, bytes: new Uint8Array(await pngBlob.arrayBuffer()) });
  }

  const headerSize = 6 + frames.length * 16;
  const totalBytes = headerSize + frames.reduce((s, f) => s + f.bytes.length, 0);
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);

  // ICONDIR
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = ICO
  view.setUint16(4, frames.length, true);

  let dataOffset = headerSize;
  frames.forEach((frame, idx) => {
    const entryOffset = 6 + idx * 16;
    out[entryOffset] = frame.size >= 256 ? 0 : frame.size;
    out[entryOffset + 1] = frame.size >= 256 ? 0 : frame.size;
    out[entryOffset + 2] = 0; // palette
    out[entryOffset + 3] = 0; // reserved
    view.setUint16(entryOffset + 4, 1, true); // color planes
    view.setUint16(entryOffset + 6, 32, true); // bpp
    view.setUint32(entryOffset + 8, frame.bytes.length, true);
    view.setUint32(entryOffset + 12, dataOffset, true);
    out.set(frame.bytes, dataOffset);
    dataOffset += frame.bytes.length;
  });

  return new Blob([out], { type: 'image/x-icon' });
}

/**
 * Lightweight pure-TS JPEG EXIF APP1 parser for common camera/metadata tags.
 */
function parseJpegExif(buffer: ArrayBuffer): Record<string, string | number | boolean> {
  const view = new DataView(buffer);
  const result: Record<string, string | number | boolean> = {};
  if (view.byteLength < 12 || view.getUint16(0) !== 0xffd8) return result;

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset);
    offset += 2;
    if (marker === 0xffda || marker === 0xffd9) break;
    const len = view.getUint16(offset);
    if (marker === 0xffe1 && offset + 8 < view.byteLength) {
      const exifMagic =
        view.getUint32(offset + 2) === 0x45786966 && view.getUint16(offset + 6) === 0x0000;
      if (exifMagic) {
        const tiffStart = offset + 8;
        const byteOrder = view.getUint16(tiffStart);
        const little = byteOrder === 0x4949;
        if (byteOrder === 0x4949 || byteOrder === 0x4d4d) {
          const ifdOffset = view.getUint32(tiffStart + 4, little);
          const dirStart = tiffStart + ifdOffset;
          if (dirStart + 2 < view.byteLength) {
            const entries = view.getUint16(dirStart, little);
            const tagNames: Record<number, string> = {
              0x010f: 'CameraMake',
              0x0110: 'CameraModel',
              0x0112: 'Orientation',
              0x0131: 'Software',
              0x0132: 'DateTime',
              0x8825: 'HasGPSData',
              0x8769: 'HasExifSubIFD',
            };
            for (let i = 0; i < entries; i++) {
              const entryPos = dirStart + 2 + i * 12;
              if (entryPos + 12 > view.byteLength) break;
              const tag = view.getUint16(entryPos, little);
              const type = view.getUint16(entryPos + 2, little);
              const count = view.getUint32(entryPos + 4, little);
              const name = tagNames[tag];
              if (!name) continue;
              if (tag === 0x8825) {
                result.HasGPSData = true;
              } else if (type === 2 && count > 0) {
                const strStart = count <= 4 ? entryPos + 8 : tiffStart + view.getUint32(entryPos + 8, little);
                if (strStart + count <= view.byteLength) {
                  const bytes = new Uint8Array(buffer, strStart, count);
                  const str = new TextDecoder().decode(bytes).replace(/\0+$/, '').trim();
                  if (str) result[name] = str;
                }
              } else if (type === 3 && count === 1) {
                result[name] = view.getUint16(entryPos + 8, little);
              }
            }
          }
        }
      }
    }
    offset += len;
  }
  return result;
}

export async function runImageEngine(
  engineId: string,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: ProgressCallback,
  signal?: AbortSignal
): Promise<ProcessingReport> {
  const checkAbort = () => {
    if (signal?.aborted) throw new Error('Operation cancelled by user.');
  };

  switch (engineId) {
    case 'image-compress': {
      const imageCompression = (await import('browser-image-compression')).default;
      const quality = Math.max(0.15, Math.min(1, Number(options.quality || 80) / 100));
      const maxSizeMB = Math.max(0.03, Number(options.maxSizeMB || 1));
      const maxDim = Number(options.maxWidthOrHeight || 0);
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round((i / files.length) * 90), `Compressing ${file.name}...`);
        const compressed = await imageCompression(file, {
          maxSizeMB,
          maxWidthOrHeight: maxDim > 0 ? maxDim : undefined,
          initialQuality: quality,
          useWebWorker: true,
        });
        outputs.push({
          id: createId('out'),
          fileName: file.name,
          mimeType: compressed.type || file.type,
          blob: compressed,
          size: compressed.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(compressed),
        });
      }

      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-convert':
    case 'image-strip-metadata': {
      const targetFormat = String(options.targetFormat || '');
      const quality = Math.max(0.2, Math.min(1, Number(options.quality || 90) / 100));
      const bg = String(options.backgroundColor || '#ffffff');
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 95), `Processing ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const mime =
          targetFormat ||
          (file.type === 'image/png'
            ? 'image/png'
            : file.type === 'image/webp'
            ? 'image/webp'
            : 'image/jpeg');

        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d')!;
        if (mime === 'image/jpeg') {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);

        const blob = await canvasToBlob(canvas, mime, quality);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, mimeToExt(mime)),
          mimeType: mime,
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'heic-convert': {
      const heic2any = (await import('heic2any')).default;
      const targetMime = String(options.targetFormat || 'image/jpeg');
      const quality = Math.max(0.3, Math.min(1, Number(options.quality || 90) / 100));
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.4) / files.length) * 90), `Decoding HEIC ${file.name}...`);
        const converted = await heic2any({
          blob: file,
          toType: targetMime,
          quality,
        });
        const blob = Array.isArray(converted) ? converted[0] : converted;
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, mimeToExt(targetMime)),
          mimeType: targetMime,
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'svg-convert': {
      const DOMPurify = (await import('dompurify')).default;
      const targetMime = String(options.targetFormat || 'image/png');
      const scale = Math.max(1, Math.min(6, Number(options.scale || 2)));
      const quality = Math.max(0.3, Math.min(1, Number(options.quality || 95) / 100));
      const bg = String(options.backgroundColor || '#ffffff');
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Rasterizing ${file.name}...`);
        const rawSvg = await file.text();
        const safeSvg = DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true, svgFilters: true } });
        const svgBlob = new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' });
        const img = await decodeToCanvasSource(svgBlob);

        const baseW = img.naturalWidth || img.width || 512;
        const baseH = img.naturalHeight || img.height || 512;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(baseW * scale));
        canvas.height = Math.max(1, Math.round(baseH * scale));
        const ctx = canvas.getContext('2d')!;
        if (targetMime === 'image/jpeg') {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob = await canvasToBlob(canvas, targetMime, quality);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, mimeToExt(targetMime)),
          mimeType: targetMime,
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-bulk-resize': {
      const mode = String(options.mode || 'fit-width');
      const targetW = Math.max(10, Number(options.width || 1200));
      const targetH = Math.max(10, Number(options.height || 800));
      const fmtOption = String(options.format || 'keep');
      const quality = Math.max(0.2, Math.min(1, Number(options.quality || 88) / 100));
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Resizing ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;

        let outW = origW;
        let outH = origH;
        if (mode === 'fit-width') {
          outW = Math.min(origW, targetW);
          outH = Math.max(1, Math.round((origH * outW) / origW));
        } else if (mode === 'percent') {
          const factor = Math.max(1, Math.min(500, targetW)) / 100;
          outW = Math.max(1, Math.round(origW * factor));
          outH = Math.max(1, Math.round(origH * factor));
        } else {
          outW = targetW;
          outH = targetH;
        }

        const mime =
          fmtOption === 'keep'
            ? file.type === 'image/png' || file.type === 'image/webp'
              ? file.type
              : 'image/jpeg'
            : fmtOption;

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        const blob = await canvasToBlob(canvas, mime, quality);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, mimeToExt(mime)),
          mimeType: mime,
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-circle-crop': {
      const requested = Number(options.size || 512);
      const borderWidth = Math.max(0, Number(options.borderWidth || 0));
      const borderColor = String(options.borderColor || '#2563eb');
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Cropping ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const side = Math.min(w, h);
        const outSize = requested > 0 ? requested : side;

        const canvas = document.createElement('canvas');
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext('2d')!;
        ctx.save();
        ctx.beginPath();
        ctx.arc(outSize / 2, outSize / 2, outSize / 2 - borderWidth, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, outSize, outSize);
        ctx.restore();

        if (borderWidth > 0) {
          ctx.beginPath();
          ctx.arc(outSize / 2, outSize / 2, outSize / 2 - borderWidth / 2, 0, Math.PI * 2);
          ctx.lineWidth = borderWidth;
          ctx.strokeStyle = borderColor;
          ctx.stroke();
        }

        const blob = await canvasToBlob(canvas, 'image/png', 1);
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-circle.png`,
          mimeType: 'image/png',
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-effects': {
      const effect = String(options.effect || 'rounded');
      const radius = Math.max(0, Number(options.radius || 32));
      const borderWidth = Math.max(2, Number(options.borderWidth || 24));
      const borderColor = String(options.borderColor || '#ffffff');
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Styling ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;

        if (effect === 'border') {
          canvas.width = w + borderWidth * 2;
          canvas.height = h + borderWidth * 2;
          ctx.fillStyle = borderColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, borderWidth, borderWidth);
        } else {
          canvas.width = w;
          canvas.height = h;
          const r = Math.min(radius, w / 2, h / 2);
          ctx.beginPath();
          ctx.roundRect(0, 0, w, h, r);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, 0, 0);
        }

        const blob = await canvasToBlob(canvas, 'image/png', 1);
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-${effect}.png`,
          mimeType: 'image/png',
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-transform': {
      const angle = Number(options.angle || 0);
      const flipH = Boolean(options.flipH);
      const flipV = Boolean(options.flipV);
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Transforming ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const swap = angle === 90 || angle === 270;

        const canvas = document.createElement('canvas');
        canvas.width = swap ? h : w;
        canvas.height = swap ? w : h;
        const ctx = canvas.getContext('2d')!;
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((angle * Math.PI) / 180);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, -w / 2, -h / 2);

        const mime = file.type === 'image/jpeg' ? 'image/jpeg' : file.type === 'image/webp' ? 'image/webp' : 'image/png';
        const blob = await canvasToBlob(canvas, mime, 0.92);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, mimeToExt(mime)),
          mimeType: mime,
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-watermark': {
      const text = String(options.text || '© FileNexa');
      const placement = String(options.placement || 'bottom-right');
      const opacity = Math.max(0.05, Math.min(1, Number(options.opacity || 45) / 100));
      const fontSize = Math.max(10, Number(options.fontSize || 36));
      const color = String(options.color || '#ffffff');
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Watermarking ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.fillStyle = color;
        ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 4;

        if (placement === 'tiled') {
          ctx.translate(w / 2, h / 2);
          ctx.rotate(-Math.PI / 6);
          const stepX = Math.max(180, ctx.measureText(text).width + 80);
          const stepY = Math.max(100, fontSize * 3);
          for (let y = -h; y < h; y += stepY) {
            for (let x = -w; x < w; x += stepX) {
              ctx.fillText(text, x, y);
            }
          }
        } else if (placement === 'center') {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, w / 2, h / 2);
        } else {
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText(text, w - 24, h - 20);
        }
        ctx.restore();

        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const blob = await canvasToBlob(canvas, mime, 0.92);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, mimeToExt(mime)),
          mimeType: mime,
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-filters': {
      const blur = Math.max(0, Number(options.blur ?? 0));
      const pixelate = Math.max(0, Number(options.pixelate ?? 0));
      const grayscale = Math.max(0, Number(options.grayscale ?? 0));
      const brightness = Math.max(10, Number(options.brightness ?? 100));
      const contrast = Math.max(10, Number(options.contrast ?? 100));
      const saturate = Math.max(0, Number(options.saturate ?? 100));
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Filtering ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;

        ctx.filter = `blur(${blur}px) grayscale(${grayscale}%) brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;

        if (pixelate >= 2) {
          const tinyW = Math.max(1, Math.floor(w / pixelate));
          const tinyH = Math.max(1, Math.floor(h / pixelate));
          const tmp = document.createElement('canvas');
          tmp.width = tinyW;
          tmp.height = tinyH;
          const tctx = tmp.getContext('2d')!;
          tctx.filter = ctx.filter;
          tctx.drawImage(img, 0, 0, tinyW, tinyH);
          ctx.filter = 'none';
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tmp, 0, 0, tinyW, tinyH, 0, 0, w, h);
        } else {
          ctx.drawImage(img, 0, 0);
        }

        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const blob = await canvasToBlob(canvas, mime, 0.92);
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-filtered.${mimeToExt(mime)}`,
          mimeType: mime,
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'image-metadata': {
      const file = files[0];
      onProgress(30, 'Inspecting image headers...');
      const img = await decodeToCanvasSource(file);
      const magic = await inspectMagicBytes(file);
      const buffer = await file.arrayBuffer();
      const exif = parseJpegExif(buffer);
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
      const d = gcd(w, h) || 1;

      const report = {
        fileName: file.name,
        fileSizeBytes: file.size,
        fileSizeFormatted: formatBytes(file.size),
        declaredMime: file.type || 'unknown',
        detectedMime: magic.mime || file.type || 'unknown',
        detectedExtension: magic.ext || 'unknown',
        magicBytesHex: magic.hexHeader,
        widthPx: w,
        heightPx: h,
        megapixels: Math.round(((w * h) / 1_000_000) * 100) / 100,
        aspectRatio: `${Math.round(w / d)}:${Math.round(h / d)}`,
        exifTags: Object.keys(exif).length > 0 ? exif : 'No JPEG APP1 EXIF tags found',
      };

      const jsonText = JSON.stringify(report, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-metadata.json`,
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
        summary: `${w}×${h} px (${report.aspectRatio}), ${magic.mime || file.type}.`,
      };
    }

    case 'image-palette': {
      const file = files[0];
      const count = Math.max(3, Math.min(16, Number(options.paletteCount || 8)));
      const img = await decodeToCanvasSource(file);
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = Math.max(1, Math.round((img.height / Math.max(1, img.width)) * 120));
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

      const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
      let totalSampled = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        totalSampled++;
        const qr = Math.round(data[i] / 24) * 24;
        const qg = Math.round(data[i + 1] / 24) * 24;
        const qb = Math.round(data[i + 2] / 24) * 24;
        const key = `${qr},${qg},${qb}`;
        const existing = buckets.get(key);
        if (existing) {
          existing.r += data[i];
          existing.g += data[i + 1];
          existing.b += data[i + 2];
          existing.count++;
        } else {
          buckets.set(key, { r: data[i], g: data[i + 1], b: data[i + 2], count: 1 });
        }
      }

      const palette = Array.from(buckets.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, count)
        .map((b) => {
          const r = Math.min(255, Math.round(b.r / b.count));
          const g = Math.min(255, Math.round(b.g / b.count));
          const bl = Math.min(255, Math.round(b.b / b.count));
          const hex = `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
          return {
            hex,
            rgb: `rgb(${r}, ${g}, ${bl})`,
            coveragePercent: Math.round((b.count / Math.max(1, totalSampled)) * 1000) / 10,
          };
        });

      const jsonText = JSON.stringify({ fileName: file.name, palette }, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-palette.json`,
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
        summary: `Extracted ${palette.length} dominant color swatches.`,
      };
    }

    case 'image-to-base64': {
      const file = files[0];
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const content = `Data URI:\n${dataUrl}\n\nHTML <img>:\n<img src="${dataUrl}" alt="${file.name}" />\n\nCSS background:\nbackground-image: url('${dataUrl}');\n`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-base64.txt`,
            mimeType: 'text/plain',
            blob,
            size: blob.size,
            textPreview: content.slice(0, 6000),
          },
        ],
      };
    }

    case 'base64-to-image': {
      const file = files[0];
      let raw = (await file.text()).trim();
      let mime = 'image/png';
      const match = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
      if (match) {
        mime = match[1];
        raw = raw.slice(match[0].length);
      }
      const bin = atob(raw.replace(/\s+/g, ''));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const tempBlob = new Blob([bytes], { type: mime });
      const magic = await inspectMagicBytes(new File([tempBlob], 'decoded'));
      const finalMime = magic.mime || mime;
      const ext = magic.ext || mimeToExt(finalMime);
      const finalBlob = new Blob([bytes], { type: finalMime });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}.${ext}`,
            mimeType: finalMime,
            blob: finalBlob,
            size: finalBlob.size,
            previewUrl: URL.createObjectURL(finalBlob),
          },
        ],
      };
    }

    case 'favicon-kit': {
      const file = files[0];
      const appName = String(options.appName || 'My Website');
      onProgress(20, 'Rendering favicon sizes...');
      let sourceImg: HTMLImageElement;
      if (file.name.toLowerCase().endsWith('.svg')) {
        const DOMPurify = (await import('dompurify')).default;
        const safeSvg = DOMPurify.sanitize(await file.text(), { USE_PROFILES: { svg: true } });
        sourceImg = await decodeToCanvasSource(new Blob([safeSvg], { type: 'image/svg+xml' }));
      } else {
        sourceImg = await decodeToCanvasSource(file);
      }

      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = 512;
      baseCanvas.height = 512;
      const bctx = baseCanvas.getContext('2d')!;
      bctx.drawImage(sourceImg, 0, 0, 512, 512);

      const renderPng = async (size: number) => {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(sourceImg, 0, 0, size, size);
        return canvasToBlob(c, 'image/png', 1);
      };

      const icoBlob = await buildIcoFromCanvas(baseCanvas, [16, 32, 48]);
      const p16 = await renderPng(16);
      const p32 = await renderPng(32);
      const apple = await renderPng(180);
      const p192 = await renderPng(192);
      const p512 = await renderPng(512);
      const manifest = JSON.stringify(
        {
          name: appName,
          short_name: appName,
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          ],
          theme_color: '#2563eb',
          background_color: '#ffffff',
          display: 'standalone',
        },
        null,
        2
      );

      const outputs: ProcessedFileOutput[] = [
        { id: createId('out'), fileName: 'favicon.ico', mimeType: 'image/x-icon', blob: icoBlob, size: icoBlob.size },
        { id: createId('out'), fileName: 'favicon-16x16.png', mimeType: 'image/png', blob: p16, size: p16.size, previewUrl: URL.createObjectURL(p16) },
        { id: createId('out'), fileName: 'favicon-32x32.png', mimeType: 'image/png', blob: p32, size: p32.size, previewUrl: URL.createObjectURL(p32) },
        { id: createId('out'), fileName: 'apple-touch-icon.png', mimeType: 'image/png', blob: apple, size: apple.size, previewUrl: URL.createObjectURL(apple) },
        { id: createId('out'), fileName: 'icon-192.png', mimeType: 'image/png', blob: p192, size: p192.size, previewUrl: URL.createObjectURL(p192) },
        { id: createId('out'), fileName: 'icon-512.png', mimeType: 'image/png', blob: p512, size: p512.size, previewUrl: URL.createObjectURL(p512) },
        {
          id: createId('out'),
          fileName: 'site.webmanifest',
          mimeType: 'application/manifest+json',
          blob: new Blob([manifest], { type: 'application/manifest+json' }),
          size: manifest.length,
          textPreview: manifest,
        },
      ];

      onProgress(100, 'Done');
      return { outputs, summary: 'Generated favicon.ico (16/32/48px), PNG icons, Apple Touch icon, and site.webmanifest.' };
    }

    case 'image-to-ico': {
      const include256 = options.include256 !== false;
      const sizes = include256 ? [16, 32, 48, 64, 256] : [16, 32, 48, 64];
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Building ICO for ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || img.width || 256;
        c.height = img.naturalHeight || img.height || 256;
        c.getContext('2d')!.drawImage(img, 0, 0);
        const icoBlob = await buildIcoFromCanvas(c, sizes);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'ico'),
          mimeType: 'image/x-icon',
          blob: icoBlob,
          size: icoBlob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'passport-photo': {
      const file = files[0];
      const std = String(options.standard || 'us-2x2');
      const includeSheet = options.includePrintSheet !== false;
      const dims =
        std === 'eu-35x45'
          ? { w: 413, h: 531, label: '35x45mm' }
          : std === 'ca-50x70'
          ? { w: 591, h: 827, label: '50x70mm' }
          : { w: 600, h: 600, label: '2x2in' };

      const img = await decodeToCanvasSource(file);
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const targetAspect = dims.w / dims.h;
      const srcAspect = iw / ih;
      let sx = 0, sy = 0, sw = iw, sh = ih;
      if (srcAspect > targetAspect) {
        sw = ih * targetAspect;
        sx = (iw - sw) / 2;
      } else {
        sh = iw / targetAspect;
        sy = Math.max(0, (ih - sh) * 0.25);
      }

      const single = document.createElement('canvas');
      single.width = dims.w;
      single.height = dims.h;
      single.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, dims.w, dims.h);
      const singleBlob = await canvasToBlob(single, 'image/jpeg', 0.95);

      const outputs: ProcessedFileOutput[] = [
        {
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-passport-${dims.label}.jpg`,
          mimeType: 'image/jpeg',
          blob: singleBlob,
          size: singleBlob.size,
          previewUrl: URL.createObjectURL(singleBlob),
        },
      ];

      if (includeSheet) {
        // 4x6 inch @ 300 DPI = 1800x1200 px
        const sheet = document.createElement('canvas');
        sheet.width = 1800;
        sheet.height = 1200;
        const sctx = sheet.getContext('2d')!;
        sctx.fillStyle = '#ffffff';
        sctx.fillRect(0, 0, 1800, 1200);
        const cols = Math.floor(1720 / (dims.w + 24));
        const rows = Math.floor(1120 / (dims.h + 24));
        const startX = (1800 - cols * (dims.w + 24) + 24) / 2;
        const startY = (1200 - rows * (dims.h + 24) + 24) / 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const dx = startX + c * (dims.w + 24);
            const dy = startY + r * (dims.h + 24);
            sctx.drawImage(single, dx, dy);
            sctx.strokeStyle = '#cbd5e1';
            sctx.lineWidth = 1;
            sctx.strokeRect(dx, dy, dims.w, dims.h);
          }
        }
        const sheetBlob = await canvasToBlob(sheet, 'image/jpeg', 0.95);
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-4x6-print-sheet.jpg`,
          mimeType: 'image/jpeg',
          blob: sheetBlob,
          size: sheetBlob.size,
          previewUrl: URL.createObjectURL(sheetBlob),
        });
      }

      onProgress(100, 'Done');
      return { outputs };
    }

    case 'social-resize': {
      const preset = String(options.preset || 'ig-square');
      const fitMode = String(options.fitMode || 'cover');
      const bgColor = String(options.bgColor || '#0f172a');
      const map: Record<string, [number, number]> = {
        'ig-square': [1080, 1080],
        'ig-portrait': [1080, 1350],
        'ig-story': [1080, 1920],
        'yt-thumb': [1280, 720],
        'og-card': [1200, 630],
      };
      const [tw, th] = map[preset] ?? [1080, 1080];
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Resizing ${file.name}...`);
        const img = await decodeToCanvasSource(file);
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, tw, th);

        if (fitMode === 'contain') {
          const scale = Math.min(tw / iw, th / ih);
          const dw = iw * scale;
          const dh = ih * scale;
          ctx.drawImage(img, (tw - dw) / 2, (th - dh) / 2, dw, dh);
        } else {
          const scale = Math.max(tw / iw, th / ih);
          const dw = iw * scale;
          const dh = ih * scale;
          ctx.drawImage(img, (tw - dw) / 2, (th - dh) / 2, dw, dh);
        }

        const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-${preset}.jpg`,
          mimeType: 'image/jpeg',
          blob,
          size: blob.size,
          originalSize: file.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'sprite-sheet': {
      if (files.length < 2) throw new Error('Upload at least 2 sprite images.');
      const padding = Math.max(0, Number(options.padding ?? 4));
      const imgs = await Promise.all(files.map((f) => decodeToCanvasSource(f)));
      const cellW = Math.max(...imgs.map((im) => im.naturalWidth || im.width));
      const cellH = Math.max(...imgs.map((im) => im.naturalHeight || im.height));
      const requestedCols = Number(options.columns || 0);
      const cols = requestedCols > 0 ? requestedCols : Math.ceil(Math.sqrt(imgs.length));
      const rows = Math.ceil(imgs.length / cols);

      const canvas = document.createElement('canvas');
      canvas.width = cols * (cellW + padding) + padding;
      canvas.height = rows * (cellH + padding) + padding;
      const ctx = canvas.getContext('2d')!;

      const frames: Record<string, { x: number; y: number; width: number; height: number }> = {};
      const cssRules: string[] = [];

      imgs.forEach((im, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = padding + col * (cellW + padding);
        const y = padding + row * (cellH + padding);
        const w = im.naturalWidth || im.width;
        const h = im.naturalHeight || im.height;
        ctx.drawImage(im, x, y);
        const name = stripExtension(files[idx].name);
        frames[name] = { x, y, width: w, height: h };
        cssRules.push(`.sprite-${name.replace(/[^a-zA-Z0-9_-]/g, '-')} { width: ${w}px; height: ${h}px; background: url('sprite-sheet.png') -${x}px -${y}px no-repeat; }`);
      });

      const sheetBlob = await canvasToBlob(canvas, 'image/png', 1);
      const atlasJson = JSON.stringify({ width: canvas.width, height: canvas.height, frames }, null, 2);
      const cssText = cssRules.join('\n');

      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: 'sprite-sheet.png',
            mimeType: 'image/png',
            blob: sheetBlob,
            size: sheetBlob.size,
            previewUrl: URL.createObjectURL(sheetBlob),
          },
          {
            id: createId('out'),
            fileName: 'sprite-atlas.json',
            mimeType: 'application/json',
            blob: new Blob([atlasJson], { type: 'application/json' }),
            size: atlasJson.length,
            textPreview: atlasJson,
          },
          {
            id: createId('out'),
            fileName: 'sprite-sheet.css',
            mimeType: 'text/css',
            blob: new Blob([cssText], { type: 'text/css' }),
            size: cssText.length,
          },
        ],
        summary: `Packed ${imgs.length} sprites into a ${canvas.width}×${canvas.height} PNG atlas.`,
      };
    }

    default:
      throw new Error(`Unknown image engine "${engineId}".`);
  }
}
