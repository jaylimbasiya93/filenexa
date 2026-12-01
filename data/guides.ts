import type { GuideDefinition } from '@/types/tool';

export const GUIDES: GuideDefinition[] = [
  {
    slug: 'how-to-compress-pdf-without-losing-quality',
    title: 'How to Compress PDF Without Losing Quality',
    description:
      'Learn when to use lossless PDF stream optimization versus 150 DPI image downsampling to reduce PDF size without blurry text.',
    category: 'pdf-tools',
    readTime: '4 min read',
    updatedAt: '2026-12-01',
    intro:
      'PDF files bloat for two main reasons: unoptimized embedded photos/scans or bloated object streams. Choosing the right compression method keeps text razor-sharp while trimming megabytes.',
    sections: [
      {
        id: 'text-vs-scanned',
        heading: '1. Identify Whether Your PDF Is Text-Based or Scanned',
        paragraphs: [
          'If you can highlight individual words inside your PDF, it is a vector/text PDF. Use Lossless Structural compression first so fonts and vector lines remain crisp.',
          'If your PDF consists of scanned pages or exported slide decks, embedded JPEG/PNG images account for 95%+ of the file size. Balanced (150 DPI) or Strong (96 DPI) downsampling delivers dramatic savings.',
        ],
        tip: 'Run PDF File Size Analyzer first to inspect average KB per page before compressing.',
      },
      {
        id: 'step-by-step',
        heading: '2. Step-by-Step Browser Compression',
        paragraphs: ['Follow these steps using FileNexa Compress PDF:'],
        bullets: [
          'Open Compress PDF and drop your document.',
          'Select Balanced (150 DPI) for scans or Lossless Structural for text documents.',
          'Check the real before-and-after byte savings badge before downloading.',
        ],
      },
    ],
    relatedToolSlugs: ['compress-pdf', 'reduce-pdf-size', 'pdf-file-size-analyzer', 'remove-pdf-metadata'],
    faq: [
      {
        question: 'Why does Lossless mode keep selectable text while DPI mode flattens pages?',
        answer:
          'Lossless mode re-packs internal PDF object streams without changing content, whereas DPI downsampling re-renders pages at a lower pixel density.',
      },
    ],
  },
  {
    slug: 'how-to-convert-webp-to-png',
    title: 'How to Convert WebP to PNG',
    description:
      'Turn modern WebP images downloaded from the web into universally supported lossless PNG files.',
    category: 'image-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Many websites serve images in WebP for faster page loads, but desktop editors, slide software, and legacy CMS tools often require PNG.',
    sections: [
      {
        id: 'transparency',
        heading: '1. Preserve Transparency Cleanly',
        paragraphs: [
          'Unlike JPG, PNG supports a full alpha transparency channel. Converting WebP directly to PNG preserves transparent logos and cutouts without introducing a solid white box.',
        ],
      },
      {
        id: 'batch-steps',
        heading: '2. Batch Convert WebP Files in Seconds',
        paragraphs: ['Use WebP to PNG to drag and convert multiple WebP files at once and download them as a single ZIP.'],
      },
    ],
    relatedToolSlugs: ['webp-to-png', 'webp-to-jpg', 'png-to-webp'],
    faq: [
      {
        question: 'Why is the converted PNG larger than the WebP?',
        answer: 'PNG uses lossless compression, while WebP often uses more aggressive compression.',
      },
    ],
  },
  {
    slug: 'how-to-convert-png-to-webp',
    title: 'How to Convert PNG to WebP',
    description:
      'Cut website image payload by 30%–70% by converting heavy PNGs into transparent WebP assets.',
    category: 'image-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Large PNG screenshots and UI illustrations frequently slow down Largest Contentful Paint (LCP). WebP keeps alpha transparency while shrinking file weight substantially.',
    sections: [
      {
        id: 'quality-guide',
        heading: 'Choosing the Right WebP Quality',
        paragraphs: [
          'For UI screenshots and product graphics, 82%–90% WebP quality keeps edges crisp while eliminating over half of the original PNG bytes.',
        ],
      },
    ],
    relatedToolSlugs: ['png-to-webp', 'compress-webp', 'optimize-images-for-websites' in {} ? 'compress-image' : 'compress-image'],
    faq: [
      {
        question: 'Do all browsers support WebP transparency?',
        answer: 'Yes, Chrome, Safari, Edge, and Firefox all render transparent WebP images.',
      },
    ],
  },
  {
    slug: 'how-to-reduce-image-file-size',
    title: 'How to Reduce Image File Size',
    description:
      'Combine pixel resizing, quality tuning, and modern formats to shrink photos and screenshots without artifacts.',
    category: 'image-tools',
    readTime: '4 min read',
    updatedAt: '2026-12-01',
    intro:
      'Reducing image weight is the single highest-impact optimization for email attachments, web performance, and online forms.',
    sections: [
      {
        id: 'three-levers',
        heading: 'Three Levers for Smaller Images',
        paragraphs: [
          'First, resize oversized 4000px camera photos down to the maximum width you actually display (e.g. 1600px). Second, adjust quality to 75%–82%. Third, choose WebP for web or JPG for universal photos.',
        ],
      },
    ],
    relatedToolSlugs: ['compress-image', 'image-resizer', 'compress-jpg', 'remove-image-metadata'],
    faq: [
      {
        question: 'Does removing EXIF metadata also save space?',
        answer: 'Yes, camera thumbnails and XMP blocks can add 20–80 KB per photo.',
      },
    ],
  },
  {
    slug: 'how-to-merge-pdf-files',
    title: 'How to Merge PDF Files',
    description:
      'Combine invoices, contracts, and scanned reports into one cleanly ordered PDF right in your browser.',
    category: 'pdf-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Instead of emailing five separate attachments, merging PDFs creates a single organized document while keeping every page vector-sharp.',
    sections: [
      {
        id: 'ordering',
        heading: 'Reorder Before Merging',
        paragraphs: [
          'Drop all your PDFs into Merge PDF, use the up/down queue buttons to set the exact sequence, and export your combined PDF.',
        ],
      },
    ],
    relatedToolSlugs: ['merge-pdf', 'organize-pdf', 'split-pdf'],
    faq: [
      {
        question: 'Does merging alter text selectability?',
        answer: 'No, FileNexa copies PDF page trees losslessly.',
      },
    ],
  },
  {
    slug: 'how-to-split-pdf-pages',
    title: 'How to Split PDF Pages',
    description:
      'Break a large PDF into single-page PDFs, fixed page chunks, or custom ranges like 1-3, 4-8.',
    category: 'pdf-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Extracting chapters or separating multi-invoice PDFs takes seconds when you can split by page range or fixed chunks.',
    sections: [
      {
        id: 'modes',
        heading: 'Three Ways to Split a PDF',
        paragraphs: [
          'Choose Every Page to get individual 1-page PDFs, Custom Ranges (e.g. 1-3, 4-6) for chapters, or Fixed Chunks for uniform batches.',
        ],
      },
    ],
    relatedToolSlugs: ['split-pdf', 'extract-pdf-pages', 'delete-pdf-pages'],
    faq: [
      {
        question: 'Can I download all split PDFs together?',
        answer: 'Yes, click Download All as ZIP when splitting produces multiple files.',
      },
    ],
  },
  {
    slug: 'how-to-edit-pdf-online',
    title: 'How to Edit PDF Online',
    description:
      'Annotate contracts, highlight text, add images and signatures, and reorganize pages cleanly in your browser.',
    category: 'pdf-tools',
    readTime: '5 min read',
    updatedAt: '2026-12-01',
    intro:
      'Modern browser PDF editors let you annotate, sign, draw, mask, and reorganize documents without installing heavy desktop suites or uploading confidential files.',
    sections: [
      {
        id: 'workspace-tour',
        heading: 'Using the Three-Panel PDF Workspace',
        paragraphs: [
          'Use the left sidebar to reorder, rotate, duplicate, or insert blank pages. Use the top toolbar to place text, images, freehand strokes, highlights, shapes, or signatures, and fine-tune styling in the right properties panel.',
        ],
      },
    ],
    relatedToolSlugs: ['edit-pdf', 'sign-pdf', 'add-text-to-pdf', 'add-pdf-watermark'],
    faq: [
      {
        question: 'Does browser editing support undo and redo?',
        answer: 'Yes, full undo/redo history is built into the top toolbar.',
      },
    ],
  },
  {
    slug: 'how-to-add-text-to-pdf',
    title: 'How to Add Text to PDF',
    description:
      'Type answers onto non-fillable PDF forms and place styled text labels anywhere on a page.',
    category: 'pdf-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Many government and business PDFs lack interactive form fields. Placing custom text boxes lets you fill them neatly without printing and scanning.',
    sections: [
      {
        id: 'steps',
        heading: 'Placing and Styling Text Boxes',
        paragraphs: [
          'Open your PDF in Add Text to PDF, select the Text tool, click where you need text, and adjust font, size, and color in the right sidebar.',
        ],
      },
    ],
    relatedToolSlugs: ['add-text-to-pdf', 'edit-pdf', 'sign-pdf'],
    faq: [
      {
        question: 'Which fonts are embedded cleanly?',
        answer: 'Standard PDF fonts Helvetica, Times Roman, and Courier embed with zero font-licensing issues.',
      },
    ],
  },
  {
    slug: 'how-to-convert-word-to-pdf',
    title: 'How to Convert Word to PDF',
    description:
      'Convert `.docx` Word documents into portable PDF files directly inside your browser.',
    category: 'document-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'PDF ensures your document reads cleanly across phones, tablets, and desktops without missing fonts or accidental edits.',
    sections: [
      {
        id: 'how',
        heading: 'Converting DOCX Locally',
        paragraphs: [
          'Upload your `.docx` file to Word (DOCX) to PDF. FileNexa parses paragraphs, headings, and lists locally and exports a clean paginated PDF.',
        ],
      },
    ],
    relatedToolSlugs: ['docx-to-pdf', 'docx-to-html', 'pdf-to-word'],
    faq: [
      {
        question: 'Are complex Word SmartArt graphics preserved?',
        answer: 'Browser conversion focuses on clean headings, body text, and lists; complex desktop publishing layouts may simplify.',
      },
    ],
  },
  {
    slug: 'how-to-convert-excel-to-pdf',
    title: 'How to Convert Excel to PDF',
    description:
      'Turn spreadsheet data into clean, printable PDF tables via CSV or XLSX export workflows.',
    category: 'spreadsheet-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Sharing spreadsheets as PDFs prevents accidental formula edits and guarantees consistent table viewing on mobile devices.',
    sections: [
      {
        id: 'workflow',
        heading: 'Quick Two-Step or Direct CSV to PDF',
        paragraphs: [
          'Convert your `.xlsx` sheet to CSV with XLSX to CSV (or clean columns in CSV Editor), then render a landscape PDF table with CSV to PDF.',
        ],
      },
    ],
    relatedToolSlugs: ['xlsx-to-csv', 'csv-to-pdf', 'xlsx-to-html'],
    faq: [
      {
        question: 'Should I use Landscape or Portrait for wide spreadsheets?',
        answer: 'Landscape orientation fits significantly more columns comfortably without wrapping.',
      },
    ],
  },
  {
    slug: 'how-to-convert-jpg-to-pdf',
    title: 'How to Convert JPG to PDF',
    description:
      'Combine photos, receipts, and scanned pages into one neat A4 or US Letter PDF.',
    category: 'pdf-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Packaging receipts or scanned IDs as a single multi-page PDF makes expense reports and applications effortless.',
    sections: [
      {
        id: 'tips',
        heading: 'Choosing Page Size & Margins',
        paragraphs: [
          'Pick A4 or US Letter for standard printing, or Fit to Image Dimensions when creating digital portfolios. Auto orientation rotates pages to match each photo.',
        ],
      },
    ],
    relatedToolSlugs: ['jpg-to-pdf', 'image-to-pdf', 'png-to-pdf'],
    faq: [
      {
        question: 'Does JPG to PDF re-compress my photos?',
        answer: 'No, pdf-lib embeds original JPEG streams directly.',
      },
    ],
  },
  {
    slug: 'how-to-convert-pdf-to-jpg',
    title: 'How to Convert PDF to JPG',
    description:
      'Export individual PDF pages as sharp JPG images for slides, social posts, and previews.',
    category: 'pdf-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Sometimes you only need one chart or page from a PDF as a crisp image to drop into a slide deck or document.',
    sections: [
      {
        id: 'dpi',
        heading: 'Picking the Right Render Resolution',
        paragraphs: [
          'Use 2x (144 DPI) for sharp screen viewing and 3x (216 DPI) when printing or zooming into dense diagrams.',
        ],
      },
    ],
    relatedToolSlugs: ['pdf-to-jpg', 'pdf-to-png', 'pdf-to-webp'],
    faq: [
      {
        question: 'Can I download every page at once?',
        answer: 'Yes, multi-page exports include a one-click Download All as ZIP button.',
      },
    ],
  },
  {
    slug: 'how-to-compress-images-in-bulk',
    title: 'How to Compress Images in Bulk',
    description:
      'Optimize dozens of JPG, PNG, and WebP photos simultaneously using background Web Workers.',
    category: 'image-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Compressing images one at a time wastes hours. Bulk Web Worker compression lets you drop an entire batch and export a single ZIP.',
    sections: [
      {
        id: 'batch',
        heading: 'Setting Target Size Limits',
        paragraphs: [
          'In Bulk Image Compressor, set quality to ~80% and an optional max MB cap (such as 0.5 MB) to keep every photo lightweight.',
        ],
      },
    ],
    relatedToolSlugs: ['compress-image', 'bulk-image-resizer', 'bulk-file-renamer'],
    faq: [
      {
        question: 'Does bulk compression freeze my browser tab?',
        answer: 'No, heavy encoding runs in background Web Workers.',
      },
    ],
  },
  {
    slug: 'how-to-reduce-video-file-size',
    title: 'How to Reduce Video File Size',
    description:
      'Shrink MP4 and MOV videos for email, Discord, or web embeds using CRF compression and resolution scaling.',
    category: 'video-tools',
    readTime: '4 min read',
    updatedAt: '2026-12-01',
    intro:
      'Smartphone and screen recordings frequently run hundreds of megabytes per minute. Downscaling 4K/1080p to 720p with CRF 28 shrinks files drastically.',
    sections: [
      {
        id: 'crf',
        heading: 'Understanding CRF & Resolution Scaling',
        paragraphs: [
          'CRF (Constant Rate Factor) controls visual quality vs file size. Values between 26 and 30 combined with 720p max height cut file sizes significantly.',
        ],
      },
    ],
    relatedToolSlugs: ['compress-video', 'video-resizer', 'video-trimmer', 'video-mute'],
    faq: [
      {
        question: 'Are there file size limits for browser video compression?',
        answer: 'Keep clips under 100–150 MB on desktop browsers so WebAssembly stays well within tab RAM limits.',
      },
    ],
  },
  {
    slug: 'how-to-convert-mp4-to-webm',
    title: 'How to Convert MP4 to WebM',
    description:
      'Transcode MP4 clips into open-source WebM video locally using FFmpeg.wasm.',
    category: 'video-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'WebM is widely used for lightweight web hero loops, documentation clips, and HTML5 video embeds.',
    sections: [
      {
        id: 'transcode',
        heading: 'Browser-Based Transcoding Tips',
        paragraphs: [
          'Trim your clip first if it is long, then use MP4 to WebM with Balanced or Fast quality for snappy local encoding.',
        ],
      },
    ],
    relatedToolSlugs: ['mp4-to-webm', 'webm-to-mp4', 'video-to-gif'],
    faq: [
      {
        question: 'Where does FFmpeg run?',
        answer: 'Directly inside your browser tab via WebAssembly.',
      },
    ],
  },
  {
    slug: 'how-to-extract-zip-files',
    title: 'How to Extract ZIP Files',
    description:
      'Inspect what is inside a `.zip` or `.tar.gz` archive and extract only the files you need safely.',
    category: 'archive-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Sometimes you want to inspect a ZIP archive or pull out one document without cluttering your Downloads folder.',
    sections: [
      {
        id: 'inspect',
        heading: 'Preview Before Extracting',
        paragraphs: [
          'Drop any `.zip` file into ZIP Extractor to list every entry with its size, preview text or image files, and download only what you want.',
        ],
      },
    ],
    relatedToolSlugs: ['zip-extractor', 'zip-creator', 'tar-extractor', 'gzip-decompressor'],
    faq: [
      {
        question: 'Can I also extract .tar.gz archives?',
        answer: 'Yes, use TAR Archive Viewer & Extractor.',
      },
    ],
  },
  {
    slug: 'how-to-convert-csv-to-json',
    title: 'How to Convert CSV to JSON',
    description:
      'Transform spreadsheet CSV exports into cleanly typed JSON arrays for APIs and apps.',
    category: 'spreadsheet-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Developers frequently receive client data in CSV or Excel and need clean, typed JSON arrays for seed scripts or frontend state.',
    sections: [
      {
        id: 'typing',
        heading: 'Enable Dynamic Number & Boolean Typing',
        paragraphs: [
          'Keep "Parse numbers & booleans natively" enabled in CSV to JSON so `"42"` becomes numeric `42` and `"true"` becomes boolean `true`.',
        ],
      },
    ],
    relatedToolSlugs: ['csv-to-json', 'json-to-csv', 'xlsx-to-json', 'json-formatter'],
    faq: [
      {
        question: 'Does it handle commas inside quoted CSV fields?',
        answer: 'Yes, PapaParse follows full RFC-4180 quoting rules.',
      },
    ],
  },
  {
    slug: 'how-to-optimize-images-for-websites',
    title: 'How to Optimize Images for Websites',
    description:
      'Improve Core Web Vitals and LCP scores with WebP conversion, smart resizing, and EXIF stripping.',
    category: 'image-tools',
    readTime: '4 min read',
    updatedAt: '2026-12-01',
    intro:
      'Unoptimized hero banners and product thumbnails hurt SEO rankings and mobile bounce rates.',
    sections: [
      {
        id: 'checklist',
        heading: 'Web Image Optimization Checklist',
        paragraphs: ['Run through this fast workflow before deploying assets:'],
        bullets: [
          'Resize images to 1x or 2x display dimensions using Bulk Image Resizer.',
          'Convert PNG/JPG assets to WebP with PNG to WebP or JPG to WebP.',
          'Generate clean favicons and PWA icons with Favicon Generator.',
        ],
      },
    ],
    relatedToolSlugs: ['png-to-webp', 'jpg-to-webp', 'compress-image', 'favicon-generator'],
    faq: [
      {
        question: 'What quality setting is ideal for WebP on the web?',
        answer: '80%–85% delivers the best balance between crisp visuals and fast page loads.',
      },
    ],
  },
  {
    slug: 'how-to-remove-image-metadata',
    title: 'How to Remove Image Metadata',
    description:
      'Protect your privacy by stripping GPS coordinates, phone model, and timestamps from photos before sharing.',
    category: 'image-tools',
    readTime: '3 min read',
    updatedAt: '2026-12-01',
    intro:
      'Photos taken on smartphones automatically embed EXIF headers that often include exact GPS latitude/longitude, timestamps, and device models.',
    sections: [
      {
        id: 'inspect-strip',
        heading: 'Inspect First, Then Strip Cleanly',
        paragraphs: [
          'Check what is stored inside a photo with Image Metadata & EXIF Viewer, then run Remove Image Metadata (EXIF) to re-encode clean pixel data without hidden headers.',
        ],
      },
    ],
    relatedToolSlugs: ['remove-image-metadata', 'image-metadata-viewer', 'remove-pdf-metadata'],
    faq: [
      {
        question: 'Does stripping EXIF change how the photo looks?',
        answer: 'No, at high quality (90%+) the photo looks visually identical while stripping all metadata tags.',
      },
    ],
  },
  {
    slug: 'how-to-protect-pdf-files',
    title: 'How to Protect PDF Files',
    description:
      'Password-protect sensitive PDFs locally in your browser and remove identifying metadata.',
    category: 'pdf-tools',
    readTime: '4 min read',
    updatedAt: '2026-12-01',
    intro:
      'Before sharing financial statements or private contracts, strip hidden author metadata and optionally lock the PDF with a password.',
    sections: [
      {
        id: 'privacy-steps',
        heading: 'Two Layers of PDF Privacy',
        paragraphs: [
          'First, run Remove PDF Metadata to clear author/software tags. Second, run Protect PDF with Password to apply standard RC4-128 password encryption directly in your browser.',
        ],
      },
    ],
    relatedToolSlugs: ['protect-pdf', 'unlock-pdf', 'remove-pdf-metadata', 'pdf-metadata-inspector'],
    faq: [
      {
        question: 'What if I need AES-256 enterprise PDF encryption?',
        answer:
          'Browser-based encryption uses broadly compatible RC4-128; for strict AES-256 compliance, use desktop qpdf or Acrobat.',
      },
    ],
  },
];

export function getGuideBySlug(slug: string): GuideDefinition | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
