'use client';

export interface FFmpegClient {
  loaded: boolean;
  on: (event: 'progress' | 'log', cb: (data: { progress: number }) => void) => void;
  off: (event: 'progress' | 'log', cb: (data: { progress: number }) => void) => void;
  load: (config: { coreURL: string; wasmURL: string }) => Promise<void>;
  writeFile: (path: string, data: Uint8Array) => Promise<void>;
  readFile: (path: string) => Promise<Uint8Array | string>;
  deleteFile: (path: string) => Promise<void>;
  exec: (args: string[]) => Promise<number>;
}

declare global {
  interface Window {
    FFmpegWASM?: {
      FFmpeg: new () => FFmpegClient;
    };
  }
}

let ffmpegInstance: FFmpegClient | null = null;
let ffmpegLoading: Promise<FFmpegClient> | null = null;

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.FFmpegWASM?.FFmpeg) {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

async function fetchAsBlobURL(url: string, mimeType: string): Promise<string> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch ${url} (${resp.status})`);
  const buf = await resp.arrayBuffer();
  return URL.createObjectURL(new Blob([buf], { type: mimeType }));
}

export async function getFFmpeg(
  onProgress?: (percent: number, message?: string) => void
): Promise<FFmpegClient> {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }
  if (!ffmpegLoading) {
    ffmpegLoading = (async () => {
      onProgress?.(5, 'Loading FFmpeg.wasm codec engine...');
      await loadScriptOnce('/ffmpeg/ffmpeg.js');
      const FFmpegCtor = window.FFmpegWASM?.FFmpeg;
      if (!FFmpegCtor) {
        throw new Error('FFmpeg.wasm failed to initialize in browser.');
      }
      const ffmpeg = new FFmpegCtor();
      const coreURL = await fetchAsBlobURL('/ffmpeg/ffmpeg-core.js', 'text/javascript');
      const wasmURL = await fetchAsBlobURL('/ffmpeg/ffmpeg-core.wasm', 'application/wasm');
      await ffmpeg.load({ coreURL, wasmURL });
      ffmpegInstance = ffmpeg;
      return ffmpeg;
    })();
  }
  return ffmpegLoading;
}

export async function readFileBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
