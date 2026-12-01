import type { Metadata } from 'next';
import Link from 'next/link';
import { ALL_TOOLS } from '@/data/tools';
import { TOOL_CATEGORIES } from '@/data/categories';
import { absoluteUrl } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'About FileNexa — Browser-First File Utility Platform',
  description:
    'Learn how FileNexa processes PDFs, images, spreadsheets, audio, video, and archives locally inside your browser without uploading files.',
  alternates: { canonical: absoluteUrl('/about') },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        About FileNexa
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
        FileNexa is a free, privacy-first file utility platform featuring {ALL_TOOLS.length} specialized tools across {TOOL_CATEGORIES.length} categories. Instead of uploading private PDFs, personal photos, spreadsheets, or source code to remote conversion servers, FileNexa runs processing directly inside your web browser.
      </p>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Core Engineering Principles</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <li><strong>Local Execution First:</strong> Uses PDF.js, pdf-lib, Canvas API, Web Workers, Web Audio API, SheetJS, JSZip, fflate, Prettier, and on-demand FFmpeg.wasm.</li>
            <li><strong>Transparent Capabilities:</strong> Every tool clearly distinguishes between full support, partial browser support, and codec-dependent browser behavior.</li>
            <li><strong>Zero Accounts &amp; Zero Paid APIs:</strong> Built for open access without mandatory registration or artificial daily file limits.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Explore Tools</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Ready to get started? Browse our <Link href="/tools" className="font-semibold text-blue-600 hover:underline">complete tool directory</Link> or open the <Link href="/tools/edit-pdf" className="font-semibold text-blue-600 hover:underline">PDF Editor</Link>.
          </p>
        </section>
      </div>
    </div>
  );
}
