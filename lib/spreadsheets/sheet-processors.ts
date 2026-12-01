'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, replaceExtension, stripExtension } from '@/lib/utils/format';

export type ProgressCallback = (percent: number, message?: string) => void;

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const res: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      Object.assign(res, flattenObject(val as Record<string, unknown>, nextKey));
    } else if (Array.isArray(val)) {
      res[nextKey] = JSON.stringify(val);
    } else {
      res[nextKey] = val;
    }
  }
  return res;
}

async function readTabularFile(file: File): Promise<string[][]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.ods')) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    if (!firstSheet) return [];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '' });
    return aoa.map((row) => row.map((cell) => String(cell ?? '')));
  }
  const Papa = (await import('papaparse')).default;
  const parsed = Papa.parse<string[]>(await file.text(), { skipEmptyLines: false });
  return parsed.data;
}

export async function runSpreadsheetAndSlideEngine(
  engineId: string,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: ProgressCallback
): Promise<ProcessingReport> {
  switch (engineId) {
    case 'xlsx-to-csv': {
      const XLSX = await import('xlsx');
      const Papa = (await import('papaparse')).default;
      const allSheets = options.allSheets !== false;
      const delimiter = String(options.delimiter || ',');
      const outputs: ProcessedFileOutput[] = [];

      for (const file of files) {
        onProgress(40, `Reading ${file.name}...`);
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        const sheetNames = allSheets ? wb.SheetNames : wb.SheetNames.slice(0, 1);
        for (const sName of sheetNames) {
          const aoa = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sName], { header: 1, defval: '' });
          const csv = Papa.unparse(aoa, { delimiter });
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
          const safeSheet = sName.replace(/[^a-zA-Z0-9_-]/g, '_');
          const fileName =
            sheetNames.length > 1
              ? `${stripExtension(file.name)}-${safeSheet}.csv`
              : replaceExtension(file.name, 'csv');
          outputs.push({
            id: createId('out'),
            fileName,
            mimeType: 'text/csv',
            blob,
            size: blob.size,
            originalSize: file.size,
            textPreview: csv.slice(0, 5000),
          });
        }
      }
      onProgress(100, 'Done');
      return { outputs, warnings: ['Formulas are exported as their evaluated cell values; cell styling and macros are omitted.'] };
    }

    case 'csv-to-xlsx': {
      const Papa = (await import('papaparse')).default;
      const XLSX = await import('xlsx');
      const dynamicTyping = options.dynamicTyping !== false;
      const outputs: ProcessedFileOutput[] = [];

      for (const file of files) {
        const parsed = Papa.parse<unknown[]>(await file.text(), {
          dynamicTyping,
          skipEmptyLines: true,
        });
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(parsed.data);
        XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
        const arr = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
        const blob = new Blob([arr], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'xlsx'),
          mimeType: blob.type,
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'xlsx-to-json': {
      const file = files[0];
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const pretty = options.pretty !== false;
      const data =
        wb.SheetNames.length === 1
          ? XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]])
          : Object.fromEntries(
              wb.SheetNames.map((name) => [name, XLSX.utils.sheet_to_json(wb.Sheets[name])])
            );
      const jsonText = JSON.stringify(data, null, pretty ? 2 : 0);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: replaceExtension(file.name, 'json'),
            mimeType: 'application/json',
            blob,
            size: blob.size,
            originalSize: file.size,
            textPreview: jsonText.slice(0, 6000),
          },
        ],
      };
    }

    case 'json-to-xlsx': {
      const file = files[0];
      const XLSX = await import('xlsx');
      const raw = JSON.parse(await file.text());
      const arr = Array.isArray(raw) ? raw : [raw];
      const flat = arr.map((item) =>
        item && typeof item === 'object' ? flattenObject(item as Record<string, unknown>) : { value: item }
      );
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(flat);
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
      const blob = new Blob([buf], {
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
      };
    }

    case 'csv-to-json': {
      const Papa = (await import('papaparse')).default;
      const dynamicTyping = options.dynamicTyping !== false;
      const pretty = options.pretty !== false;
      const outputs: ProcessedFileOutput[] = [];
      for (const file of files) {
        const parsed = Papa.parse(await file.text(), {
          header: true,
          dynamicTyping,
          skipEmptyLines: true,
        });
        const jsonText = JSON.stringify(parsed.data, null, pretty ? 2 : 0);
        const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, 'json'),
          mimeType: 'application/json',
          blob,
          size: blob.size,
          originalSize: file.size,
          textPreview: jsonText.slice(0, 6000),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'json-to-csv': {
      const file = files[0];
      const Papa = (await import('papaparse')).default;
      const raw = JSON.parse(await file.text());
      const arr = Array.isArray(raw) ? raw : [raw];
      const flat = arr.map((item) =>
        item && typeof item === 'object' ? flattenObject(item as Record<string, unknown>) : { value: item }
      );
      const csv = Papa.unparse(flat);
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
            textPreview: csv.slice(0, 6000),
          },
        ],
      };
    }

    case 'xlsx-to-html': {
      const file = files[0];
      const XLSX = await import('xlsx');
      const DOMPurify = (await import('dompurify')).default;
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const parts = wb.SheetNames.map((name) => {
        const tableHtml = DOMPurify.sanitize(XLSX.utils.sheet_to_html(wb.Sheets[name]));
        return `<section><h2>${name}</h2>${tableHtml}</section>`;
      });
      const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${stripExtension(file.name)}</title>
<style>body{font-family:system-ui,sans-serif;margin:2rem;color:#0f172a}table{border-collapse:collapse;width:100%;margin-bottom:2rem}td,th{border:1px solid #cbd5e1;padding:6px 10px;text-align:left;font-size:13px}tr:nth-child(even){background:#f8fafc}</style>
</head><body>${parts.join('\n')}</body></html>`;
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
            textPreview: html.slice(0, 5000),
          },
        ],
      };
    }

    case 'csv-dedupe': {
      const file = files[0];
      const Papa = (await import('papaparse')).default;
      const rows = await readTabularFile(file);
      if (rows.length <= 1) throw new Error('Spreadsheet needs a header and at least one row.');
      const header = rows[0];
      const keyName = String(options.keyColumn || '').trim();
      const ci = options.caseInsensitive !== false;
      const keyIdx = keyName
        ? header.findIndex((h) => h.trim().toLowerCase() === keyName.toLowerCase())
        : -1;
      if (keyName && keyIdx === -1) {
        throw new Error(`Column "${keyName}" not found in header (${header.join(', ')}).`);
      }

      const seen = new Set<string>();
      const kept = [header];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const rawKey = keyIdx >= 0 ? String(row[keyIdx] ?? '') : JSON.stringify(row);
        const key = ci ? rawKey.trim().toLowerCase() : rawKey.trim();
        if (!seen.has(key)) {
          seen.add(key);
          kept.push(row);
        }
      }

      const csv = Papa.unparse(kept);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-deduped.csv`,
            mimeType: 'text/csv',
            blob,
            size: blob.size,
            originalSize: file.size,
            textPreview: csv.slice(0, 5000),
          },
        ],
        summary: `Removed ${rows.length - kept.length} duplicate row(s); kept ${kept.length - 1} data rows.`,
      };
    }

    case 'csv-extract-columns': {
      const file = files[0];
      const Papa = (await import('papaparse')).default;
      const rows = await readTabularFile(file);
      if (!rows.length) throw new Error('CSV is empty.');
      const header = rows[0];
      const tokens = String(options.columns || '1')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const indices: number[] = [];
      for (const token of tokens) {
        const byName = header.findIndex((h) => h.trim().toLowerCase() === token.toLowerCase());
        if (byName >= 0) {
          indices.push(byName);
        } else {
          const num = parseInt(token, 10);
          if (!Number.isNaN(num) && num >= 1 && num <= header.length) {
            indices.push(num - 1);
          }
        }
      }
      if (!indices.length) {
        throw new Error(`No matching columns found. Available headers: ${header.join(', ')}`);
      }

      const projected = rows.map((row) => indices.map((idx) => row[idx] ?? ''));
      const csv = Papa.unparse(projected);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-columns.csv`,
            mimeType: 'text/csv',
            blob,
            size: blob.size,
            originalSize: file.size,
            textPreview: csv.slice(0, 5000),
          },
        ],
        summary: `Extracted ${indices.length} column(s) across ${projected.length} rows.`,
      };
    }

    case 'csv-delimiter': {
      const Papa = (await import('papaparse')).default;
      const targetDelimiter = String(options.targetDelimiter || ';');
      const ext = targetDelimiter === '\t' ? 'tsv' : 'csv';
      const outputs: ProcessedFileOutput[] = [];
      for (const file of files) {
        const parsed = Papa.parse<string[]>(await file.text(), { skipEmptyLines: false });
        const outText = Papa.unparse(parsed.data, { delimiter: targetDelimiter });
        const blob = new Blob([outText], { type: 'text/csv;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: replaceExtension(file.name, ext),
          mimeType: 'text/csv',
          blob,
          size: blob.size,
          originalSize: file.size,
          textPreview: outText.slice(0, 5000),
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'csv-clean': {
      const file = files[0];
      const Papa = (await import('papaparse')).default;
      const trimCells = options.trimCells !== false;
      const removeEmptyRows = options.removeEmptyRows !== false;
      const dedupe = Boolean(options.dedupe);

      let rows = await readTabularFile(file);
      if (trimCells) {
        rows = rows.map((r) => r.map((cell) => cell.trim().replace(/\s+/g, ' ')));
      }
      if (removeEmptyRows) {
        rows = rows.filter((r) => r.some((cell) => cell.trim().length > 0));
      }
      if (dedupe && rows.length > 1) {
        const seen = new Set<string>();
        rows = [
          rows[0],
          ...rows.slice(1).filter((r) => {
            const key = JSON.stringify(r);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          }),
        ];
      }

      const csv = Papa.unparse(rows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-cleaned.csv`,
            mimeType: 'text/csv',
            blob,
            size: blob.size,
            originalSize: file.size,
            textPreview: csv.slice(0, 5000),
          },
        ],
        summary: `Cleaned dataset has ${rows.length} row(s).`,
      };
    }

    // ================= PPTX TOOLS =================
    case 'pptx-text':
    case 'pptx-inspect':
    case 'pptx-images':
    case 'pptx-count':
    case 'pptx-to-pdf': {
      const JSZip = (await import('jszip')).default;
      const parseSlideOrder = (path: string) => {
        const match = path.match(/slide(\d+)\.xml$/);
        return match ? parseInt(match[1], 10) : 9999;
      };

      const extractPptxData = async (file: File) => {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        const slidePaths = Object.keys(zip.files)
          .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
          .sort((a, b) => parseSlideOrder(a) - parseSlideOrder(b));

        const slides: Array<{ number: number; texts: string[]; notes: string }> = [];
        const domParser = new DOMParser();

        for (const sPath of slidePaths) {
          const slideNum = parseSlideOrder(sPath);
          const xmlStr = await zip.files[sPath].async('string');
          const doc = domParser.parseFromString(xmlStr, 'application/xml');
          const paragraphs = Array.from(doc.getElementsByTagName('a:p'));
          const lines: string[] = [];
          for (const p of paragraphs) {
            const runs = Array.from(p.getElementsByTagName('a:t')).map((t) => t.textContent || '');
            const line = runs.join('').trim();
            if (line) lines.push(line);
          }

          let notes = '';
          const notePath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
          if (zip.files[notePath]) {
            const noteXml = await zip.files[notePath].async('string');
            const noteDoc = domParser.parseFromString(noteXml, 'application/xml');
            notes = Array.from(noteDoc.getElementsByTagName('a:t'))
              .map((t) => t.textContent || '')
              .join(' ')
              .trim();
          }

          slides.push({ number: slideNum, texts: lines, notes });
        }

        const coreXml = zip.files['docProps/core.xml']
          ? domParser.parseFromString(await zip.files['docProps/core.xml'].async('string'), 'application/xml')
          : null;
        const appXml = zip.files['docProps/app.xml']
          ? domParser.parseFromString(await zip.files['docProps/app.xml'].async('string'), 'application/xml')
          : null;
        const tagVal = (doc: Document | null, tag: string) =>
          doc?.getElementsByTagName(tag)[0]?.textContent?.trim() || null;

        const mediaEntries = Object.keys(zip.files).filter((p) => p.startsWith('ppt/media/') && !zip.files[p].dir);

        return { zip, slides, mediaEntries, coreXml, appXml, tagVal };
      };

      if (engineId === 'pptx-text') {
        const file = files[0];
        const { slides } = await extractPptxData(file);
        const textOut = slides
          .map(
            (s) =>
              `=== Slide ${s.number} ===\n${s.texts.join('\n') || '(No text)'}${
                s.notes ? `\n\n[Speaker Notes]\n${s.notes}` : ''
              }`
          )
          .join('\n\n');
        const blob = new Blob([textOut], { type: 'text/plain;charset=utf-8' });
        onProgress(100, 'Done');
        return {
          outputs: [
            {
              id: createId('out'),
              fileName: replaceExtension(file.name, 'txt'),
              mimeType: 'text/plain',
              blob,
              size: blob.size,
              originalSize: file.size,
              textPreview: textOut.slice(0, 6000),
            },
          ],
          summary: `Extracted text from ${slides.length} slide(s).`,
        };
      }

      if (engineId === 'pptx-inspect' || engineId === 'pptx-count') {
        const summaries = [];
        let totalSlides = 0;
        for (const file of files) {
          const { slides, mediaEntries, coreXml, appXml, tagVal } = await extractPptxData(file);
          totalSlides += slides.length;
          const totalWords = slides.reduce(
            (sum, s) => sum + s.texts.join(' ').trim().split(/\s+/).filter(Boolean).length,
            0
          );
          summaries.push({
            fileName: file.name,
            slideCount: slides.length,
            wordCount: totalWords,
            embeddedMediaFiles: mediaEntries.length,
            title: tagVal(coreXml, 'dc:title'),
            author: tagVal(coreXml, 'dc:creator'),
            lastModifiedBy: tagVal(coreXml, 'cp:lastModifiedBy'),
            created: tagVal(coreXml, 'dcterms:created'),
            modified: tagVal(coreXml, 'dcterms:modified'),
            application: tagVal(appXml, 'Application'),
          });
        }
        const jsonText = JSON.stringify(
          files.length === 1 ? summaries[0] : { totalFiles: files.length, totalSlides, decks: summaries },
          null,
          2
        );
        const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
        onProgress(100, 'Done');
        return {
          outputs: [
            {
              id: createId('out'),
              fileName: files.length === 1 ? `${stripExtension(files[0].name)}-metadata.json` : 'slide-counts.json',
              mimeType: 'application/json',
              blob,
              size: blob.size,
              textPreview: jsonText,
            },
          ],
          summary: `Counted ${totalSlides} slide(s) across ${files.length} deck(s).`,
        };
      }

      if (engineId === 'pptx-images') {
        const file = files[0];
        const { zip, mediaEntries } = await extractPptxData(file);
        if (!mediaEntries.length) throw new Error('No embedded images found inside ppt/media/.');
        const outputs: ProcessedFileOutput[] = [];
        for (const path of mediaEntries) {
          const name = path.split('/').pop() || 'media.bin';
          const ext = name.split('.').pop()?.toLowerCase() || '';
          const mime =
            ext === 'png'
              ? 'image/png'
              : ext === 'jpg' || ext === 'jpeg'
              ? 'image/jpeg'
              : ext === 'svg'
              ? 'image/svg+xml'
              : ext === 'gif'
              ? 'image/gif'
              : 'application/octet-stream';
          const rawBlob = await zip.files[path].async('blob');
          const typedBlob = new Blob([rawBlob], { type: mime });
          outputs.push({
            id: createId('out'),
            fileName: name,
            mimeType: mime,
            blob: typedBlob,
            size: typedBlob.size,
            previewUrl: mime.startsWith('image/') ? URL.createObjectURL(typedBlob) : undefined,
          });
        }
        onProgress(100, 'Done');
        return { outputs, summary: `Extracted ${outputs.length} embedded media file(s).` };
      }

      // pptx-to-pdf handout
      const file = files[0];
      const { slides } = await extractPptxData(file);
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [960, 540] });
      slides.forEach((slide, idx) => {
        if (idx > 0) doc.addPage([960, 540], 'landscape');
        doc.setFillColor(248, 250, 252);
        doc.rect(0, 0, 960, 540, 'F');
        doc.setFillColor(37, 99, 235);
        doc.rect(0, 0, 960, 8, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(22);
        doc.setTextColor(15, 23, 42);
        const title = slide.texts[0] || `Slide ${slide.number}`;
        doc.text(doc.splitTextToSize(title, 860), 48, 68);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(14);
        doc.setTextColor(51, 65, 85);
        let y = 115;
        for (const line of slide.texts.slice(1)) {
          const wrapped = doc.splitTextToSize(`• ${line}`, 850) as string[];
          for (const w of wrapped) {
            if (y > 460) break;
            doc.text(w, 54, y);
            y += 22;
          }
        }
        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text(`Slide ${slide.number} of ${slides.length}`, 48, 512);
      });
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
        warnings: ['Exported clean 16:9 text & bullet handouts; complex PowerPoint SmartArt, charts, and themes are omitted.'],
      };
    }

    default:
      throw new Error(`Unknown spreadsheet/presentation engine "${engineId}".`);
  }
}
