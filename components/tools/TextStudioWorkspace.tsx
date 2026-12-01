'use client';

import { useState } from 'react';
import { Check, Copy, Download, Play, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { runDevAndTextTransform } from '@/lib/text/dev-processors';
import { downloadBlob } from '@/lib/utils/format';
import { recordRecentTool } from '@/lib/storage/recent-tools';

function buildInitialOptions(tool: ToolDefinition): Record<string, string | number | boolean> {
  const opts: Record<string, string | number | boolean> = { ...(tool.defaultOptions ?? {}) };
  for (const field of tool.options ?? []) {
    if (opts[field.key] === undefined) opts[field.key] = field.defaultValue;
  }
  return opts;
}

export function TextStudioWorkspace({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [ext, setExt] = useState('txt');
  const [mime, setMime] = useState('text/plain');
  const [summary, setSummary] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [options, setOptions] = useState<Record<string, string | number | boolean>>(() =>
    buildInitialOptions(tool)
  );

  const handleRun = async () => {
    setErrorMsg(null);
    setSummary(null);
    try {
      const res = await runDevAndTextTransform(tool.engineId, input, options);
      setOutput(res.output);
      setExt(res.extension);
      setMime(res.mimeType);
      setSummary(res.summary || null);
      void recordRecentTool(tool.slug);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process input.');
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Upload className="h-3.5 w-3.5" /> Load Local File
            <input
              type="file"
              accept={tool.accept}
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setInput(await f.text());
              }}
            />
          </label>

          {tool.options?.map((field) => {
            const val = options[field.key] ?? field.defaultValue;
            if (field.type === 'checkbox') {
              return (
                <label key={field.key} className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={(e) => setOptions((p) => ({ ...p, [field.key]: e.target.checked }))}
                    className="h-4 w-4 rounded text-blue-600"
                  />
                  {field.label}
                </label>
              );
            }
            if (field.type === 'select') {
              return (
                <select
                  key={field.key}
                  value={String(val)}
                  onChange={(e) => setOptions((p) => ({ ...p, [field.key]: e.target.value }))}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
                >
                  {field.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              );
            }
            return null;
          })}
        </div>

        <button
          type="button"
          onClick={handleRun}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Play className="h-3.5 w-3.5" /> Run {tool.shortName}
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      )}
      {summary && (
        <div className="rounded-xl bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          {summary}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Input
          </label>
          <textarea
            rows={14}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Paste ${tool.inputFormats.join(' / ')} input here or load a local file...`}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 p-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Output
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!output}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadBlob(new Blob([output], { type: mime }), `${tool.slug}.${ext}`)}
                disabled={!output}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700"
              >
                <Download className="h-3 w-3" /> Download .{ext}
              </button>
            </div>
          </div>
          <textarea
            rows={14}
            readOnly
            value={output}
            placeholder="Processed output appears here..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>
    </div>
  );
}
