import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { TOOL_CATEGORIES } from '@/data/categories';
import { getToolsByCategory } from '@/data/tools';
import { ToolIcon } from '@/components/common/ToolIcon';
import { absoluteUrl } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'File Tool Categories — PDF, Images, Docs, Video & Dev | FileNexa',
  description:
    'Explore all 10 specialized categories of free browser-based file tools on FileNexa.',
  alternates: { canonical: absoluteUrl('/categories') },
};

export default function CategoriesIndexPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          Tool Categories
        </h1>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
          Choose a file domain below to explore dedicated browser-based tools.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {TOOL_CATEGORIES.map((cat) => {
          const tools = getToolsByCategory(cat.id);
          return (
            <Link
              key={cat.id}
              href={`/categories/${cat.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                    <ToolIcon name={cat.iconName} className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {tools.length} tools
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-blue-600 dark:text-white">
                  {cat.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {cat.description}
                </p>
              </div>
              <div className="mt-5 flex items-center gap-1 text-sm font-semibold text-blue-600 dark:text-blue-400">
                Explore {cat.name} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
