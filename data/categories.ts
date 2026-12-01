import type { ToolCategoryId, ToolCategoryMeta } from '@/types/tool';

export const TOOL_CATEGORIES: ToolCategoryMeta[] = [
  {
    id: 'pdf-tools',
    name: 'PDF Tools',
    shortName: 'PDF',
    description:
      'Edit, merge, split, compress, convert, sign, watermark, rotate, crop, and inspect PDF documents directly in your browser.',
    seoTitle: 'Free Online PDF Tools — Edit, Compress, Merge & Convert PDF | FileNexa',
    seoDescription:
      'Complete suite of browser-based PDF tools: advanced PDF editor, merge, split, compress, PDF to image, image to PDF, sign, watermark, and inspect PDFs privately.',
    iconName: 'FileText',
    accentColor: 'blue',
  },
  {
    id: 'image-tools',
    name: 'Image Tools',
    shortName: 'Images',
    description:
      'Convert JPG, PNG, WebP, AVIF, HEIC, SVG, and ICO files, compress images in bulk, crop, resize, adjust colors, and strip EXIF metadata.',
    seoTitle: 'Free Online Image Converter, Compressor & Editor | FileNexa',
    seoDescription:
      'Convert, resize, crop, compress, and optimize JPG, PNG, WebP, HEIC, SVG, AVIF, and ICO images locally in your browser without uploading files.',
    iconName: 'Image',
    accentColor: 'violet',
  },
  {
    id: 'document-tools',
    name: 'Document Tools',
    shortName: 'Documents',
    description:
      'Convert DOCX, Markdown, HTML, RTF, and TXT files, preview documents, count words, merge or split text, and compare revisions.',
    seoTitle: 'Free Online Document Converters & Text Tools | FileNexa',
    seoDescription:
      'Convert DOCX to HTML/TXT/PDF, Markdown to DOCX/HTML/PDF, RTF to TXT, compare documents, and inspect word counts locally in your browser.',
    iconName: 'FileSpreadsheet',
    accentColor: 'indigo',
  },
  {
    id: 'spreadsheet-tools',
    name: 'Spreadsheet Tools',
    shortName: 'Spreadsheets',
    description:
      'Convert between XLSX, CSV, JSON, and HTML, edit CSV tables visually, deduplicate rows, extract columns, and clean messy tabular data.',
    seoTitle: 'Free Online Excel, CSV & Spreadsheet Tools | FileNexa',
    seoDescription:
      'Convert XLSX to CSV or JSON, edit CSV files online, remove duplicate rows, extract columns, and inspect spreadsheets privately in your browser.',
    iconName: 'Table',
    accentColor: 'emerald',
  },
  {
    id: 'presentation-tools',
    name: 'Presentation Tools',
    shortName: 'Presentations',
    description:
      'Inspect PowerPoint PPTX files, extract slide text, speaker notes, and embedded media, count slides, and convert PDFs to slide decks.',
    seoTitle: 'Free Online PowerPoint PPTX Inspector & Converter Tools | FileNexa',
    seoDescription:
      'Extract text, notes, images, and metadata from PPTX presentations or convert PDFs to PPTX locally in your browser.',
    iconName: 'Presentation',
    accentColor: 'amber',
  },
  {
    id: 'audio-tools',
    name: 'Audio Tools',
    shortName: 'Audio',
    description:
      'Convert MP3, WAV, and OGG, trim and merge tracks, adjust volume or speed, normalize loudness, view waveforms, and record microphone audio.',
    seoTitle: 'Free Online Audio Converter, Trimmer & Waveform Tools | FileNexa',
    seoDescription:
      'Process audio locally using Web Audio API and FFmpeg.wasm: convert MP3/WAV/OGG, trim, merge, normalize, reverse, and record audio privately.',
    iconName: 'Music',
    accentColor: 'rose',
  },
  {
    id: 'video-tools',
    name: 'Video Tools',
    shortName: 'Video',
    description:
      'Convert MP4, WebM, and MOV, compress and resize videos, trim clips, mute audio, extract MP3/WAV audio, create GIFs, and capture frames.',
    seoTitle: 'Free Online Video Converter, Compressor & Frame Tools | FileNexa',
    seoDescription:
      'Convert, compress, trim, rotate, mute, extract frames, and create GIFs from video files directly in your browser using FFmpeg.wasm and Canvas.',
    iconName: 'Video',
    accentColor: 'sky',
  },
  {
    id: 'archive-tools',
    name: 'Archive & File Tools',
    shortName: 'Archives',
    description:
      'Create and extract ZIP archives, inspect TAR and GZIP files, split or merge binary files, and batch-rename files locally.',
    seoTitle: 'Free Online ZIP, TAR, GZIP & File Management Tools | FileNexa',
    seoDescription:
      'Create, extract, compress, and inspect ZIP, TAR, and GZIP archives, split or merge files, and bulk-rename local files without server uploads.',
    iconName: 'Archive',
    accentColor: 'slate',
  },
  {
    id: 'text-tools',
    name: 'Text Tools',
    shortName: 'Text',
    description:
      'Compare text differences, convert encodings and line endings, remove duplicate lines, inspect Unicode code points, and merge or split text.',
    seoTitle: 'Free Online Text Utilities, Diff Checker & Encoding Tools | FileNexa',
    seoDescription:
      'Compare text diffs, remove duplicate lines, convert CRLF/LF line endings, convert encodings, and inspect Unicode characters locally.',
    iconName: 'Type',
    accentColor: 'cyan',
  },
  {
    id: 'developer-tools',
    name: 'Developer Tools',
    shortName: 'Developer',
    description:
      'Format and validate JSON, HTML, CSS, JavaScript, YAML, XML, SQL, and Markdown, encode Base64/URLs, generate SHA-256/SHA-512 hashes, and detect magic-byte file types.',
    seoTitle: 'Free Online Developer Formatters, Hash & File Inspection Tools | FileNexa',
    seoDescription:
      'Format JSON, HTML, CSS, JS, YAML, XML, SQL, and Markdown, compute SHA-256/SHA-512/MD5 hashes, and inspect binary file signatures locally.',
    iconName: 'Code2',
    accentColor: 'purple',
  },
];

export const CATEGORY_MAP: Record<ToolCategoryId, ToolCategoryMeta> = TOOL_CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  },
  {} as Record<ToolCategoryId, ToolCategoryMeta>
);
