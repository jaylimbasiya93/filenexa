'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, replaceExtension, stripExtension } from '@/lib/utils/format';

export type ProgressCallback = (percent: number, message?: string) => void;

/**
 * Pure TypeScript RTF 1.x parser extracting clean plain text while skipping header destinations.
 */
function parseRtfToText(rtf: string): string {
  const skipDestinations = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'fldinst',
    'header',
    'footer',
    'headerl',
    'headerr',
    'headerf',
    'footerl',
    'footerr',
    'footerf',
  ]);

  const stack: Array<{ uc: number; skip: boolean }> = [];
  let uc = 1;
  let skip = false;
  let out = '';
  let i = 0;

  while (i < rtf.length) {
    const ch = rtf[i];
    if (ch === '{') {
      stack.push({ uc, skip });
      i++;
    } else if (ch === '}') {
      const prev = stack.pop();
      if (prev) {
        uc = prev.uc;
        skip = prev.skip;
      }
      i++;
    } else if (ch === '\\') {
      i++;
      if (i >= rtf.length) break;
      const next = rtf[i];
      if (next === '\\' || next === '{' || next === '}') {
        if (!skip) out += next;
        i++;
      } else if (next === "'") {
        const hex = rtf.slice(i + 1, i + 3);
        const code = parseInt(hex, 16);
        if (!skip && !Number.isNaN(code)) {
          out += String.fromCharCode(code);
        }
        i += 3;
      } else if (next === '*' && rtf[i + 1] === '\\') {
        skip = true;
        i++;
      } else {
        let word = '';
        while (i < rtf.length && /[a-zA-Z]/.test(rtf[i])) {
          word += rtf[i++];
        }
        let paramStr = '';
        if (i < rtf.length && (rtf[i] === '-' || /\d/.test(rtf[i]))) {
          if (rtf[i] === '-') paramStr += rtf[i++];
          while (i < rtf.length && /\d/.test(rtf[i])) paramStr += rtf[i++];
        }
        if (i < rtf.length && rtf[i] === ' ') i++;

        if (skipDestinations.has(word)) {
          skip = true;
        } else if (!skip) {
          if (word === 'par' || word === 'line') out += '\n';
          else if (word === 'tab') out += '\t';
          else if (word === 'uc' && paramStr) uc = Math.max(0, parseInt(paramStr, 10));
          else if (word === 'u' && paramStr) {
            let code = parseInt(paramStr, 10);
            if (code < 0) code += 65536;
            out += String.fromCharCode(code);
            i += uc;
          }
        }
      }
    } else if (ch === '\r' || ch === '\n') {
      i++;
    } else {
      if (!skip) out += ch;
      i++;
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

function textToRtf(text: string): string {
  const escaped = text
    .replace(/\r\n/g, '\n')
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (ch === '\\') return '\\\\';
      if (ch === '{') return '\\{';
      if (ch === '}') return '\\}';
      if (ch === '\n') return '\\par\n';
      if (ch === '\t') return '\\tab ';
      if (code > 127) return `\\u${code}?`;
      return ch;
    })
    .join('');

  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}\\fs22\n${escaped}\n}`;
}

async function renderHtmlStringToPdfBlob(cleanHtml: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const parser = new DOMParser();
  const dom = parser.parseFromString(cleanHtml, 'text/html');
  const nodes = Array.from(dom.body.querySelectorAll('h1,h2,h3,h4,p,li,pre,blockquote,tr'));
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 46;
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const maxY = doc.internal.pageSize.getHeight() - margin;
  let y = margin;

  const list = nodes.length > 0 ? nodes : [dom.body];
  for (const el of list) {
    const tag = el.tagName.toLowerCase();
    const raw = (el.textContent || '').trim();
    if (!raw) continue;
    const size = tag === 'h1' ? 19 : tag === 'h2' ? 15.5 : tag === 'h3' ? 13 : 10.5;
    const isHeading = tag.startsWith('h');
    doc.setFont(tag === 'pre' ? 'courier' : 'helvetica', isHeading ? 'bold' : 'normal');
    doc.setFontSize(size);
    const prefix = tag === 'li' ? '• ' : '';
    const wrapped = doc.splitTextToSize(prefix + raw, maxWidth) as string[];
    for (const line of wrapped) {
      if (y > maxY) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += size * 1.45;
    }
    y += isHeading ? 6 : 4;
  }

  return doc.output('blob');
}

export async function runDocumentEngine(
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
    case 'docx-to-txt': {
      const mammoth = await import('mammoth');
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Extracting ${file.name}...`);
        const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        const text = res.value.trim();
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

    case 'docx-to-html': {
      const mammoth = await import('mammoth');
      const DOMPurify = (await import('dompurify')).default;
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Converting ${file.name}...`);
        const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        const cleanBody = DOMPurify.sanitize(res.value);
        const fullHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${stripExtension(file.name)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;padding:0 1rem;line-height:1.65;color:#0f172a}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cbd5e1;padding:6px 10px}</style>
</head><body>${cleanBody}</body></html>`;
        const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'html'),
          mimeType: 'text/html',
          blob,
          size: blob.size,
          originalSize: file.size,
          textPreview: cleanBody.slice(0, 6000),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'docx-to-pdf': {
      const mammoth = await import('mammoth');
      const DOMPurify = (await import('dompurify')).default;
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        checkAbort();
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Converting ${file.name} to PDF...`);
        const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        const cleanHtml = DOMPurify.sanitize(res.value);
        const pdfBlob = await renderHtmlStringToPdfBlob(cleanHtml);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'pdf'),
          mimeType: 'application/pdf',
          blob: pdfBlob,
          size: pdfBlob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return {
        outputs,
        warnings: ['Converts semantic headings, paragraphs, and lists locally; complex Office tables or custom floating layouts may simplify.'],
      };
    }

    case 'txt-to-docx': {
      const { Document, Packer, Paragraph, TextRun } = await import('docx');
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Building ${file.name}...`);
        const lines = (await file.text()).replace(/\r\n/g, '\n').split('\n');
        const doc = new Document({
          sections: [
            {
              children: lines.map((line) => new Paragraph({ children: [new TextRun(line)] })),
            },
          ],
        });
        const blob = await Packer.toBlob(doc);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'docx'),
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'markdown-to-html': {
      const { marked } = await import('marked');
      const DOMPurify = (await import('dompurify')).default;
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Rendering ${file.name}...`);
        const rawHtml = await marked.parse(await file.text(), { gfm: true });
        const clean = DOMPurify.sanitize(rawHtml);
        const fullHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${stripExtension(file.name)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;padding:0 1rem;line-height:1.65;color:#0f172a}pre{background:#f1f5f9;padding:12px;border-radius:8px;overflow:auto}code{font-family:monospace}</style>
</head><body>${clean}</body></html>`;
        const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'html'),
          mimeType: 'text/html',
          blob,
          size: blob.size,
          originalSize: file.size,
          textPreview: clean.slice(0, 6000),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'markdown-to-pdf': {
      const { marked } = await import('marked');
      const DOMPurify = (await import('dompurify')).default;
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Generating PDF for ${file.name}...`);
        const rawHtml = await marked.parse(await file.text(), { gfm: true });
        const clean = DOMPurify.sanitize(rawHtml);
        const pdfBlob = await renderHtmlStringToPdfBlob(clean);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'pdf'),
          mimeType: 'application/pdf',
          blob: pdfBlob,
          size: pdfBlob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'markdown-to-docx': {
      const { marked } = await import('marked');
      const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Converting ${file.name} to DOCX...`);
        const tokens = marked.lexer(await file.text());
        const children: Array<InstanceType<typeof Paragraph>> = [];

        for (const token of tokens) {
          if (token.type === 'heading') {
            const level =
              token.depth === 1
                ? HeadingLevel.HEADING_1
                : token.depth === 2
                ? HeadingLevel.HEADING_2
                : HeadingLevel.HEADING_3;
            children.push(new Paragraph({ text: token.text, heading: level }));
          } else if (token.type === 'paragraph') {
            children.push(new Paragraph({ children: [new TextRun(token.text)] }));
          } else if (token.type === 'list' && 'items' in token) {
            for (const item of token.items) {
              children.push(
                new Paragraph({
                  text: item.text,
                  bullet: { level: 0 },
                })
              );
            }
          } else if (token.type === 'code') {
            children.push(
              new Paragraph({
                children: [new TextRun({ text: token.text, font: 'Courier New', size: 20 })],
              })
            );
          }
        }

        const doc = new Document({ sections: [{ children: children.length ? children : [new Paragraph('')] }] });
        const blob = await Packer.toBlob(doc);
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'docx'),
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'html-to-docx': {
      const file = files[0];
      const DOMPurify = (await import('dompurify')).default;
      const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
      const clean = DOMPurify.sanitize(await file.text());
      const dom = new DOMParser().parseFromString(clean, 'text/html');
      const nodes = Array.from(dom.body.querySelectorAll('h1,h2,h3,p,li,pre'));
      const children: Array<InstanceType<typeof Paragraph>> = [];
      for (const el of nodes) {
        const tag = el.tagName.toLowerCase();
        const text = (el.textContent || '').trim();
        if (!text) continue;
        if (tag === 'h1') children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_1 }));
        else if (tag === 'h2') children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_2 }));
        else if (tag === 'h3') children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_3 }));
        else if (tag === 'li') children.push(new Paragraph({ text, bullet: { level: 0 } }));
        else children.push(new Paragraph({ children: [new TextRun(text)] }));
      }
      const doc = new Document({ sections: [{ children: children.length ? children : [new Paragraph('')] }] });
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
      };
    }

    case 'rtf-to-txt': {
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const plain = parseRtfToText(await file.text());
        const blob = new Blob([plain], { type: 'text/plain;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'txt'),
          mimeType: 'text/plain',
          blob,
          size: blob.size,
          originalSize: file.size,
          textPreview: plain.slice(0, 6000),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'txt-to-rtf': {
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const rtf = textToRtf(await file.text());
        const blob = new Blob([rtf], { type: 'application/rtf' });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'rtf'),
          mimeType: 'application/rtf',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'doc-word-count': {
      const file = files[0];
      const lower = file.name.toLowerCase();
      let text = '';
      if (lower.endsWith('.docx')) {
        const mammoth = await import('mammoth');
        text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
      } else if (lower.endsWith('.pdf')) {
        const { closePdfDocument, loadPdfDocument, extractPdfPageLines } = await import('@/lib/pdf/pdfjs-client');
        const doc = await loadPdfDocument(await file.arrayBuffer());
        const parts: string[] = [];
        for (let p = 1; p <= doc.numPages; p++) {
          const lines = await extractPdfPageLines(doc, p);
          parts.push(lines.map((l) => l.text).join('\n'));
        }
        await closePdfDocument(doc);
        text = parts.join('\n');
      } else {
        text = await file.text();
      }

      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      const chars = text.length;
      const charsNoSpaces = text.replace(/\s/g, '').length;
      const lines = text ? text.split(/\r?\n/).length : 0;
      const sentences = text.trim() ? text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
      const readingMinutes = Math.max(1, Math.ceil(words / 225));
      const report = {
        fileName: file.name,
        words,
        charactersWithSpaces: chars,
        charactersWithoutSpaces: charsNoSpaces,
        sentences,
        lines,
        estimatedReadingTimeMinutes: readingMinutes,
      };
      const jsonText = JSON.stringify(report, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-stats.json`,
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
        summary: `${words.toLocaleString()} words • ${chars.toLocaleString()} characters • ~${readingMinutes} min read`,
      };
    }

    case 'text-merge': {
      if (files.length < 2) throw new Error('Please upload at least 2 text files to merge.');
      const addHeaders = options.addHeaders !== false;
      const chunks: string[] = [];
      let totalSize = 0;
      for (const file of files) {
        totalSize += file.size;
        const txt = await file.text();
        chunks.push(addHeaders ? `===== ${file.name} =====\n${txt}` : txt);
      }
      const combined = chunks.join('\n\n');
      const blob = new Blob([combined], { type: 'text/plain;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: 'merged-text.txt',
            mimeType: 'text/plain',
            blob,
            size: blob.size,
            originalSize: totalSize,
            textPreview: combined.slice(0, 6000),
          },
        ],
      };
    }

    case 'text-split': {
      const file = files[0];
      const perFile = Math.max(10, Number(options.linesPerFile || 500));
      const lines = (await file.text()).split(/\r?\n/);
      const base = stripExtension(file.name);
      const ext = file.name.includes('.') ? file.name.split('.').pop() || 'txt' : 'txt';
      const outputs: ProcessedFileOutput[] = [];
      let part = 1;
      for (let i = 0; i < lines.length; i += perFile) {
        const chunk = lines.slice(i, i + perFile).join('\n');
        const blob = new Blob([chunk], { type: 'text/plain;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: `${base}-part-${String(part++).padStart(3, '0')}.${ext}`,
          mimeType: 'text/plain',
          blob,
          size: blob.size,
        });
      }
      onProgress(100, 'Done');
      return {
        outputs,
        summary: `Split ${lines.length.toLocaleString()} lines into ${outputs.length} file(s).`,
      };
    }

    default:
      throw new Error(`Unknown document engine "${engineId}".`);
  }
}
