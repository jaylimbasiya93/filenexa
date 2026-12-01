import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { CATEGORY_MAP } from '@/data/categories';
import { ToolIcon } from '@/components/common/ToolIcon';
import { SupportBadge } from '@/components/common/SupportBadge';

export function ToolCard({
  tool,
  showCategory = true,
}: {
  tool: ToolDefinition;
  showCategory?: boolean;
}) {
  const category = CATEGORY_MAP[tool.category];

  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/60 dark:text-blue-400 dark:group-hover:bg-blue-600 dark:group-hover:text-white">
            <ToolIcon name={tool.iconName} className="h-5 w-5" />
          </div>
          {tool.supportLevel !== 'full' ? (
            <SupportBadge level={tool.supportLevel} compact />
          ) : showCategory ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {category.shortName}
            </span>
          ) : null}
        </div>

        <h3 className="mt-4 text-base font-semibold tracking-tight text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
          {tool.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {tool.tagline}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="truncate font-mono">
          {tool.inputFormats.slice(0, 2).join('/')} → {tool.outputFormats.slice(0, 2).join('/')}
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-blue-600 opacity-85 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-blue-400">
          Open
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
