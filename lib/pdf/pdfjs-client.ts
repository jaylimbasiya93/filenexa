'use client';

import type * as PdfJsTypes from 'pdfjs-dist';

let pdfjsPromise: Promise<typeof PdfJsTypes> | null = null;

export async function getPdfJs(): Promise<typeof PdfJsTypes> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((pdfjs) => {
      if (typeof window !== 'undefined') {
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      }
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export async function loadPdfDocument(
  data: ArrayBuffer | Uint8Array,
  password?: string
) {
  const pdfjs = await getPdfJs();
  const bytes = data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data);
  const loadingTask = pdfjs.getDocument({
    data: bytes,
    password: password || undefined,
  });
  return loadingTask.promise;
}

export async function closePdfDocument(
  doc: PdfJsTypes.PDFDocumentProxy | null | undefined
): Promise<void> {
  if (!doc) return;
  const maybeDestroy = doc as unknown as { destroy?: () => Promise<void> };
  if (typeof maybeDestroy.destroy === 'function') {
    await maybeDestroy.destroy().catch(() => {});
  } else {
    await doc.cleanup().catch(() => {});
  }
}

export async function renderPdfPageToCanvas(
  pdfDoc: PdfJsTypes.PDFDocumentProxy,
  pageNumber: number,
  scale = 1.5,
  canvas?: HTMLCanvasElement
): Promise<HTMLCanvasElement> {
  const page = await pdfDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const targetCanvas = canvas ?? document.createElement('canvas');
  targetCanvas.width = Math.max(1, Math.floor(viewport.width));
  targetCanvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) throw new Error('Unable to acquire 2D canvas context');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

  await page.render({
    canvasContext: ctx,
    canvas: targetCanvas,
    viewport,
  }).promise;

  page.cleanup();
  return targetCanvas;
}

export interface ExtractedPdfLine {
  text: string;
  y: number;
  cells: Array<{ x: number; text: string; height: number }>;
}

export async function extractPdfPageLines(
  pdfDoc: PdfJsTypes.PDFDocumentProxy,
  pageNumber: number
): Promise<ExtractedPdfLine[]> {
  const page = await pdfDoc.getPage(pageNumber);
  const content = await page.getTextContent();
  const items = content.items as Array<{
    str?: string;
    transform?: number[];
    height?: number;
  }>;

  const lineBuckets: Array<{ y: number; cells: Array<{ x: number; text: string; height: number }> }> = [];

  for (const item of items) {
    const str = item.str ?? '';
    if (!str.trim()) continue;
    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;
    const height = item.height || Math.abs(item.transform?.[3] ?? 12) || 12;

    const bucket = lineBuckets.find((b) => Math.abs(b.y - y) <= Math.max(3, height * 0.45));
    if (bucket) {
      bucket.cells.push({ x, text: str, height });
    } else {
      lineBuckets.push({ y, cells: [{ x, text: str, height }] });
    }
  }

  lineBuckets.sort((a, b) => b.y - a.y);

  const lines = lineBuckets.map((bucket) => {
    bucket.cells.sort((a, b) => a.x - b.x);
    let combined = '';
    let prevEnd = -1;
    for (const cell of bucket.cells) {
      if (prevEnd >= 0 && cell.x - prevEnd > 4 && !combined.endsWith(' ')) {
        combined += ' ';
      }
      combined += cell.text;
      prevEnd = cell.x + cell.text.length * (cell.height * 0.45);
    }
    return {
      text: combined.trim(),
      y: bucket.y,
      cells: bucket.cells,
    };
  });

  page.cleanup();
  return lines;
}
