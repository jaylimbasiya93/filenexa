import type { Metadata } from 'next';
import { absoluteUrl } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Technical Disclaimer & Limitations | FileNexa',
  description: 'Important technical notes and browser limitations for FileNexa client-side file utilities.',
  alternates: { canonical: absoluteUrl('/disclaimer') },
};

export default function DisclaimerPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Disclaimer &amp; Known Technical Limitations
      </h1>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Browser-Only Format Constraints</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li><strong>PDF to Word / Excel / PowerPoint:</strong> Extracts selectable text, table alignment, or page images into valid `.docx`, `.xlsx`, and `.pptx` files. Complex desktop publishing layouts and embedded vector SmartArt may simplify compared to desktop server suites.</li>
            <li><strong>OCR Not Included:</strong> Scanned image-only PDFs do not contain selectable text layers; FileNexa does not claim optical character recognition (OCR) without a dedicated OCR engine.</li>
            <li><strong>PDF Passwords:</strong> Protect PDF implements standard RC4-128 encryption; Unlock PDF requires your authorized password and does not bypass unknown passwords.</li>
            <li><strong>FFmpeg.wasm Video &amp; Audio:</strong> Video transcoding runs in single-threaded WebAssembly inside your browser tab, so large 4K or multi-hundred-MB files may exceed mobile or desktop tab RAM.</li>
            <li><strong>AVIF &amp; Codec Availability:</strong> AVIF decoding and MediaRecorder codecs depend on your installed browser version.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
