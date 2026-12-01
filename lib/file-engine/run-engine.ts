'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { runPdfEngine } from '@/lib/pdf/pdf-processors';
import { runImageEngine } from '@/lib/images/image-processors';
import { runDocumentEngine } from '@/lib/documents/doc-processors';
import { runSpreadsheetAndSlideEngine } from '@/lib/spreadsheets/sheet-processors';
import { runAudioEngine } from '@/lib/audio/audio-processors';
import { runVideoEngine } from '@/lib/video/video-processors';
import { runArchiveEngine } from '@/lib/archives/archive-processors';
import { runDevAndTextFileEngine } from '@/lib/text/dev-processors';

export type EngineProgressCallback = (percent: number, message?: string) => void;

const PDF_ENGINES = new Set([
  'pdf-merge',
  'pdf-split',
  'pdf-compress',
  'pdf-to-image',
  'image-to-pdf',
  'txt-to-pdf',
  'csv-to-pdf',
  'html-to-pdf',
  'pdf-to-txt',
  'pdf-to-html',
  'pdf-to-csv',
  'pdf-to-docx',
  'pdf-to-xlsx',
  'pdf-to-pptx',
  'pdf-rotate',
  'pdf-crop',
  'pdf-resize',
  'pdf-delete-pages',
  'pdf-extract-pages',
  'pdf-duplicate-pages',
  'pdf-insert-blank',
  'pdf-watermark',
  'pdf-page-numbers',
  'pdf-header-footer',
  'pdf-inspect',
  'pdf-remove-metadata',
  'pdf-page-count',
  'pdf-size-analyze',
  'pdf-compare',
  'pdf-unlock',
  'pdf-protect',
]);

const IMAGE_ENGINES = new Set([
  'image-compress',
  'image-convert',
  'heic-convert',
  'svg-convert',
  'image-bulk-resize',
  'image-circle-crop',
  'image-effects',
  'image-transform',
  'image-watermark',
  'image-filters',
  'image-metadata',
  'image-strip-metadata',
  'image-palette',
  'image-to-base64',
  'base64-to-image',
  'favicon-kit',
  'image-to-ico',
  'passport-photo',
  'social-resize',
  'sprite-sheet',
]);

const DOC_ENGINES = new Set([
  'docx-to-txt',
  'docx-to-html',
  'docx-to-pdf',
  'txt-to-docx',
  'markdown-to-html',
  'markdown-to-pdf',
  'markdown-to-docx',
  'html-to-docx',
  'rtf-to-txt',
  'txt-to-rtf',
  'doc-word-count',
  'text-merge',
  'text-split',
]);

const SHEET_SLIDE_ENGINES = new Set([
  'xlsx-to-csv',
  'csv-to-xlsx',
  'xlsx-to-json',
  'json-to-xlsx',
  'csv-to-json',
  'json-to-csv',
  'xlsx-to-html',
  'csv-dedupe',
  'csv-extract-columns',
  'csv-delimiter',
  'csv-clean',
  'pptx-text',
  'pptx-inspect',
  'pptx-images',
  'pptx-count',
  'pptx-to-pdf',
]);

const AUDIO_ENGINES = new Set([
  'audio-to-wav',
  'audio-webaudio-edit',
  'audio-merge',
  'audio-waveform',
  'ffmpeg-audio',
]);

const VIDEO_ENGINES = new Set(['video-inspect', 'video-frames', 'ffmpeg-video']);

const ARCHIVE_ENGINES = new Set([
  'zip-create',
  'zip-extract',
  'zip-recompress',
  'tar-extract',
  'gzip-compress',
  'gzip-decompress',
  'file-split',
  'file-merge',
  'bulk-rename',
]);

export async function runFileEngine(
  engineId: string,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: EngineProgressCallback,
  signal?: AbortSignal
): Promise<ProcessingReport> {
  if (!files.length) {
    throw new Error('Please add at least one file before processing.');
  }

  if (PDF_ENGINES.has(engineId)) {
    return runPdfEngine(engineId, files, options, onProgress, signal);
  }
  if (IMAGE_ENGINES.has(engineId)) {
    return runImageEngine(engineId, files, options, onProgress, signal);
  }
  if (DOC_ENGINES.has(engineId)) {
    return runDocumentEngine(engineId, files, options, onProgress, signal);
  }
  if (SHEET_SLIDE_ENGINES.has(engineId)) {
    return runSpreadsheetAndSlideEngine(engineId, files, options, onProgress);
  }
  if (AUDIO_ENGINES.has(engineId)) {
    return runAudioEngine(engineId, files, options, onProgress);
  }
  if (VIDEO_ENGINES.has(engineId)) {
    return runVideoEngine(engineId, files, options, onProgress);
  }
  if (ARCHIVE_ENGINES.has(engineId)) {
    return runArchiveEngine(engineId, files, options, onProgress);
  }

  return runDevAndTextFileEngine(engineId, files, options, onProgress);
}

export async function bundleOutputsAsZip(
  outputs: ProcessedFileOutput[]
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const out of outputs) {
    let name = out.fileName;
    const count = usedNames.get(name) ?? 0;
    if (count > 0) {
      const dot = name.lastIndexOf('.');
      name = dot > 0 ? `${name.slice(0, dot)}-${count}${name.slice(dot)}` : `${name}-${count}`;
    }
    usedNames.set(out.fileName, count + 1);
    zip.file(name, await out.blob.arrayBuffer());
  }

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
