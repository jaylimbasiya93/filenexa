import type { Metadata } from 'next';
import { absoluteUrl, SITE_CONFIG } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Privacy Policy | FileNexa',
  description: 'FileNexa privacy policy explaining local browser-only file processing, zero server file uploads, and local IndexedDB storage.',
  alternates: { canonical: absoluteUrl('/privacy-policy') },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs text-slate-500">Last updated: December 1, 2026</p>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">1. Local File Processing</h2>
          <p className="mt-2">
            {SITE_CONFIG.privacyStatement} All conversions, compressions, PDF edits, inspections, and archive operations execute inside your web browser using local JavaScript, Web Workers, and WebAssembly.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">2. No File Contents in Analytics or Logs</h2>
          <p className="mt-2">
            FileNexa does not read, transmit, or log user file names, file bytes, passwords, or extracted text to external servers or analytics endpoints.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">3. Local Browser Storage</h2>
          <p className="mt-2">
            We use browser IndexedDB (with localStorage fallback) exclusively on your device to remember your optional Light/Dark theme preference and your Recently Used Tools list. You can clear this history at any time from the Recent Tools page.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">4. Advertising &amp; Cookies</h2>
          <p className="mt-2">
            If Google AdSense or similar advertising partners are enabled on this site, third-party ad networks may use cookies or local identifiers subject to your consent and their respective privacy policies. FileNexa never shares user-selected files with ad networks.
          </p>
        </section>
      </div>
    </div>
  );
}
