import type { Metadata } from 'next';
import { absoluteUrl } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Terms and Conditions | FileNexa',
  description: 'Terms and conditions for using FileNexa free browser-based file utilities.',
  alternates: { canonical: absoluteUrl('/terms') },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Terms and Conditions
      </h1>
      <p className="mt-2 text-xs text-slate-500">Last updated: December 1, 2026</p>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">1. Authorized Use</h2>
          <p className="mt-2">
            You agree to process only files that you own or have explicit legal authorization to modify, convert, or decrypt. FileNexa does not provide password-cracking or DRM bypass capabilities.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">2. As-Is Software Warranty Disclaimer</h2>
          <p className="mt-2">
            FileNexa tools are provided &ldquo;as is&rdquo; without warranties of any kind. Always keep backups of important original files before overwriting or deleting originals.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">3. Browser Resource Limits</h2>
          <p className="mt-2">
            Because all operations run locally on your hardware, large video, audio, or scanned PDF files may be constrained by your device memory and browser capabilities.
          </p>
        </section>
      </div>
    </div>
  );
}
