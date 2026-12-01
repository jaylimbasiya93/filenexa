'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, formatBytes, getExtension, sanitizeFileName, stripExtension } from '@/lib/utils/format';

export type ProgressCallback = (percent: number, message?: string) => void;

/**
 * Pure TypeScript 512-byte POSIX/USTAR TAR archive parser.
 */
function parseTarArchive(bytes: Uint8Array): Array<{ name: string; size: number; data: Uint8Array }> {
  const entries: Array<{ name: string; size: number; data: Uint8Array }> = [];
  let offset = 0;

  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512);
    const allZero = header.every((b) => b === 0);
    if (allZero) break;

    const readString = (start: number, len: number) => {
      const slice = header.subarray(start, start + len);
      const zeroIdx = slice.indexOf(0);
      return new TextDecoder().decode(zeroIdx >= 0 ? slice.subarray(0, zeroIdx) : slice).trim();
    };

    const name = readString(0, 100);
    const prefix = readString(345, 155);
    const fullName = prefix ? `${prefix}/${name}` : name;
    const sizeOctal = readString(124, 12).replace(/[^0-7]/g, '');
    const size = sizeOctal ? parseInt(sizeOctal, 8) : 0;
    const typeFlag = String.fromCharCode(header[156] || 48);

    offset += 512;
    if ((typeFlag === '0' || typeFlag === '\0') && fullName && size >= 0) {
      const data = bytes.slice(offset, Math.min(bytes.length, offset + size));
      entries.push({ name: fullName, size, data });
    }
    const paddedSize = Math.ceil(size / 512) * 512;
    offset += paddedSize;
  }

  return entries;
}

export async function runArchiveEngine(
  engineId: string,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: ProgressCallback
): Promise<ProcessingReport> {
  switch (engineId) {
    case 'zip-create': {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const level = Math.max(1, Math.min(9, Number(options.level || 6)));
      let archiveName = sanitizeFileName(String(options.archiveName || 'archive.zip'));
      if (!archiveName.toLowerCase().endsWith('.zip')) archiveName += '.zip';

      let totalIn = 0;
      for (const file of files) {
        totalIn += file.size;
        const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        zip.file(rel, await file.arrayBuffer());
      }

      const blob = await zip.generateAsync(
        {
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level },
        },
        (meta) => onProgress(Math.round(meta.percent), `Compressing (${Math.round(meta.percent)}%)...`)
      );

      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: archiveName,
            mimeType: 'application/zip',
            blob,
            size: blob.size,
            originalSize: totalIn,
          },
        ],
        summary: `Bundled ${files.length} file(s) into ${archiveName}.`,
      };
    }

    case 'zip-extract': {
      const file = files[0];
      const JSZip = (await import('jszip')).default;
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      if (!entries.length) throw new Error('This ZIP archive contains no files.');

      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        onProgress(Math.round(((i + 1) / entries.length) * 95), `Extracting ${entry.name}...`);
        const blob = await entry.async('blob');
        const ext = getExtension(entry.name);
        const mime =
          ext === 'png'
            ? 'image/png'
            : ext === 'jpg' || ext === 'jpeg'
            ? 'image/jpeg'
            : ext === 'txt' || ext === 'md' || ext === 'csv' || ext === 'json'
            ? 'text/plain'
            : 'application/octet-stream';
        const cleanBlob = new Blob([blob], { type: mime });
        const fileName = entry.name.split('/').pop() || entry.name;
        outputs.push({
          id: createId('out'),
          fileName,
          mimeType: mime,
          blob: cleanBlob,
          size: cleanBlob.size,
          previewUrl: mime.startsWith('image/') ? URL.createObjectURL(cleanBlob) : undefined,
          textPreview: mime === 'text/plain' && cleanBlob.size < 200_000 ? await cleanBlob.text() : undefined,
        });
      }

      onProgress(100, 'Done');
      return {
        outputs,
        summary: `Extracted ${outputs.length} file(s) from "${file.name}".`,
      };
    }

    case 'zip-recompress': {
      const file = files[0];
      const JSZip = (await import('jszip')).default;
      const src = await JSZip.loadAsync(await file.arrayBuffer());
      const dst = new JSZip();
      for (const [path, entry] of Object.entries(src.files)) {
        if (!entry.dir) {
          dst.file(path, await entry.async('uint8array'));
        }
      }
      const blob = await dst.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 9 } },
        (meta) => onProgress(Math.round(meta.percent), `Recompressing (${Math.round(meta.percent)}%)...`)
      );
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}-level9.zip`,
            mimeType: 'application/zip',
            blob,
            size: blob.size,
            originalSize: file.size,
          },
        ],
      };
    }

    case 'tar-extract': {
      const file = files[0];
      const { gunzipSync } = await import('fflate');
      let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer());
      // Detect gzip magic 1f 8b
      if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
        onProgress(35, 'Decompressing GZIP layer...');
        bytes = gunzipSync(bytes);
      }
      onProgress(65, 'Parsing TAR blocks...');
      const entries = parseTarArchive(bytes);
      if (!entries.length) throw new Error('No files found inside TAR archive.');

      const outputs: ProcessedFileOutput[] = entries.map((entry) => {
        const fileName = entry.name.split('/').pop() || entry.name;
        const blob = new Blob([new Uint8Array(entry.data)], { type: 'application/octet-stream' });
        return {
          id: createId('out'),
          fileName,
          mimeType: 'application/octet-stream',
          blob,
          size: blob.size,
        };
      });

      onProgress(100, 'Done');
      return {
        outputs,
        summary: `Extracted ${outputs.length} file(s) from TAR archive.`,
      };
    }

    case 'gzip-compress': {
      const { gzipSync } = await import('fflate');
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `GZIP compressing ${file.name}...`);
        const compressed = gzipSync(new Uint8Array(await file.arrayBuffer()), { level: 9 });
        const blob = new Blob([new Uint8Array(compressed)], { type: 'application/gzip' });
        outputs.push({
          id: createId('out'),
          fileName: `${file.name}.gz`,
          mimeType: 'application/gzip',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'gzip-decompress': {
      const { gunzipSync } = await import('fflate');
      const outputs: ProcessedFileOutput[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Decompressing ${file.name}...`);
        const raw = gunzipSync(new Uint8Array(await file.arrayBuffer()));
        const restoredName = file.name.toLowerCase().endsWith('.gz')
          ? file.name.slice(0, -3)
          : `${file.name}.extracted`;
        const blob = new Blob([new Uint8Array(raw)], { type: 'application/octet-stream' });
        outputs.push({
          id: createId('out'),
          fileName: restoredName,
          mimeType: 'application/octet-stream',
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs };
    }

    case 'file-split': {
      const file = files[0];
      const chunkBytes = Math.max(64 * 1024, Math.round(Number(options.chunkMB || 5) * 1024 * 1024));
      const totalParts = Math.ceil(file.size / chunkBytes);
      if (totalParts > 200) throw new Error('Chunk size too small (would produce over 200 parts). Increase MB per chunk.');

      const outputs: ProcessedFileOutput[] = [];
      for (let p = 0; p < totalParts; p++) {
        const start = p * chunkBytes;
        const end = Math.min(file.size, start + chunkBytes);
        const slice = file.slice(start, end);
        outputs.push({
          id: createId('out'),
          fileName: `${file.name}.part${String(p + 1).padStart(3, '0')}`,
          mimeType: 'application/octet-stream',
          blob: slice,
          size: slice.size,
        });
      }
      onProgress(100, 'Done');
      return {
        outputs,
        summary: `Split ${formatBytes(file.size)} into ${outputs.length} parts.`,
      };
    }

    case 'file-merge': {
      if (files.length < 2) throw new Error('Upload at least 2 file parts to merge.');
      const outputName = sanitizeFileName(String(options.outputName || 'restored-file.bin'));
      const totalSize = files.reduce((s, f) => s + f.size, 0);
      const merged = new Blob(files, { type: 'application/octet-stream' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: outputName,
            mimeType: 'application/octet-stream',
            blob: merged,
            size: merged.size,
            originalSize: totalSize,
          },
        ],
        summary: `Merged ${files.length} parts into ${outputName} (${formatBytes(merged.size)}).`,
      };
    }

    case 'bulk-rename': {
      const JSZip = (await import('jszip')).default;
      const prefix = String(options.prefix || '');
      const suffix = String(options.suffix || '');
      const find = String(options.find || '');
      const replace = String(options.replace || '');
      const addNumbers = options.addNumbers !== false;
      const caseMode = String(options.caseMode || 'keep');

      const zip = new JSZip();
      const mapping: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = getExtension(file.name);
        let stem = stripExtension(file.name);
        if (find) stem = stem.split(find).join(replace);
        if (caseMode === 'lower') stem = stem.toLowerCase();
        else if (caseMode === 'kebab') stem = stem.toLowerCase().replace(/[\s_]+/g, '-');
        const num = addNumbers ? `-${String(i + 1).padStart(3, '0')}` : '';
        const newName = sanitizeFileName(`${prefix}${stem}${suffix}${num}${ext ? `.${ext}` : ''}`);
        zip.file(newName, await file.arrayBuffer());
        mapping.push(`${file.name}  →  ${newName}`);
      }

      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: 'renamed-files.zip',
            mimeType: 'application/zip',
            blob,
            size: blob.size,
            textPreview: mapping.join('\n'),
          },
        ],
        summary: `Renamed ${files.length} file(s) inside renamed-files.zip.`,
      };
    }

    default:
      throw new Error(`Unknown archive engine "${engineId}".`);
  }
}
