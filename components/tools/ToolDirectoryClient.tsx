'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ToolCategoryId } from '@/types/tool';
import { TOOL_CATEGORIES } from '@/data/categories';
import { ALL_TOOLS, searchTools } from '@/data/tools';
import { ToolCard } from '@/components/tools/ToolCard';
import { ToolIcon } from '@/components/common/ToolIcon';
import { HilltopSidebarAd } from '@/components/common/HilltopSidebarAd';

export function ToolDirectoryClient() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategoryId | 'all'>('all');

  const filtered = useMemo(
    () => searchTools(query, selectedCategory),
    [query, selectedCategory]
  );

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Category Sidebar */}
      <aside className="space-y-6 lg:col-span-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="px-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Categories
          </h2>
          <ul className="mt-3 space-y-1">
            <li>
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>All Tools</span>
                <span className="text-xs opacity-80">{ALL_TOOLS.length}</span>
              </button>
            </li>
            {TOOL_CATEGORIES.map((cat) => {
              const count = ALL_TOOLS.filter((t) => t.category === cat.id).length;
              const active = selectedCategory === cat.id;
              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <ToolIcon name={cat.iconName} className="h-4 w-4 shrink-0" />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="text-xs opacity-80">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <HilltopSidebarAd
          zoneId="directory-sidebar-1"
          src="//juvenilechoice.com/bfX/Vrs.dAG/lG0iY/WmcY/desmE9ouXZ/U/l/krPjTCcL2-OPDgc/1INITfMbt-NZzdYy4/NPzZUq1eNXwn"
        />
        <HilltopSidebarAd
          zoneId="directory-sidebar-2"
          src="//juvenilechoice.com/b.XWVGsidnGYlu0MYbWFcE/me/mV9IuCZZUcl/kePTTUcX2bOBD/cO1ONQzAc_t-N/zhYR4GNzzVUp4hMbQb"
        />
      </aside>

      {/* Main Grid */}
      <div className="lg:col-span-9">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tools by name, extension (e.g. pdf, webp, csv, mp3)..."
              aria-label="Filter file tools"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Showing {filtered.length} of {ALL_TOOLS.length} tools
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
            No tools matched &ldquo;{query}&rdquo;. Clear search or pick another category.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
