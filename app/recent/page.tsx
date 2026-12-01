'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Trash2 } from 'lucide-react';
import { TOOL_BY_SLUG } from '@/data/tools';
import { clearRecentTools, getRecentTools, type RecentToolEntry } from '@/lib/storage/recent-tools';
import { ToolCard } from '@/components/tools/ToolCard';

export default function RecentToolsPage() {
  const [entries, setEntries] = useState<RecentToolEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void getRecentTools(24).then((list) => {
      setEntries(list);
      setLoaded(true);
    });
  }, []);

  const tools = entries
    .map((e) => TOOL_BY_SLUG[e.slug])
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Recently Used Tools
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Stored strictly locally in your browser’s IndexedDB — never synced to any server.
          </p>
        </div>

        {tools.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              await clearRecentTools();
              setEntries([]);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear Local History
          </button>
        )}
      </div>

      {!loaded ? (
        <p className="mt-10 text-sm text-slate-500">Loading local tool history...</p>
      ) : tools.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <Clock className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            No recently used tools yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Run any conversion or editor tool and it will appear here for quick access.
          </p>
          <Link
            href="/tools"
            className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Browse All Tools
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
}
