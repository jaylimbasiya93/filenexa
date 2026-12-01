'use client';

import { useMemo, useState } from 'react';
import { diffLines, diffWords } from 'diff';
import { Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { recordRecentTool } from '@/lib/storage/recent-tools';

async function readTextOrDocx(file: File): Promise<string> {
  if (file.name.toLowerCase().endsWith('.docx')) {
    const mammoth = await import('mammoth');
    const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return res.value;
  }
  return file.text();
}

export function DiffCheckerWorkspace({ tool }: { tool: ToolDefinition }) {
  const [left, setLeft] = useState(
    'name: FileNexa\nversion: 1.0\nprivacy: local-only\nformats: [pdf, png, webp]'
  );
  const [right, setRight] = useState(
    'name: FileNexa\nversion: 2.0\nprivacy: 100% browser-only\nformats: [pdf, png, webp, avif]\ncache: enabled'
  );
  const [mode, setMode] = useState<'lines' | 'words'>('lines');

  const diffParts = useMemo(() => {
    return mode === 'words' ? diffWords(left, right) : diffLines(left, right);
  }, [left, mode, right]);

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const p of diffParts) {
      if (p.added) added += mode === 'lines' ? p.value.split('\n').filter(Boolean).length : 1;
      if (p.removed) removed += mode === 'lines' ? p.value.split('\n').filter(Boolean).length : 1;
    }
    return { added, removed };
  }, [diffParts, mode]);

  const handleFileLoad = async (side: 'left' | 'right', file: File) => {
    const text = await readTextOrDocx(file);
    if (side === 'left') setLeft(text);
    else setRight(text);
    void recordRecentTool(tool.slug);
  };

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('lines')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              mode === 'lines'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Line Diff
          </button>
          <button
            type="button"
            onClick={() => setMode('words')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              mode === 'words'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Word Diff
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium">
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            +{stats.added} added
          </span>
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
            -{stats.removed} removed
          </span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Original</span>
            <label className="inline-flex cursor-pointer items-center gap-1 font-medium text-blue-600 hover:underline">
              <Upload className="h-3.5 w-3.5" /> Load file
              <input
                type="file"
                accept={tool.accept}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileLoad('left', f);
                }}
              />
            </label>
          </div>
          <textarea
            rows={9}
            value={left}
            onChange={(e) => setLeft(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 p-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Revised</span>
            <label className="inline-flex cursor-pointer items-center gap-1 font-medium text-blue-600 hover:underline">
              <Upload className="h-3.5 w-3.5" /> Load file
              <input
                type="file"
                accept={tool.accept}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileLoad('right', f);
                }}
              />
            </label>
          </div>
          <textarea
            rows={9}
            value={right}
            onChange={(e) => setRight(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 p-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Highlighted Difference
        </h3>
        <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-950">
          {diffParts.map((part, idx) => (
            <span
              key={idx}
              className={
                part.added
                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200'
                  : part.removed
                  ? 'bg-rose-100 text-rose-900 line-through dark:bg-rose-900/60 dark:text-rose-200'
                  : 'text-slate-700 dark:text-slate-300'
              }
            >
              {part.value}
            </span>
          ))}
        </pre>
      </div>
    </div>
  );
}
