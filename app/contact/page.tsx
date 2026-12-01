import type { Metadata } from 'next';
import { Mail, MessageSquare } from 'lucide-react';
import { absoluteUrl, SITE_CONFIG } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Contact FileNexa — Support & Feedback',
  description: 'Get in touch with the FileNexa team for bug reports, browser compatibility questions, or feature requests.',
  alternates: { canonical: absoluteUrl('/contact') },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Contact Us
      </h1>
      <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
        Have feedback on a specific tool, spotted a format edge case, or want to suggest a new browser-based utility? Reach out using the channels below.
      </p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <Mail className="h-6 w-6 text-blue-600" />
          <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Email Support</h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Please include your browser name, OS, and file format (do not attach private files).
          </p>
          <a
            href={`mailto:${SITE_CONFIG.email}`}
            className="mt-3 inline-block text-sm font-semibold text-blue-600 hover:underline"
          >
            {SITE_CONFIG.email}
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <MessageSquare className="h-6 w-6 text-violet-600" />
          <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Privacy Reminder</h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Because FileNexa never uploads your files, our team cannot access or recover files you processed on your device.
          </p>
        </div>
      </div>
    </div>
  );
}
