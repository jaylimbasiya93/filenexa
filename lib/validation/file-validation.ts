import { z } from 'zod';
import { getExtension, formatBytes } from '@/lib/utils/format';

export const FileValidationSchema = z.object({
  maxSizeMB: z.number().positive(),
  allowedExtensions: z.array(z.string()).optional(),
  multiple: z.boolean().default(true),
});

export interface FileValidationResult {
  valid: File[];
  rejected: Array<{ file: File; reason: string }>;
}

export function parseAcceptExtensions(accept: string): string[] {
  if (!accept || accept.trim() === '*' || accept.trim() === '*/*') return [];
  return accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.startsWith('.'))
    .map((token) => token.slice(1));
}

export function validateFiles(
  files: File[],
  options: {
    accept: string;
    maxFileSizeMB: number;
    multiple: boolean;
  }
): FileValidationResult {
  const allowedExts = parseAcceptExtensions(options.accept);
  const maxBytes = options.maxFileSizeMB * 1024 * 1024;
  const valid: File[] = [];
  const rejected: Array<{ file: File; reason: string }> = [];

  const candidateFiles = options.multiple ? files : files.slice(0, 1);

  if (!options.multiple && files.length > 1) {
    files.slice(1).forEach((f) => {
      rejected.push({
        file: f,
        reason: 'This tool processes one file at a time.',
      });
    });
  }

  for (const file of candidateFiles) {
    if (file.size === 0) {
      rejected.push({ file, reason: 'File is empty (0 bytes).' });
      continue;
    }

    if (file.size > maxBytes) {
      rejected.push({
        file,
        reason: `File exceeds the ${options.maxFileSizeMB} MB browser memory safety limit (${formatBytes(file.size)}).`,
      });
      continue;
    }

    if (allowedExts.length > 0) {
      const ext = getExtension(file.name);
      const mimeMatches =
        options.accept.includes('image/*') && file.type.startsWith('image/')
          ? true
          : options.accept.includes('audio/*') && file.type.startsWith('audio/')
          ? true
          : options.accept.includes('video/*') && file.type.startsWith('video/')
          ? true
          : options.accept.includes('text/*') && file.type.startsWith('text/')
          ? true
          : false;

      if (!allowedExts.includes(ext) && !mimeMatches) {
        rejected.push({
          file,
          reason: `Unsupported file type ".${ext || 'unknown'}". Expected: ${allowedExts.map((e) => `.${e}`).join(', ')}.`,
        });
        continue;
      }
    }

    valid.push(file);
  }

  return { valid, rejected };
}

export async function inspectMagicBytes(file: File): Promise<{
  ext?: string;
  mime?: string;
  hexHeader: string;
}> {
  const slice = file.slice(0, 4100);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const hexHeader = Array.from(bytes.slice(0, 16))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  try {
    const { fileTypeFromBuffer } = await import('file-type');
    const detected = await fileTypeFromBuffer(bytes);
    if (detected) {
      return {
        ext: detected.ext,
        mime: detected.mime,
        hexHeader,
      };
    }
  } catch {
    // Fallback to text/XML/SVG/UTF heuristic below
  }

  const headText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 512)).trimStart();
  if (headText.startsWith('%PDF-')) {
    return { ext: 'pdf', mime: 'application/pdf', hexHeader };
  }
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return { ext: 'svg', mime: 'image/svg+xml', hexHeader };
  }
  if (headText.startsWith('{\\rtf')) {
    return { ext: 'rtf', mime: 'application/rtf', hexHeader };
  }
  if (headText.startsWith('{') || headText.startsWith('[')) {
    return { ext: 'json', mime: 'application/json', hexHeader };
  }

  return { hexHeader };
}
