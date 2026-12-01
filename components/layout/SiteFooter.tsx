import Link from 'next/link';
import { TOOL_CATEGORIES } from '@/data/categories';
import { ALL_TOOLS } from '@/data/tools';
import { BrandLogo } from '@/components/common/BrandLogo';

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BrandLogo className="h-8 w-8 shrink-0" />
              <span className="text-base font-bold text-slate-900 dark:text-white">FileNexa</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Free, privacy-focused file utilities that process documents, images, spreadsheets,
              audio, video, and archives directly in your browser.
            </p>
            <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Your files stay on your device — zero server uploads for file processing.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-900 uppercase dark:text-slate-100">
              Popular Tools
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/tools/edit-pdf" className="hover:text-blue-600">PDF Editor</Link></li>
              <li><Link href="/tools/compress-pdf" className="hover:text-blue-600">Compress PDF</Link></li>
              <li><Link href="/tools/merge-pdf" className="hover:text-blue-600">Merge PDF</Link></li>
              <li><Link href="/tools/compress-image" className="hover:text-blue-600">Bulk Image Compressor</Link></li>
              <li><Link href="/tools/webp-to-png" className="hover:text-blue-600">WebP to PNG</Link></li>
              <li><Link href="/tools/csv-to-json" className="hover:text-blue-600">CSV to JSON</Link></li>
              <li><Link href="/tools/zip-extractor" className="hover:text-blue-600">ZIP Extractor</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-900 uppercase dark:text-slate-100">
              Categories ({TOOL_CATEGORIES.length})
            </h3>
            <ul className="mt-3 grid grid-cols-1 gap-2 text-sm text-slate-600 dark:text-slate-400">
              {TOOL_CATEGORIES.slice(0, 7).map((cat) => (
                <li key={cat.id}>
                  <Link href={`/categories/${cat.id}`} className="hover:text-blue-600">
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/categories" className="font-medium text-blue-600 hover:underline">
                  View all {TOOL_CATEGORIES.length} categories →
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-900 uppercase dark:text-slate-100">
              Platform & Legal
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/tools" className="hover:text-blue-600">All Tools ({ALL_TOOLS.length})</Link></li>
              <li><Link href="/guides" className="hover:text-blue-600">Educational Guides</Link></li>
              <li><Link href="/about" className="hover:text-blue-600">About FileNexa</Link></li>
              <li><Link href="/contact" className="hover:text-blue-600">Contact</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-blue-600">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-blue-600">Terms & Conditions</Link></li>
              <li><Link href="/disclaimer" className="hover:text-blue-600">Disclaimer</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:border-slate-800 dark:text-slate-400">
          <p>© 2026 FileNexa (filenexa.site). All {ALL_TOOLS.length} tools run client-side in your browser.</p>
          <p>Built with Next.js App Router, Web Workers, Web Audio, Canvas & WebAssembly.</p>
        </div>
      </div>
    </footer>
  );
}
