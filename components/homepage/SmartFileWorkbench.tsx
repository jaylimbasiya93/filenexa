'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileCheck, Search, ShieldCheck, Upload, X } from 'lucide-react';
import { ALL_TOOLS, searchTools } from '@/data/tools';
import { formatBytes, getExtension } from '@/lib/utils/format';
import { ToolIcon } from '@/components/common/ToolIcon';

export function SmartFileWorkbench() {
  const [query, setQuery] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const matchingTools = useMemo(() => {
    if (selectedFile) {
      const ext = getExtension(selectedFile.name);
      const mime = selectedFile.type.toLowerCase();
      const matched = ALL_TOOLS.filter((t) => {
        const extMatch = ext && t.accept.toLowerCase().includes(`.${ext}`);
        const mimePrefix = mime.split('/')[0];
        const wildcardMatch =
          t.accept === '*' || (mimePrefix && t.accept.toLowerCase().includes(`${mimePrefix}/*`));
        return extMatch || wildcardMatch;
      });
      return matched.slice(0, 8);
    }
    if (!query.trim()) return [];
    return searchTools(query).slice(0, 8);
  }, [query, selectedFile]);

  const handleFilePick = (file: File) => {
    setSelectedFile(file);
    setQuery('');
  };

  return (
    <div id="workbench" className="mx-auto mt-10 max-w-4xl">
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/50 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        {/* Search Input */}
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 h-5 w-5 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (selectedFile) setSelectedFile(null);
            }}
            placeholder={`Search ${ALL_TOOLS.length} tools (e.g. compress pdf, edit pdf, webp to png, csv to json)...`}
            aria-label="Search all file tools"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:bg-slate-900"
          />
        </div>

        {/* File Drop Area (Inspection only — never auto-processes or uploads) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFilePick(f);
          }}
          className={`mt-4 flex flex-col items-center justify-between gap-4 rounded-2xl border-2 border-dashed px-5 py-5 sm:flex-row ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
              : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFilePick(f);
              e.target.value = '';
            }}
            aria-label="Inspect a file to find matching tools"
          />

          {selectedFile ? (
            <div className="flex w-full items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                  <FileCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatBytes(selectedFile.size)} • {selectedFile.type || `.${getExtension(selectedFile.name) || 'file'}`} — choose a tool below
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
                aria-label="Clear selected file"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-blue-400 dark:ring-slate-700">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Drop any file to find compatible tools
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No automatic processing or server upload — pick your exact tool first.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Choose File
              </button>
            </>
          )}
        </div>

        {/* Matched Tools List */}
        {matchingTools.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              {selectedFile
                ? `Recommended tools for .${getExtension(selectedFile.name) || 'file'}`
                : 'Matching tools'}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {matchingTools.map((t) => (
                <Link
                  key={t.slug}
                  href={`/tools/${t.slug}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-blue-700"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-blue-400 dark:ring-slate-700">
                      <ToolIcon name={t.iconName} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {t.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {t.inputFormats[0]} → {t.outputFormats[0]}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="ml-2 h-4 w-4 shrink-0 text-blue-600" />
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>Your files are processed locally in your browser. We do not upload your files to our servers.</span>
        </div>
      </div>
    </div>
  );
}
