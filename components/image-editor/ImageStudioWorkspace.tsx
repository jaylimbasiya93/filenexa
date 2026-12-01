'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal,
  FlipVertical,
  Lock,
  RotateCcw,
  RotateCw,
  Unlock,
  Upload,
} from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { calcSavingsPercent, downloadBlob, formatBytes, stripExtension } from '@/lib/utils/format';
import { recordRecentTool } from '@/lib/storage/recent-tools';

export function ImageStudioWorkspace({ tool }: { tool: ToolDefinition }) {
  const [file, setFile] = useState<File | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);

  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [lockAspect, setLockAspect] = useState(true);

  const [cropAspect, setCropAspect] = useState<'free' | '1:1' | '16:9' | '4:3' | '3:2'>('free');
  const [cropZoom, setCropZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [radius, setRadius] = useState(0);
  const [blur, setBlur] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);

  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/webp');
  const [quality, setQuality] = useState(88);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const loadImageFile = async (f: File) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setFile(f);
      setImgEl(img);
      setOrigW(img.naturalWidth);
      setOrigH(img.naturalHeight);
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setCropZoom(100);
      setFormat(
        f.type === 'image/png'
          ? 'image/png'
          : f.type === 'image/jpeg'
          ? 'image/jpeg'
          : 'image/webp'
      );
      URL.revokeObjectURL(url);
      void recordRecentTool(tool.slug);
    };
    img.src = url;
  };

  useEffect(() => {
    if (!imgEl) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const swap = rotation === 90 || rotation === 270;
      const outW = Math.max(1, width);
      const outH = Math.max(1, height);

      const iw = imgEl.naturalWidth;
      const ih = imgEl.naturalHeight;
      let sw = iw;
      let sh = ih;

      if (cropAspect !== 'free') {
        const [aw, ah] = cropAspect.split(':').map(Number);
        const ratio = aw / ah;
        if (iw / ih > ratio) {
          sw = ih * ratio;
          sh = ih;
        } else {
          sw = iw;
          sh = iw / ratio;
        }
      }
      const zoomFactor = Math.max(20, Math.min(100, cropZoom)) / 100;
      sw = sw * zoomFactor;
      sh = sh * zoomFactor;
      const sx = (iw - sw) / 2;
      const sy = (ih - sh) / 2;

      const canvas = document.createElement('canvas');
      canvas.width = swap ? outH : outW;
      canvas.height = swap ? outW : outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (radius > 0) {
        ctx.beginPath();
        ctx.roundRect(0, 0, canvas.width, canvas.height, Math.min(radius, canvas.width / 2, canvas.height / 2));
        ctx.closePath();
        ctx.clip();
      }

      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.filter = `blur(${blur}px) grayscale(${grayscale}%) brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(imgEl, sx, sy, sw, sh, -outW / 2, -outH / 2, outW, outH);

      canvas.toBlob(
        (blob) => {
          if (cancelled || !blob) return;
          setOutputBlob(blob);
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        },
        format,
        quality / 100
      );
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    blur,
    brightness,
    contrast,
    cropAspect,
    cropZoom,
    flipH,
    flipV,
    format,
    grayscale,
    height,
    imgEl,
    quality,
    radius,
    rotation,
    saturate,
    width,
  ]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleWidthChange = (nextW: number) => {
    const clean = Math.max(1, Math.min(10000, nextW || 1));
    setWidth(clean);
    if (lockAspect && origW > 0) {
      setHeight(Math.max(1, Math.round((clean * origH) / origW)));
    }
  };

  const handleHeightChange = (nextH: number) => {
    const clean = Math.max(1, Math.min(10000, nextH || 1));
    setHeight(clean);
    if (lockAspect && origH > 0) {
      setWidth(Math.max(1, Math.round((clean * origW) / origH)));
    }
  };

  if (!file) {
    return (
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f && f.type.startsWith('image/')) void loadImageFile(f);
        }}
        className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-12 text-center dark:border-slate-700 dark:bg-slate-900/50"
      >
        <input
          ref={inputRef}
          type="file"
          accept={tool.accept}
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadImageFile(f);
          }}
        />
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-blue-400 dark:ring-slate-700">
          <Upload className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
          Open an Image in Interactive Studio
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Resize, crop by aspect ratio, rotate, flip, adjust filters, and compare exact file size before downloading.
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Upload className="h-4 w-4" /> Select Image
        </button>
      </div>
    );
  }

  const ext = format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';
  const savings = outputBlob ? calcSavingsPercent(file.size, outputBlob.size) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Live Preview Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-white">{file.name}</span> •{' '}
            Original {origW}×{origH} ({formatBytes(file.size)})
          </div>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              setImgEl(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Change Image
          </button>
        </div>

        <div className="mt-4 flex min-h-[380px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[repeating-conic-gradient(#f1f5f9_0%_25%,transparent_0%_50%)] bg-[length:20px_20px] p-4 dark:border-slate-800 dark:bg-slate-950">
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Live image studio preview"
              className="max-h-[420px] max-w-full object-contain shadow"
            />
          )}
        </div>

        {outputBlob && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs dark:bg-slate-800/60">
            <div>
              <span className="text-slate-500">Output: </span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {width}×{height} • {formatBytes(outputBlob.size)}
              </span>{' '}
              <span
                className={`ml-1 rounded-full px-2 py-0.5 font-medium ${
                  savings > 0
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {savings > 0 ? `${savings}% smaller` : `${Math.abs(savings)}% larger`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => downloadBlob(outputBlob, `${stripExtension(file.name)}-edited.${ext}`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" /> Download {ext.toUpperCase()}
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="border-b border-slate-100 pb-2 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
          Dimensions, Crop & Filters
        </h3>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">Width (px)</label>
            <input
              type="number"
              min={1}
              max={10000}
              value={width}
              onChange={(e) => handleWidthChange(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">Height (px)</label>
            <input
              type="number"
              min={1}
              max={10000}
              value={height}
              onChange={(e) => handleHeightChange(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLockAspect((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400"
        >
          {lockAspect ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          {lockAspect ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}
        </button>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">Crop Aspect</label>
            <select
              value={cropAspect}
              onChange={(e) => setCropAspect(e.target.value as typeof cropAspect)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="free">Original / Free</option>
              <option value="1:1">1:1 Square</option>
              <option value="16:9">16:9 Widescreen</option>
              <option value="4:3">4:3 Standard</option>
              <option value="3:2">3:2 Photo</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">
              Center Crop ({cropZoom}%)
            </label>
            <input
              type="range"
              min={30}
              max={100}
              value={cropZoom}
              onChange={(e) => setCropZoom(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
          </button>
          <button
            type="button"
            onClick={() => setFlipH((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              flipH ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <FlipHorizontal className="h-3.5 w-3.5" /> Flip H
          </button>
          <button
            type="button"
            onClick={() => setFlipV((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              flipV ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <FlipVertical className="h-3.5 w-3.5" /> Flip V
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {[
            { label: 'Corner Radius', val: radius, set: setRadius, min: 0, max: 200, unit: 'px' },
            { label: 'Blur', val: blur, set: setBlur, min: 0, max: 20, unit: 'px' },
            { label: 'Grayscale', val: grayscale, set: setGrayscale, min: 0, max: 100, unit: '%' },
            { label: 'Brightness', val: brightness, set: setBrightness, min: 40, max: 180, unit: '%' },
            { label: 'Contrast', val: contrast, set: setContrast, min: 40, max: 180, unit: '%' },
            { label: 'Saturation', val: saturate, set: setSaturate, min: 0, max: 200, unit: '%' },
          ].map((s) => (
            <div key={s.label}>
              <div className="flex justify-between">
                <span className="font-medium text-slate-700 dark:text-slate-300">{s.label}</span>
                <span className="font-mono text-slate-500">
                  {s.val}
                  {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                value={s.val}
                onChange={(e) => s.set(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as typeof format)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="image/webp">WebP</option>
              <option value="image/png">PNG (Lossless)</option>
              <option value="image/jpeg">JPG</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">
              Quality ({quality}%)
            </label>
            <input
              type="range"
              min={30}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
