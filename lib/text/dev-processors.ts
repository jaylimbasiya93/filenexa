'use client';

import type { ProcessedFileOutput, ProcessingReport } from '@/types/tool';
import { createId, formatBytes, stripExtension } from '@/lib/utils/format';
import { inspectMagicBytes } from '@/lib/validation/file-validation';

export type ProgressCallback = (percent: number, message?: string) => void;

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    Object.keys(value as Record<string, unknown>)
      .sort()
      .forEach((k) => {
        sorted[k] = sortKeysDeep((value as Record<string, unknown>)[k]);
      });
    return sorted;
  }
  return value;
}

function formatXmlString(xml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error(parseErr.textContent || 'Invalid XML syntax.');
  }

  const reg = /(>)(<)(\/*)/g;
  const normalized = xml.replace(/\r?\n/g, '').replace(reg, '$1\n$2$3');
  let pad = 0;
  return normalized
    .split('\n')
    .map((node) => {
      let indent = 0;
      if (node.match(/.+<\/\w[^>]*>$/)) indent = 0;
      else if (node.match(/^<\/\w/)) {
        if (pad !== 0) pad -= 1;
      } else if (node.match(/^<\w([^>]*[^/])?>.*$/)) indent = 1;
      const line = '  '.repeat(pad) + node.trim();
      pad += indent;
      return line;
    })
    .join('\n')
    .trim();
}

function formatSqlQuery(sql: string): string {
  const keywords = [
    'SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN',
    'JOIN', 'ON', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET',
    'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'AND', 'OR', 'UNION ALL', 'UNION',
  ];
  // Protect string literals temporarily
  const strings: string[] = [];
  let masked = sql.replace(/'([^']|'')*'/g, (match) => {
    strings.push(match);
    return `__SQL_STR_${strings.length - 1}__`;
  });

  masked = masked.replace(/\s+/g, ' ').trim();
  const newlineKeywords = [
    'SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN',
    'JOIN', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'VALUES', 'SET', 'UNION ALL', 'UNION',
  ];
  for (const kw of keywords) {
    const regex = new RegExp(`\\b${kw.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    masked = masked.replace(regex, kw);
  }
  for (const kw of newlineKeywords) {
    const regex = new RegExp(`\\s*\\b${kw}\\b\\s*`, 'g');
    masked = masked.replace(regex, `\n${kw} `);
  }
  masked = masked.replace(/\s+\b(AND|OR)\b\s+/g, '\n  $1 ');
  masked = masked.replace(/,\s*/g, ',\n  ');

  return masked
    .replace(/__SQL_STR_(\d+)__/g, (_, idx) => strings[Number(idx)] ?? '')
    .trim();
}

function crc32Hex(bytes: Uint8Array): string {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

async function digestHex(algo: AlgorithmIdentifier, buffer: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest(algo, buffer);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function runDevAndTextTransform(
  engineId: string,
  textInput: string,
  options: Record<string, string | number | boolean>
): Promise<{ output: string; extension: string; mimeType: string; summary?: string }> {
  switch (engineId) {
    case 'format-json': {
      const parsed = JSON.parse(textInput);
      const data = options.sortKeys ? sortKeysDeep(parsed) : parsed;
      const mode = String(options.mode || 'pretty2');
      const formatted =
        mode === 'minify'
          ? JSON.stringify(data)
          : JSON.stringify(data, null, mode === 'pretty4' ? 4 : 2);
      return { output: formatted, extension: 'json', mimeType: 'application/json', summary: 'Valid JSON.' };
    }

    case 'format-prettier': {
      const prettier = (await import('prettier/standalone')).default;
      const htmlPlugin = (await import('prettier/plugins/html')).default;
      const postcssPlugin = (await import('prettier/plugins/postcss')).default;
      const babelPlugin = (await import('prettier/plugins/babel')).default;
      const estreePlugin = (await import('prettier/plugins/estree')).default;
      const markdownPlugin = (await import('prettier/plugins/markdown')).default;

      const parser = String(options.parser || 'html');
      const formatted = await prettier.format(textInput, {
        parser,
        plugins: [htmlPlugin, postcssPlugin, babelPlugin, estreePlugin, markdownPlugin],
        tabWidth: 2,
        singleQuote: true,
      });
      const extMap: Record<string, string> = { html: 'html', css: 'css', babel: 'js', markdown: 'md' };
      return {
        output: formatted,
        extension: extMap[parser] || 'txt',
        mimeType: 'text/plain',
        summary: `Formatted with Prettier (${parser}).`,
      };
    }

    case 'format-yaml': {
      const yaml = (await import('js-yaml')).default;
      const parsed = yaml.load(textInput);
      const outFmt = String(options.outputFormat || 'yaml');
      if (outFmt === 'json') {
        return {
          output: JSON.stringify(parsed, null, 2),
          extension: 'json',
          mimeType: 'application/json',
          summary: 'Converted valid YAML to JSON.',
        };
      }
      return {
        output: yaml.dump(parsed, { indent: 2, lineWidth: 100 }),
        extension: 'yaml',
        mimeType: 'text/yaml',
        summary: 'Valid YAML formatted.',
      };
    }

    case 'format-xml': {
      const formatted = formatXmlString(textInput);
      return { output: formatted, extension: 'xml', mimeType: 'application/xml', summary: 'Valid XML formatted.' };
    }

    case 'format-sql': {
      return {
        output: formatSqlQuery(textInput),
        extension: 'sql',
        mimeType: 'application/sql',
        summary: 'SQL formatted.',
      };
    }

    case 'base64-encode': {
      const bytes = new TextEncoder().encode(textInput);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      let b64 = btoa(bin);
      if (options.urlSafe) {
        b64 = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      }
      return { output: b64, extension: 'txt', mimeType: 'text/plain', summary: `Encoded ${bytes.length} UTF-8 bytes.` };
    }

    case 'base64-decode': {
      let clean = textInput.trim().replace(/-/g, '+').replace(/_/g, '/');
      while (clean.length % 4 !== 0) clean += '=';
      const bin = atob(clean);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      return { output: decoded, extension: 'txt', mimeType: 'text/plain', summary: `Decoded ${bytes.length} bytes.` };
    }

    case 'url-codec': {
      const mode = String(options.mode || 'encode');
      const output =
        mode === 'decode' ? decodeURIComponent(textInput) : encodeURIComponent(textInput);
      return { output, extension: 'txt', mimeType: 'text/plain' };
    }

    case 'text-dedupe-lines': {
      const trimLines = options.trimLines !== false;
      const removeEmpty = options.removeEmpty !== false;
      const ci = Boolean(options.caseInsensitive);
      const sortAlpha = Boolean(options.sortAlpha);
      const rawLines = textInput.split(/\r?\n/);
      const seen = new Set<string>();
      const kept: string[] = [];

      for (const raw of rawLines) {
        const line = trimLines ? raw.trim() : raw;
        if (removeEmpty && line.length === 0) continue;
        const key = ci ? line.toLowerCase() : line;
        if (!seen.has(key)) {
          seen.add(key);
          kept.push(line);
        }
      }
      if (sortAlpha) kept.sort((a, b) => a.localeCompare(b));
      return {
        output: kept.join('\n'),
        extension: 'txt',
        mimeType: 'text/plain',
        summary: `Kept ${kept.length} unique lines (removed ${rawLines.length - kept.length}).`,
      };
    }

    case 'unicode-inspect': {
      const chars = Array.from(textInput);
      const encoder = new TextEncoder();
      const rows = chars.slice(0, 500).map((ch, index) => {
        const cp = ch.codePointAt(0) ?? 0;
        const hexCp = `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
        const utf8 = Array.from(encoder.encode(ch))
          .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
          .join(' ');
        const invisible = cp === 0x200b || cp === 0x200c || cp === 0x200d || cp === 0xfeff || cp === 0x00a0;
        return {
          index,
          char: cp < 32 ? `[CTRL 0x${cp.toString(16)}]` : ch,
          codePoint: hexCp,
          utf8Hex: utf8,
          invisibleFlag: invisible || undefined,
        };
      });
      return {
        output: JSON.stringify({ totalCodePoints: chars.length, inspected: rows }, null, 2),
        extension: 'json',
        mimeType: 'application/json',
        summary: `Inspected ${chars.length} Unicode scalar values.`,
      };
    }

    default:
      throw new Error(`Text Studio does not handle engine "${engineId}".`);
  }
}

export async function runDevAndTextFileEngine(
  engineId: string,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: ProgressCallback
): Promise<ProcessingReport> {
  switch (engineId) {
    case 'file-hash': {
      const expected = String(options.expectedHash || '').trim().toLowerCase();
      const results = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Hashing ${file.name}...`);
        const buf = await file.arrayBuffer();
        const [sha256, sha512, sha1] = await Promise.all([
          digestHex('SHA-256', buf),
          digestHex('SHA-512', buf),
          digestHex('SHA-1', buf),
        ]);
        const crc32 = crc32Hex(new Uint8Array(buf));
        results.push({
          fileName: file.name,
          size: formatBytes(file.size),
          sha256,
          sha512,
          sha1,
          crc32,
          ...(expected ? { expectedMatch: sha256 === expected ? 'MATCH' : 'MISMATCH' } : {}),
        });
      }
      const jsonText = JSON.stringify(files.length === 1 ? results[0] : results, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: files.length === 1 ? `${stripExtension(files[0].name)}-hashes.json` : 'file-hashes.json',
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
        summary:
          expected && results[0]
            ? `SHA-256 verification: ${results[0].expectedMatch} (${results[0].sha256})`
            : `Computed SHA-256, SHA-512, SHA-1, and CRC32 for ${files.length} file(s).`,
      };
    }

    case 'file-inspect': {
      const results = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(Math.round(((i + 0.5) / files.length) * 90), `Inspecting ${file.name}...`);
        const magic = await inspectMagicBytes(file);
        results.push({
          fileName: file.name,
          sizeBytes: file.size,
          sizeFormatted: formatBytes(file.size),
          browserReportedMime: file.type || 'unknown',
          magicDetectedExt: magic.ext || 'plain-text or unknown binary',
          magicDetectedMime: magic.mime || 'unknown',
          leading16BytesHex: magic.hexHeader,
        });
      }
      const jsonText = JSON.stringify(files.length === 1 ? results[0] : results, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: 'file-type-report.json',
            mimeType: 'application/json',
            blob,
            size: blob.size,
            textPreview: jsonText,
          },
        ],
      };
    }

    case 'line-endings': {
      const target = String(options.target || 'lf');
      const eol = target === 'crlf' ? '\r\n' : '\n';
      const outputs: ProcessedFileOutput[] = [];
      for (const file of files) {
        const text = (await file.text()).replace(/\r\n|\r|\n/g, eol);
        const blob = new Blob([text], { type: file.type || 'text/plain;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: file.name,
          mimeType: blob.type,
          blob,
          size: blob.size,
          originalSize: file.size,
        });
      }
      onProgress(100, 'Done');
      return { outputs, summary: `Converted line endings to ${target.toUpperCase()}.` };
    }

    case 'encoding-convert': {
      const sourceEnc = String(options.sourceEncoding || 'windows-1252');
      const addBom = Boolean(options.addBom);
      const outputs: ProcessedFileOutput[] = [];
      for (const file of files) {
        const decoder = new TextDecoder(sourceEnc, { fatal: false });
        const decoded = decoder.decode(await file.arrayBuffer()).replace(/^\uFEFF/, '');
        const encoded = new TextEncoder().encode((addBom ? '\uFEFF' : '') + decoded);
        const blob = new Blob([encoded], { type: 'text/plain;charset=utf-8' });
        outputs.push({
          id: createId('out'),
          fileName: file.name,
          mimeType: 'text/plain',
          blob,
          size: blob.size,
          originalSize: file.size,
          textPreview: decoded.slice(0, 4000),
        });
      }
      onProgress(100, 'Done');
      return { outputs, summary: `Converted ${files.length} file(s) from ${sourceEnc} to UTF-8.` };
    }

    default: {
      // Fallback so files dropped on universal mode for text-studio engines also work
      const file = files[0];
      const text = await file.text();
      const res = await runDevAndTextTransform(engineId, text, options);
      const blob = new Blob([res.output], { type: res.mimeType });
      onProgress(100, 'Done');
      return {
        outputs: [
          {
            id: createId('out'),
            fileName: `${stripExtension(file.name)}.${res.extension}`,
            mimeType: res.mimeType,
            blob,
            size: blob.size,
            originalSize: file.size,
            textPreview: res.output.slice(0, 6000),
          },
        ],
        summary: res.summary,
      };
    }
  }
}
