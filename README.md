# FileNexa — Privacy-First Browser File Tools Platform

FileNexa is a free, production-ready all-in-one file utility platform built with **Next.js App Router**, **TypeScript (strict mode)**, **Tailwind CSS**, **Web Workers**, **Web Audio API**, **Canvas API**, **IndexedDB**, and **WebAssembly**.

Every published tool executes **100% locally in the user's browser** with zero paid API dependencies and zero file uploads to external servers.

## Key Features

- **169 Functional Browser-Based Tools** across **10 Categories**:
  - **PDF Tools (`pdf-tools`)**: Interactive multi-panel PDF Editor (thumbnails, add/delete/duplicate/reorder/rotate pages, text, images, freehand drawing, highlights, underline, strike-through, shapes, signature pad/type/upload placement, watermarks, undo/redo, `pdf-lib` export), Merge, Split, Compress (lossless structural + DPI downsampling), Rotate, Crop, Resize, Delete/Extract/Duplicate/Insert Blank Pages, Watermark, Page Numbers, Header & Footer, PDF to JPG/PNG/WebP/TXT/HTML/CSV/DOCX/XLSX/PPTX, Image/TXT/CSV/HTML to PDF, Metadata Inspector, Remove Metadata, Page Counter, Size Analyzer, Compare PDFs, Unlock PDF (with authorized password), and Protect PDF (RC4-128).
  - **Image Tools (`image-tools`)**: Interactive Image Studio (live resize with aspect lock, crop presets, rotate, flip, rounded corners, blur/grayscale/brightness/contrast/saturation filters), Bulk Image Compressor (Web Workers), JPG/PNG/WebP/HEIC/SVG/BMP/GIF/AVIF conversions, Bulk Resizer, Circle Cropper, Rounded Maker, Watermark, Border Generator, Blur/Pixelate/Grayscale, EXIF Metadata Viewer, Strip EXIF Metadata, Color Palette Picker, Image ↔ Base64, Favicon Kit (`favicon.ico` + PWA PNGs + `site.webmanifest`), Multi-size `.ico` Converter, Passport Photo Maker (US 2×2 & EU/UK 35×45mm + 4×6 print sheet), Social Media Resizer, and Sprite Sheet Creator.
  - **Document Tools (`document-tools`)**: DOCX to PDF/TXT/HTML/Viewer, TXT/Markdown/HTML to DOCX/PDF/HTML, RTF ↔ TXT, Document Word Counter, Merge/Split Text Documents, and Compare Documents.
  - **Spreadsheet Tools (`spreadsheet-tools`)**: Interactive CSV & Spreadsheet Grid Editor, XLSX/CSV/JSON/HTML conversions, Deduplicate Rows, Column Extractor, Delimiter Converter, and Spreadsheet Data Cleaner.
  - **Presentation Tools (`presentation-tools`)**: PPTX Text & Speaker Notes Extractor, PPTX Metadata Inspector, Embedded Image Extractor (`ppt/media/*`), Slide Counter, PPTX to PDF Handout, and PDF to PPTX.
  - **Audio Tools (`audio-tools`)**: MP3 ↔ WAV, WAV/MP3 to OGG, Audio Compressor, Sample-Accurate Trimmer, Merger, Volume/Peak Normalizer, Speed Changer, Reverser, Waveform PNG & Metadata Viewer, and Live Microphone Audio Recorder (WAV/WebM).
  - **Video Tools (`video-tools`)**: MP4 ↔ WebM, MOV to MP4, Video Compressor, Resizer, Trimmer, Rotator, Speed Changer, Mute Video (`-c:v copy -an`), Extract Audio, Video to GIF (`palettegen`/`paletteuse`), Instant Canvas Thumbnail & Frame Extractor, and Video Metadata Checker.
  - **Archive & File Tools (`archive-tools`)**: ZIP Creator, ZIP Extractor & Viewer, Level-9 ZIP Compressor, TAR / TAR.GZ / TGZ Viewer & Extractor, GZIP Compress/Decompress, Binary File Splitter & Merger, and Bulk File Renamer (ZIP export).
  - **Text & Developer Tools (`text-tools`, `developer-tools`)**: JSON/HTML/CSS/JS/Markdown/YAML/XML/SQL Formatters, Base64 & URL Encode/Decode, Line & Word Diff Checker, SHA-256 / SHA-512 / SHA-1 / CRC32 File Hash Generator, Magic-Byte File Type Detector, Duplicate Line Remover, Line Ending Converter (CRLF/LF), Text Encoding Converter (Windows-1252/ISO-8859-1/UTF-16 → UTF-8), and Unicode Code Point Inspector.
- **SEO & Static Generation**:
  - Dedicated SEO pages for all 169 tools, 10 categories, and 20 educational guides.
  - Dynamic `sitemap.xml` and `robots.txt`.
  - Canonical URLs, Open Graph, Twitter cards, and `BreadcrumbList`, `WebApplication`, and `FAQPage` JSON-LD structured data.
- **AdSense-Ready Layout**:
  - Reserved-height `AdSlot` placements below introductions and between educational sections (never adjacent to upload or download controls) to prevent layout shift.
  - Legal & trust pages: `/about`, `/contact`, `/privacy-policy`, `/terms`, and `/disclaimer`.

## Supported Formats Summary

- **PDF & Documents**: `.pdf`, `.docx`, `.md`, `.html`, `.htm`, `.rtf`, `.txt`, `.log`
- **Images**: `.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`, `.heif`, `.svg`, `.bmp`, `.gif`, `.avif` (browser-dependent), `.ico`
- **Spreadsheets & Slides**: `.xlsx`, `.xls`, `.ods`, `.csv`, `.tsv`, `.json`, `.pptx`
- **Audio & Video**: `.mp3`, `.wav`, `.ogg`, `.m4a`, `.webm`, `.mp4`, `.mov`
- **Archives & Code**: `.zip`, `.tar`, `.tar.gz`, `.tgz`, `.gz`, `.yaml`, `.yml`, `.xml`, `.sql`, `.css`, `.js`, `.ts`

## Known Technical Limitations

- **Browser-Only Conversions (PDF to Word / Excel / PPTX, DOCX/PPTX to PDF)**: Browser execution cannot invoke LibreOffice or Microsoft Office. `pdf-to-word` and `pdf-to-excel` extract selectable text/table alignment cleanly; `pdf-to-pptx` embeds high-res slide images with text in speaker notes; `pptx-to-pdf` exports clean text-and-notes handouts.
- **No OCR**: Scanned image-only PDFs have no embedded text layer; OCR is not claimed or simulated.
- **PDF Password Protection**: `protect-pdf` uses standard PDF RC4-128 encryption; `unlock-pdf` only decrypts when the user supplies the valid authorized password.
- **FFmpeg.wasm Media Limits**: Single-threaded FFmpeg.wasm runs cleanly without COOP/COEP headers, but large (>150 MB) or 4K videos may hit browser tab memory limits.
- **AVIF & Media Codecs**: AVIF decoding and MediaRecorder support depend on the user's browser version.

## Local Development & Vercel Deployment

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
npm run start
```

All static assets (`public/pdf.worker.min.mjs`, `public/ffmpeg/*`) are bundled cleanly in `public/` for zero-CDN-dependency Vercel deployment.
