import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, ArrowRight } from 'lucide-react';
import { GUIDES } from '@/data/guides';
import { CATEGORY_MAP } from '@/data/categories';
import { absoluteUrl } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'File Conversion, Compression & Privacy Guides | FileNexa',
  description:
    'Step-by-step guides on compressing PDFs, optimizing WebP/PNG images, removing EXIF metadata, extracting ZIPs, and converting CSV/JSON locally.',
  alternates: { canonical: absoluteUrl('/guides') },
};

export default function GuidesIndexPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          File Processing Guides ({GUIDES.length})
        </h1>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
          Practical tutorials to help you pick the right format, preserve quality, and protect file privacy.
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {GUIDES.map((guide) => {
          const cat = CATEGORY_MAP[guide.category];
          return (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5 font-medium text-blue-600 dark:text-blue-400">
                    <BookOpen className="h-3.5 w-3.5" />
                    {cat.shortName}
                  </span>
                  <span>{guide.readTime}</span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-blue-600 dark:text-white">
                  {guide.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {guide.description}
                </p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                Read guide <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
