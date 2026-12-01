'use client';

import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, formatBytes, replaceExtension, stripExtension } from '@/lib/utils/format';
import { closePdfDocument, extractPdfPageLines, loadPdfDocument, renderPdfPageToCanvas } from './pdfjs-client';
import { encryptPdfWithPassword } from './pdf-encrypt';

export type ProgressCallback = (percent: number, message?: string) => void;

function parseHexColor(hex: string) {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if ([r, g, b].every((n) => !Number.isNaN(n))) {
      return rgb(r, g, b);
    }
  }
  return rgb(0.2, 0.2, 0.2);
}

function parsePageSelection(input: string, totalPages: number): number[] {
  if (!input.trim()) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const set = new Set<number>();
  const parts = input.split(',');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Math.max(1, parseInt(startStr.trim(), 10));
      const end = Math.min(totalPages, parseInt(endStr.trim(), 10));
      if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end) {
        for (let p = start; p <= end; p++) set.add(p);
      }
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= totalPages) {
        set.add(num);
      }
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

function parsePageGroups(input: string, totalPages: number): number[][] {
  const groups: number[][] = [];
  for (const rawPart of input.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    const list = parsePageSelection(part, totalPages);
    if (list.length > 0) groups.push(list);
  }
  return groups;
}

function toPdfBlob(bytes: Uint8Array): Blob {
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error(`Browser failed to encode ${mime}`));
        else resolve(blob);
      },
      mime,
      quality
    );
  });
}

async function imageFileToCanvasBytes(file: File): Promise<{ bytes: Uint8Array; kind: 'jpg' | 'png'; width: number; height: number }> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === 'image/jpeg' || name.endsWith('.jpg') || name.endsWith('.jpeg')) {
    const bmp = await createImageBitmap(file);
    const width = bmp.width;
    const height = bmp.height;
    bmp.close();
    return { bytes, kind: 'jpg', width, height };
  }
  if (type === 'image/png' || name.endsWith('.png')) {
    const bmp = await createImageBitmap(file);
    const width = bmp.width;
    const height = bmp.height;
    bmp.close();
    return { bytes, kind: 'png', width, height };
  }

  const bmp = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const pngBlob = await canvasToBlob(canvas, 'image/png', 1);
  return {
    bytes: new Uint8Array(await pngBlob.arrayBuffer()),
    kind: 'png',
    width: canvas.width,
    height: canvas.height,
  };
}

export async function runPdfEngine(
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
    case 'pdf-merge': {
      if (files.length < 2) throw new Error('Please upload at least 2 PDF files to merge.');
      const merged = await PDFDocument.create();
      let totalInputSize = 0;
      let totalPages = 0;

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        totalInputSize += file.size;
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Merging ${file.name}...`);
        const src = await PDFDocument.load(await file.arrayBuffer());
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
        totalPages += copied.length;
      }

      onProgress(95, 'Saving merged PDF...');
      const bytes = await merged.save();
      const blob = toPdfBlob(bytes);
      const outputName = String(options.outputName || 'merged-document.pdf').endsWith('.pdf')
        ? String(options.outputName || 'merged-document.pdf')
        : `${options.outputName}.pdf`;

      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: outputName,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: totalInputSize,
          },
        ],
        summary: `Merged ${files.length} PDFs (${totalPages} total pages).`,
      };
    }

    case 'pdf-split': {
      const file = files[0];
      onProgress(10, 'Reading PDF structure...');
      const src = await PDFDocument.load(await file.arrayBuffer());
      const total = src.getPageCount();
      const mode = String(options.mode || 'every-page');
      const base = stripExtension(file.name);

      let pageGroups: number[][] = [];
      if (mode === 'every-page') {
        pageGroups = Array.from({ length: total }, (_, i) => [i + 1]);
      } else if (mode === 'ranges') {
        pageGroups = parsePageGroups(String(options.ranges || '1'), total);
        if (!pageGroups.length) throw new Error('No valid page ranges matched the document.');
      } else {
        const chunkSize = Math.max(1, Number(options.chunkSize || 2));
        for (let i = 1; i <= total; i += chunkSize) {
          const group: number[] = [];
          for (let p = i; p < i + chunkSize && p <= total; p++) group.push(p);
          pageGroups.push(group);
        }
      }

      const outputs: ProcessedFileOutput[] = [];
      for (let g = 0; g < pageGroups.length; g++) {
        checkAbort();
        const group = pageGroups[g];
        onProgress(Math.round(15 + (g / pageGroups.length) * 80), `Creating part ${g + 1} of ${pageGroups.length}...`);
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(
          src,
          group.map((p) => p - 1)
        );
        copied.forEach((p) => outDoc.addPage(p));
        const bytes = await outDoc.save();
        const blob = toPdfBlob(bytes);
        const label = group.length === 1 ? `page-${group[0]}` : `pages-${group[0]}-${group[group.length - 1]}`;
        outputs.push({
          id: createId('out'),
          fileName: `${base}-${label}.pdf`,
          mimeType: 'application/pdf',
          blob,
          size: blob.size,
        });
      }

      onProgress(100, 'Done');
      return {
        outputs,
        summary: `Split "${file.name}" (${total} pages) into ${outputs.length} PDF file(s).`,
      };
    }

    case 'pdf-compress': {
      const mode = String(options.mode || 'balanced');
      const quality = Math.max(0.25, Math.min(0.98, Number(options.jpegQuality || 72) / 100));
      const outputs: ProcessedFileOutput[] = [];

      for (let fIdx = 0; fIdx < files.length; fIdx++) {
        checkAbort();
        const file = files[fIdx];
        const buf = await file.arrayBuffer();

        if (mode === 'lossless') {
          onProgress(Math.round(((fIdx + 0.5) / files.length) * 90), `Optimizing ${file.name} structure...`);
          const pdfDoc = await PDFDocument.load(buf);
          const bytes = await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
          const blob = toPdfBlob(bytes);
          outputs.push({
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-optimized.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          });
        } else {
          const dpiScale = mode === 'strong' ? 1.33 : mode === 'high' ? 2.4 : 1.85;
          const pdfjsDoc = await loadPdfDocument(buf);
          const outDoc = await PDFDocument.create();
          const numPages = pdfjsDoc.numPages;

          for (let p = 1; p <= numPages; p++) {
            checkAbort();
            onProgress(
              Math.round(((fIdx + p / numPages) / files.length) * 95),
              `Compressing ${file.name} (page ${p}/${numPages})...`
            );
            const page = await pdfjsDoc.getPage(p);
            const baseVp = page.getViewport({ scale: 1 });
            const canvas = await renderPdfPageToCanvas(pdfjsDoc, p, dpiScale);
            const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
            const jpgImg = await outDoc.embedJpg(await jpgBlob.arrayBuffer());
            const newPage = outDoc.addPage([baseVp.width, baseVp.height]);
            newPage.drawImage(jpgImg, {
              x: 0,
              y: 0,
              width: baseVp.width,
              height: baseVp.height,
            });
            page.cleanup();
          }

          await closePdfDocument(pdfjsDoc);
          const bytes = await outDoc.save({ useObjectStreams: true });
          const blob = toPdfBlob(bytes);
          outputs.push({
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-compressed.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          });
        }
      }

      onProgress(100, 'Done');
      return {
        outputs,
        warnings:
          mode === 'lossless'
            ? undefined
            : ['Raster compression re-encodes pages as compressed images; selectable text is flattened.'],
      };
    }

    case 'pdf-to-image': {
      const file = files[0];
      const format = String(options.format || 'jpeg');
      const mime = format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : format === 'webp' ? 'webp' : 'jpg';
      const scale = Math.max(1, Math.min(3.5, Number(options.scale || 2)));
      const quality = Math.max(0.3, Math.min(1, Number(options.quality || 90) / 100));

      const pdfjsDoc = await loadPdfDocument(await file.arrayBuffer());
      const numPages = pdfjsDoc.numPages;
      const base = stripExtension(file.name);
      const outputs: ProcessedFileOutput[] = [];

      for (let p = 1; p <= numPages; p++) {
        checkAbort();
        onProgress(Math.round((p / numPages) * 95), `Rendering page ${p} of ${numPages}...`);
        const canvas = await renderPdfPageToCanvas(pdfjsDoc, p, scale);
        const blob = await canvasToBlob(canvas, mime, quality);
        outputs.push({
          id: createId('out'),
          fileName: `${base}-page-${String(p).padStart(3, '0')}.${ext}`,
          mimeType: mime,
          blob,
          size: blob.size,
          previewUrl: URL.createObjectURL(blob),
        });
      }

      await closePdfDocument(pdfjsDoc);
      onProgress(100, 'Done');
      return {
        outputs,
        summary: `Rendered ${numPages} page(s) to ${ext.toUpperCase()}.`,
      };
    }

    case 'image-to-pdf': {
      const pdfDoc = await PDFDocument.create();
      const pageSize = String(options.pageSize || 'a4');
      const orientation = String(options.orientation || 'auto');
      const margin = Math.max(0, Number(options.margin ?? 24));
      let totalInput = 0;

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        totalInput += file.size;
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Adding ${file.name}...`);
        const imgData = await imageFileToCanvasBytes(file);
        const embedded =
          imgData.kind === 'jpg'
            ? await pdfDoc.embedJpg(imgData.bytes)
            : await pdfDoc.embedPng(imgData.bytes);

        let pageW: number;
        let pageH: number;
        if (pageSize === 'fit') {
          pageW = imgData.width + margin * 2;
          pageH = imgData.height + margin * 2;
        } else {
          const baseDims = pageSize === 'letter' ? [612, 792] : [595.28, 841.89];
          const isLand =
            orientation === 'landscape' ||
            (orientation === 'auto' && imgData.width > imgData.height);
          pageW = isLand ? baseDims[1] : baseDims[0];
          pageH = isLand ? baseDims[0] : baseDims[1];
        }

        const availW = Math.max(10, pageW - margin * 2);
        const availH = Math.max(10, pageH - margin * 2);
        const ratio = Math.min(availW / imgData.width, availH / imgData.height);
        const drawW = imgData.width * ratio;
        const drawH = imgData.height * ratio;
        const x = (pageW - drawW) / 2;
        const y = (pageH - drawH) / 2;

        const page = pdfDoc.addPage([pageW, pageH]);
        page.drawImage(embedded, { x, y, width: drawW, height: drawH });
      }

      const bytes = await pdfDoc.save();
      const blob = toPdfBlob(bytes);
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: files.length === 1 ? replaceExtension(files[0].name, 'pdf') : 'images-combined.pdf',
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: totalInput,
          },
        ],
        summary: `Combined ${files.length} image(s) into a ${pdfDoc.getPageCount()}-page PDF.`,
      };
    }

    case 'txt-to-pdf': {
      const { jsPDF } = await import('jspdf');
      const fontFamily = String(options.fontFamily || 'helvetica');
      const fontSize = Math.max(8, Math.min(24, Number(options.fontSize || 11)));
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Converting ${file.name}...`);
        const text = await file.text();
        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(fontSize);

        const margin = 44;
        const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
        const maxHeight = doc.internal.pageSize.getHeight() - margin;
        const lineHeight = fontSize * 1.42;
        const lines = doc.splitTextToSize(text.replace(/\r\n/g, '\n'), maxWidth) as string[];

        let y = margin;
        for (const line of lines) {
          if (y > maxHeight) {
            doc.addPage();
            y = margin;
          }
          doc.text(line, margin, y);
          y += lineHeight;
        }

        const blob = doc.output('blob');
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'pdf'),
          mimeType: 'application/pdf',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }

      onProgress(100, 'Done');
      return { outputs };
    }

    case 'csv-to-pdf': {
      const file = files[0];
      onProgress(20, 'Parsing CSV rows...');
      const Papa = (await import('papaparse')).default;
      const { jsPDF } = await import('jspdf');
      const parsed = Papa.parse<string[]>(await file.text(), { skipEmptyLines: true });
      const rows = parsed.data;
      if (!rows.length) throw new Error('CSV file contains no rows.');

      const orientation = String(options.orientation || 'landscape') as 'portrait' | 'landscape';
      const fontSize = Math.max(6, Math.min(14, Number(options.fontSize || 9)));
      const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 32;
      const maxCols = Math.max(...rows.map((r) => r.length));
      const colW = (pageW - margin * 2) / Math.max(1, maxCols);
      const rowH = fontSize * 2.1;

      let y = margin;
      for (let r = 0; r < rows.length; r++) {
        checkAbort();
        if (y + rowH > pageH - margin) {
          doc.addPage();
          y = margin;
        }
        const isHeader = r === 0;
        doc.setFillColor(isHeader ? 241 : r % 2 === 0 ? 255 : 248, isHeader ? 245 : 255, isHeader ? 249 : 252);
        doc.rect(margin, y, pageW - margin * 2, rowH, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, pageW - margin * 2, rowH, 'S');
        doc.setFont('helvetica', isHeader ? 'bold' : 'normal');
        doc.setFontSize(fontSize);

        for (let c = 0; c < maxCols; c++) {
          const val = String(rows[r][c] ?? '');
          const cellText = doc.splitTextToSize(val, colW - 8)[0] ?? '';
          doc.text(cellText, margin + c * colW + 4, y + rowH * 0.66);
        }
        y += rowH;
      }

      const blob = doc.output('blob');
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: replaceExtension(file.name, 'pdf'),
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        summary: `Rendered ${rows.length} CSV rows across ${doc.getNumberOfPages()} PDF page(s).`,
      };
    }

    case 'html-to-pdf': {
      const file = files[0];
      onProgress(20, 'Sanitizing HTML...');
      const DOMPurify = (await import('dompurify')).default;
      const { jsPDF } = await import('jspdf');
      const cleanHtml = DOMPurify.sanitize(await file.text(), {
        ALLOWED_TAGS: ['h1', 'h2', 'h3', 'h4', 'p', 'li', 'ul', 'ol', 'pre', 'code', 'blockquote', 'div', 'span', 'br', 'strong', 'em', 'b', 'i'],
      });
      const parser = new DOMParser();
      const dom = parser.parseFromString(cleanHtml, 'text/html');
      const blocks = Array.from(dom.body.querySelectorAll('h1,h2,h3,h4,p,li,pre,blockquote'));

      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 48;
      const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
      const maxHeight = doc.internal.pageSize.getHeight() - margin;
      let y = margin;

      const items = blocks.length > 0 ? blocks : [dom.body];
      for (const el of items) {
        const tag = el.tagName.toLowerCase();
        const text = (el.textContent || '').trim();
        if (!text) continue;
        const size = tag === 'h1' ? 20 : tag === 'h2' ? 16 : tag === 'h3' ? 13 : 10.5;
        const bold = tag.startsWith('h');
        doc.setFont(tag === 'pre' ? 'courier' : 'helvetica', bold ? 'bold' : 'normal');
        doc.setFontSize(size);
        const prefix = tag === 'li' ? '• ' : '';
        const wrapped = doc.splitTextToSize(prefix + text, maxWidth) as string[];
        for (const line of wrapped) {
          if (y > maxHeight) {
            doc.addPage();
            y = margin;
          }
          doc.text(line, margin, y);
          y += size * 1.45;
        }
        y += bold ? 6 : 4;
      }

      const blob = doc.output('blob');
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: replaceExtension(file.name, 'pdf'),
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
      };
    }

    case 'pdf-to-txt': {
      const includeHeaders = options.includePageHeaders !== false;
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        const pdfjsDoc = await loadPdfDocument(await file.arrayBuffer());
        const chunks: string[] = [];
        for (let p = 1; p <= pdfjsDoc.numPages; p++) {
          checkAbort();
          onProgress(Math.round(((i + p / pdfjsDoc.numPages) / files.length) * 95), `Extracting page ${p}/${pdfjsDoc.numPages}...`);
          const lines = await extractPdfPageLines(pdfjsDoc, p);
          if (includeHeaders) chunks.push(`--- Page ${p} ---`);
          chunks.push(lines.map((l) => l.text).join('\n'));
          chunks.push('');
        }
        await closePdfDocument(pdfjsDoc);
        const text = chunks.join('\n').trim();
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'txt'),
          mimeType: 'text/plain',
          blob,
          size: blob.size,
          originalSize: file.size,
          textPreview: text.slice(0, 6000),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'pdf-to-html': {
      const file = files[0];
      const pdfjsDoc = await loadPdfDocument(await file.arrayBuffer());
      const escapeHtml = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const sections: string[] = [];

      for (let p = 1; p <= pdfjsDoc.numPages; p++) {
        checkAbort();
        onProgress(Math.round((p / pdfjsDoc.numPages) * 95), `Parsing page ${p}/${pdfjsDoc.numPages}...`);
        const lines = await extractPdfPageLines(pdfjsDoc, p);
        const body = lines
          .map((line) => {
            const avgH = line.cells.reduce((sum, c) => sum + c.height, 0) / Math.max(1, line.cells.length);
            const escaped = escapeHtml(line.text);
            if (avgH >= 18) return `<h2>${escaped}</h2>`;
            if (avgH >= 14.5) return `<h3>${escaped}</h3>`;
            return `<p>${escaped}</p>`;
          })
          .join('\n  ');
        sections.push(`<section data-page="${p}">\n  <small>Page ${p}</small>\n  ${body}\n</section>`);
      }
      await closePdfDocument(pdfjsDoc);

      const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(stripExtension(file.name))}</title>
<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#0f172a}section{margin-bottom:2rem;padding-bottom:1.5rem;border-bottom:1px solid #e2e8f0}small{color:#64748b}</style>
</head>
<body>
${sections.join('\n')}
</body>
</html>`;
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: replaceExtension(file.name, 'html'),
            mimeType: 'text/html',
            blob,
            size: blob.size,
            originalSize: file.size,
            textPreview: html.slice(0, 6000),
          },
        ],
      };
    }

    case 'pdf-to-csv':
    case 'pdf-to-xlsx': {
      const file = files[0];
      const pdfjsDoc = await loadPdfDocument(await file.arrayBuffer());
      const pageTables: Array<{ page: number; rows: string[][] }> = [];

      for (let p = 1; p <= pdfjsDoc.numPages; p++) {
        checkAbort();
        onProgress(Math.round((p / pdfjsDoc.numPages) * 90), `Extracting table rows page ${p}/${pdfjsDoc.numPages}...`);
        const lines = await extractPdfPageLines(pdfjsDoc, p);
        const rows: string[][] = [];
        for (const line of lines) {
          const cols: string[] = [];
          let current = '';
          let lastRight = -1;
          for (const cell of line.cells) {
            const gap = lastRight >= 0 ? cell.x - lastRight : 0;
            if (lastRight >= 0 && gap > 14) {
              cols.push(current.trim());
              current = cell.text;
            } else {
              current += (current && gap > 3 ? ' ' : '') + cell.text;
            }
            lastRight = cell.x + cell.text.length * (cell.height * 0.45);
          }
          if (current.trim()) cols.push(current.trim());
          if (cols.length > 0) rows.push(cols);
        }
        pageTables.push({ page: p, rows });
      }
      await closePdfDocument(pdfjsDoc);

      if (engineId === 'pdf-to-csv') {
        const Papa = (await import('papaparse')).default;
        const allRows = pageTables.flatMap((t) => t.rows);
        const csv = Papa.unparse(allRows);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        onProgress(100, 'Done');
        return {
          outputs: [
            {
              id: createId('out'),
              fileName: replaceExtension(file.name, 'csv'),
              mimeType: 'text/csv',
              blob,
              size: blob.size,
              originalSize: file.size,
              textPreview: csv.slice(0, 5000),
            },
          ],
          warnings: ['Table extraction uses X/Y coordinate clustering on text PDFs; verify complex columns in CSV Editor.'],
        };
      }

      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      pageTables.forEach((t) => {
        const ws = XLSX.utils.aoa_to_sheet(t.rows.length ? t.rows : [['']]);
        XLSX.utils.book_append_sheet(wb, ws, `Page_${t.page}`);
      });
      const outArr = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
      const blob = new Blob([outArr], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: replaceExtension(file.name, 'xlsx'),
            mimeType: blob.type,
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        warnings: ['Browser-extracted tables may require column cleanup for merged or scanned PDFs.'],
      };
    }

    case 'pdf-to-docx': {
      const file = files[0];
      const pdfjsDoc = await loadPdfDocument(await file.arrayBuffer());
      const { Document, HeadingLevel, Packer, PageBreak, Paragraph, TextRun } = await import('docx');
      const children: Array<InstanceType<typeof Paragraph>> = [];

      for (let p = 1; p <= pdfjsDoc.numPages; p++) {
        checkAbort();
        onProgress(Math.round((p / pdfjsDoc.numPages) * 90), `Extracting page ${p}/${pdfjsDoc.numPages}...`);
        const lines = await extractPdfPageLines(pdfjsDoc, p);
        if (p > 1) {
          children.push(new Paragraph({ children: [new PageBreak()] }));
        }
        for (const line of lines) {
          const avgH = line.cells.reduce((sum, c) => sum + c.height, 0) / Math.max(1, line.cells.length);
          if (avgH >= 17) {
            children.push(new Paragraph({ text: line.text, heading: HeadingLevel.HEADING_1 }));
          } else if (avgH >= 13.5) {
            children.push(new Paragraph({ text: line.text, heading: HeadingLevel.HEADING_2 }));
          } else {
            children.push(new Paragraph({ children: [new TextRun(line.text)] }));
          }
        }
      }
      await closePdfDocument(pdfjsDoc);

      if (children.length === 0) {
        children.push(new Paragraph({ text: 'No selectable text layer found in this PDF.' }));
      }

      const doc = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(doc);
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: replaceExtension(file.name, 'docx'),
            mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        warnings: [
          'Text and headings were extracted locally into an editable DOCX; complex multi-column magazine layouts and graphics are simplified.',
        ],
      };
    }

    case 'pdf-to-pptx': {
      const file = files[0];
      const pdfjsDoc = await loadPdfDocument(await file.arrayBuffer());
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const total = pdfjsDoc.numPages;

      const escapeXml = (s: string) =>
        s
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&apos;');

      const slideRelsXmlEntries: string[] = [];
      const contentTypeOverrides: string[] = [];

      zip.file(
        '_rels/.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
      );

      for (let p = 1; p <= total; p++) {
        checkAbort();
        onProgress(Math.round((p / total) * 90), `Building slide ${p} of ${total}...`);
        const canvas = await renderPdfPageToCanvas(pdfjsDoc, p, 1.8);
        const pngBlob = await canvasToBlob(canvas, 'image/png', 0.95);
        zip.file(`ppt/media/slide${p}.png`, await pngBlob.arrayBuffer());

        const lines = await extractPdfPageLines(pdfjsDoc, p);
        const notesText = lines.map((l) => l.text).join('\n') || `Slide ${p}`;

        zip.file(
          `ppt/slides/slide${p}.xml`,
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:pic>
        <p:nvPicPr><p:cNvPr id="2" name="Page ${p}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>`
        );

        zip.file(
          `ppt/slides/_rels/slide${p}.xml.rels`,
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide${p}.png"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${p}.xml"/>
</Relationships>`
        );

        zip.file(
          `ppt/notesSlides/notesSlide${p}.xml`,
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
    <p:grpSpPr/>
    <p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${escapeXml(notesText)}</a:t></a:r></a:p></p:txBody></p:sp>
  </p:spTree></p:cSld>
</p:notes>`
        );

        slideRelsXmlEntries.push(
          `<Relationship Id="rId${p}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${p}.xml"/>`
        );
        contentTypeOverrides.push(
          `<Override PartName="/ppt/slides/slide${p}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
          `<Override PartName="/ppt/notesSlides/notesSlide${p}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
        );
      }

      await closePdfDocument(pdfjsDoc);

      const sldIds = Array.from(
        { length: total },
        (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`
      ).join('');

      zip.file(
        'ppt/presentation.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
      );

      zip.file(
        'ppt/_rels/presentation.xml.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideRelsXmlEntries.join('\n  ')}
</Relationships>`
      );

      zip.file(
        '[Content_Types].xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${contentTypeOverrides.join('\n  ')}
</Types>`
      );

      const blob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: replaceExtension(file.name, 'pptx'),
            mimeType: blob.type,
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        warnings: ['Each PDF page is embedded as a crisp full-slide image with extracted text placed in speaker notes.'],
      };
    }

    case 'pdf-rotate': {
      const angle = Number(options.angle || 90);
      const pagesInput = String(options.pages || '');
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Rotating ${file.name}...`);
        const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
        const targets = parsePageSelection(pagesInput, pdfDoc.getPageCount());
        for (const p of targets) {
          const page = pdfDoc.getPage(p - 1);
          const current = page.getRotation().angle;
          page.setRotation(degrees((current + angle) % 360));
        }
        const blob = toPdfBlob(await pdfDoc.save());
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-rotated.pdf`,
          mimeType: 'application/pdf',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'pdf-crop': {
      const file = files[0];
      const top = Math.max(0, Number(options.top || 0));
      const right = Math.max(0, Number(options.right || 0));
      const bottom = Math.max(0, Number(options.bottom || 0));
      const left = Math.max(0, Number(options.left || 0));
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      pdfDoc.getPages().forEach((page) => {
        const { x, y, width, height } = page.getMediaBox();
        const newW = Math.max(36, width - left - right);
        const newH = Math.max(36, height - top - bottom);
        page.setCropBox(x + left, y + bottom, newW, newH);
      });
      const blob = toPdfBlob(await pdfDoc.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-cropped.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
      };
    }

    case 'pdf-resize': {
      const file = files[0];
      const sizeKey = String(options.targetSize || 'A4');
      const landscape = String(options.orientation || 'portrait') === 'landscape';
      const sizes: Record<string, [number, number]> = {
        A4: [595.28, 841.89],
        Letter: [612, 792],
        Legal: [612, 1008],
        A3: [841.89, 1190.55],
        A5: [419.53, 595.28],
      };
      const base = sizes[sizeKey] ?? sizes.A4;
      const targetW = landscape ? base[1] : base[0];
      const targetH = landscape ? base[0] : base[1];

      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      const srcPages = src.getPages();
      for (let i = 0; i < srcPages.length; i++) {
        checkAbort();
        onProgress(Math.round(((i + 1) / srcPages.length) * 90), `Resizing page ${i + 1}...`);
        const embedded = await out.embedPage(srcPages[i]);
        const scale = Math.min(targetW / embedded.width, targetH / embedded.height);
        const drawW = embedded.width * scale;
        const drawH = embedded.height * scale;
        const newPage = out.addPage([targetW, targetH]);
        newPage.drawPage(embedded, {
          x: (targetW - drawW) / 2,
          y: (targetH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      }
      const blob = toPdfBlob(await out.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-${sizeKey}.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
      };
    }

    case 'pdf-delete-pages': {
      const file = files[0];
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const total = pdfDoc.getPageCount();
      const delSet = new Set(parsePageSelection(String(options.pagesToDelete || ''), total));
      if (delSet.size === 0) throw new Error('No matching page numbers found to delete.');
      if (delSet.size >= total) throw new Error('Cannot delete every page in a PDF.');

      // Remove descending so indices stay stable
      Array.from(delSet)
        .sort((a, b) => b - a)
        .forEach((p) => pdfDoc.removePage(p - 1));

      const blob = toPdfBlob(await pdfDoc.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-trimmed.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        summary: `Deleted ${delSet.size} page(s); ${pdfDoc.getPageCount()} pages remaining.`,
      };
    }

    case 'pdf-extract-pages': {
      const file = files[0];
      const src = await PDFDocument.load(await file.arrayBuffer());
      const keep = parsePageSelection(String(options.pagesToExtract || '1'), src.getPageCount());
      if (!keep.length) throw new Error('Specify at least one valid page number.');
      const out = await PDFDocument.create();
      const copied = await out.copyPages(
        src,
        keep.map((p) => p - 1)
      );
      copied.forEach((p) => out.addPage(p));
      const blob = toPdfBlob(await out.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-extracted.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        summary: `Extracted ${keep.length} page(s).`,
      };
    }

    case 'pdf-duplicate-pages': {
      const file = files[0];
      const src = await PDFDocument.load(await file.arrayBuffer());
      const total = src.getPageCount();
      const dupSet = new Set(parsePageSelection(String(options.pagesToDuplicate || '1'), total));
      const copies = Math.max(1, Math.min(20, Number(options.copies || 1)));
      const out = await PDFDocument.create();

      for (let p = 1; p <= total; p++) {
        const count = dupSet.has(p) ? 1 + copies : 1;
        for (let c = 0; c < count; c++) {
          const [copied] = await out.copyPages(src, [p - 1]);
          out.addPage(copied);
        }
      }

      const blob = toPdfBlob(await out.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-duplicated.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        summary: `Output PDF now has ${out.getPageCount()} pages (originally ${total}).`,
      };
    }

    case 'pdf-insert-blank': {
      const file = files[0];
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const total = pdfDoc.getPageCount();
      const afterPage = Math.max(0, Math.min(total, Number(options.afterPage ?? 1)));
      const count = Math.max(1, Math.min(50, Number(options.count ?? 1)));
      const refPage = pdfDoc.getPage(Math.max(0, afterPage - 1));
      const { width, height } = refPage.getSize();

      for (let i = 0; i < count; i++) {
        pdfDoc.insertPage(afterPage + i, [width, height]);
      }

      const blob = toPdfBlob(await pdfDoc.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-with-blank.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        summary: `Inserted ${count} blank page(s) after page ${afterPage}.`,
      };
    }

    case 'pdf-watermark': {
      const text = String(options.text || 'CONFIDENTIAL');
      const fontSize = Math.max(12, Math.min(120, Number(options.fontSize || 48)));
      const opacity = Math.max(0.05, Math.min(0.95, Number(options.opacity || 25) / 100));
      const angle = Number(options.angle ?? -35);
      const color = parseHexColor(String(options.color || '#dc2626'));
      const outputs: ProcessedFileOutput[] = [];

      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Watermarking ${file.name}...`);
        const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
        const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const textWidth = font.widthOfTextAtSize(text, fontSize);

        pdfDoc.getPages().forEach((page) => {
          const { width, height } = page.getSize();
          page.drawText(text, {
            x: (width - textWidth * Math.cos((angle * Math.PI) / 180)) / 2,
            y: height / 2,
            size: fontSize,
            font,
            color,
            opacity,
            rotate: degrees(angle),
          });
        });

        const blob = toPdfBlob(await pdfDoc.save());
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-watermarked.pdf`,
          mimeType: 'application/pdf',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }

      onProgress(100, 'Done');
      return { outputs };
    }

    case 'pdf-page-numbers': {
      const file = files[0];
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const total = pdfDoc.getPageCount();
      const pos = String(options.position || 'bottom-center');
      const fmt = String(options.format || 'page-of-total');
      const startFrom = Number(options.startFrom || 1);
      const fontSize = Math.max(7, Math.min(24, Number(options.fontSize || 10)));

      pdfDoc.getPages().forEach((page, idx) => {
        const num = idx + startFrom;
        const totalDisp = total + startFrom - 1;
        const label =
          fmt === 'number-only'
            ? String(num)
            : fmt === 'slash'
            ? `${num} / ${totalDisp}`
            : `Page ${num} of ${totalDisp}`;
        const { width, height } = page.getSize();
        const textW = font.widthOfTextAtSize(label, fontSize);

        const x = pos.endsWith('left')
          ? 36
          : pos.endsWith('right')
          ? Math.max(36, width - textW - 36)
          : (width - textW) / 2;
        const y = pos.startsWith('top') ? height - 28 : 22;

        page.drawText(label, { x, y, size: fontSize, font, color: rgb(0.25, 0.28, 0.35) });
      });

      const blob = toPdfBlob(await pdfDoc.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-numbered.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
      };
    }

    case 'pdf-header-footer': {
      const file = files[0];
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const header = String(options.headerText || '').trim();
      const footer = String(options.footerText || '').trim();
      const fontSize = Math.max(7, Math.min(18, Number(options.fontSize || 9)));
      const color = parseHexColor(String(options.color || '#475569'));

      pdfDoc.getPages().forEach((page) => {
        const { width, height } = page.getSize();
        if (header) {
          const hw = font.widthOfTextAtSize(header, fontSize);
          page.drawText(header, { x: (width - hw) / 2, y: height - 24, size: fontSize, font, color });
        }
        if (footer) {
          const fw = font.widthOfTextAtSize(footer, fontSize);
          page.drawText(footer, { x: (width - fw) / 2, y: 20, size: fontSize, font, color });
        }
      });

      const blob = toPdfBlob(await pdfDoc.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-header-footer.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
      };
    }

    case 'pdf-inspect':
    case 'pdf-size-analyze': {
      const file = files[0];
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const pages = pdfDoc.getPages().map((page, i) => {
        const { width, height } = page.getSize();
        return {
          page: i + 1,
          widthPt: Math.round(width * 10) / 10,
          heightPt: Math.round(height * 10) / 10,
          widthIn: Math.round((width / 72) * 100) / 100,
          heightIn: Math.round((height / 72) * 100) / 100,
          orientation: width > height ? 'Landscape' : 'Portrait',
          rotationDeg: page.getRotation().angle,
        };
      });

      const pageCount = pdfDoc.getPageCount();
      const report = {
        fileName: file.name,
        fileSizeBytes: file.size,
        fileSizeFormatted: formatBytes(file.size),
        averagePerPage: formatBytes(file.size / Math.max(1, pageCount)),
        pageCount,
        indirectObjects: pdfDoc.context.enumerateIndirectObjects().length,
        isEncrypted: pdfDoc.isEncrypted,
        metadata: {
          title: pdfDoc.getTitle() ?? null,
          author: pdfDoc.getAuthor() ?? null,
          subject: pdfDoc.getSubject() ?? null,
          keywords: pdfDoc.getKeywords() ?? null,
          creator: pdfDoc.getCreator() ?? null,
          producer: pdfDoc.getProducer() ?? null,
          creationDate: pdfDoc.getCreationDate()?.toISOString() ?? null,
          modificationDate: pdfDoc.getModificationDate()?.toISOString() ?? null,
        },
        recommendation:
          file.size / Math.max(1, pageCount) > 400_000
            ? 'High average bytes per page detected — likely contains large embedded images. Try Compress PDF (150 DPI).'
            : 'Compact vector/text PDF size per page.',
        pages,
      };

      const jsonText = JSON.stringify(report, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-analysis.json`,
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
        summary: `${pageCount} pages, ${formatBytes(file.size)} total (${formatBytes(file.size / Math.max(1, pageCount))}/page).`,
      };
    }

    case 'pdf-remove-metadata': {
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Cleaning metadata from ${file.name}...`);
        const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
        pdfDoc.setTitle('');
        pdfDoc.setAuthor('');
        pdfDoc.setSubject('');
        pdfDoc.setKeywords([]);
        pdfDoc.setCreator('');
        pdfDoc.setProducer('');
        const blob = toPdfBlob(await pdfDoc.save());
        outputs.push({
          id: createId('out'),
          fileName: `${stripExtension(file.name)}-clean-metadata.pdf`,
          mimeType: 'application/pdf',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'pdf-page-count': {
      const rows = [];
      let totalPages = 0;
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const pdfDoc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
        const count = pdfDoc.getPageCount();
        totalPages += count;
        rows.push({
          fileName: file.name,
          size: formatBytes(file.size),
          pages: count,
        });
      }
      const report = { totalFiles: files.length, totalPages, files: rows };
      const jsonText = JSON.stringify(report, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: 'pdf-page-counts.json',
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
        summary: `Counted ${totalPages} total page(s) across ${files.length} PDF(s).`,
      };
    }

    case 'pdf-compare': {
      if (files.length !== 2) throw new Error('Please upload exactly 2 PDF files to compare.');
      const { diffLines } = await import('diff');
      const extractAll = async (file: File) => {
        const doc = await loadPdfDocument(await file.arrayBuffer());
        const out: string[] = [];
        for (let p = 1; p <= doc.numPages; p++) {
          const lines = await extractPdfPageLines(doc, p);
          out.push(`[Page ${p}]`);
          out.push(...lines.map((l) => l.text));
        }
        await closePdfDocument(doc);
        return out.join('\n');
      };

      onProgress(35, `Reading ${files[0].name}...`);
      const left = await extractAll(files[0]);
      onProgress(70, `Reading ${files[1].name}...`);
      const right = await extractAll(files[1]);

      const parts = diffLines(left, right);
      let added = 0;
      let removed = 0;
      const unified = parts
        .map((part) => {
          const prefix = part.added ? '+ ' : part.removed ? '- ' : '  ';
          const lines = part.value.replace(/\n$/, '').split('\n');
          if (part.added) added += lines.length;
          if (part.removed) removed += lines.length;
          return lines.map((l) => `${prefix}${l}`).join('\n');
        })
        .join('\n');

      const blob = new Blob([unified], { type: 'text/plain;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: 'pdf-diff.txt',
            mimeType: 'text/plain',
            blob,
            size: blob.size,
            textPreview: unified.slice(0, 8000),
          },
        ],
        summary: `Comparison complete: +${added} added lines, -${removed} removed lines.`,
      };
    }

    case 'pdf-unlock': {
      const file = files[0];
      const password = String(options.password || '');
      const scale = Math.max(1.5, Math.min(3, Number(options.scale || 2)));
      if (!password) {
        throw new Error('Please enter the authorized PDF password.');
      }

      const pdfjsDoc = await loadPdfDocument(await file.arrayBuffer(), password);
      const outDoc = await PDFDocument.create();
      const numPages = pdfjsDoc.numPages;
      for (let p = 1; p <= numPages; p++) {
        checkAbort();
        onProgress(Math.round((p / numPages) * 92), `Decrypting page ${p}/${numPages}...`);
        const page = await pdfjsDoc.getPage(p);
        const vp = page.getViewport({ scale: 1 });
        const canvas = await renderPdfPageToCanvas(pdfjsDoc, p, scale);
        const pngBlob = await canvasToBlob(canvas, 'image/png', 1);
        const img = await outDoc.embedPng(await pngBlob.arrayBuffer());
        const newPage = outDoc.addPage([vp.width, vp.height]);
        newPage.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
        page.cleanup();
      }
      await closePdfDocument(pdfjsDoc);
      const blob = toPdfBlob(await outDoc.save());
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-unlocked.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        warnings: ['Unlocked PDF pages were rendered cleanly from the decrypted stream; text layers are flattened.'],
      };
    }

    case 'pdf-protect': {
      const file = files[0];
      const userPassword = String(options.userPassword || '');
      const ownerPassword = String(options.ownerPassword || '');
      if (!userPassword) {
        throw new Error('Please enter a document open password.');
      }
      onProgress(35, 'Encrypting PDF with RC4-128...');
      const encrypted = await encryptPdfWithPassword(
        new Uint8Array(await file.arrayBuffer()),
        userPassword,
        ownerPassword
      );
      const blob = toPdfBlob(encrypted);
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-protected.pdf`,
            mimeType: 'application/pdf',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
        summary: 'Encrypted locally using PDF Standard Security Handler (RC4-128).',
      };
    }

    default:
      throw new Error(`Unknown PDF engine "${engineId}".`);
  }
}
