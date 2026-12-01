'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  File as FileIcon,
  FolderArchive,
  Loader2,
  Play,
  RotateCcw,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ProcessedFileOutput, ProcessingReport, ToolDefinition } from '@/types/tool';
import { validateFiles } from '@/lib/validation/file-validation';
import { bundleOutputsAsZip, runFileEngine } from '@/lib/file-engine/run-engine';
import { calcSavingsPercent, downloadBlob, formatBytes } from '@/lib/utils/format';
import { recordRecentTool } from '@/lib/storage/recent-tools';

function buildInitialOptions(tool: ToolDefinition): Record<string, string | number | boolean> {
  const opts: Record<string, string | number | boolean> = { ...(tool.defaultOptions ?? {}) };
  for (const field of tool.options ?? []) {
    if (opts[field.key] === undefined) {
      opts[field.key] = field.defaultValue;
    }
  }
  return opts;
}

export function UniversalToolWorkspace({ tool }: { tool: ToolDefinition }) {
  const [files, setFiles] = useState<File[]>([]);
  const [rejectionMessages, setRejectionMessages] = useState<string[]>([]);
  const [options, setOptions] = useState<Record<string, string | number | boolean>>(() =>
    buildInitialOptions(tool)
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<ProcessingReport | null>(null);
  const [zipLoading, setZipLoading] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeUrlsRef = useRef<string[]>([]);

  // Track preview object URLs and revoke on reset/unmount
  useEffect(() => {
    if (!report) return;
    const urls = report.outputs.map((o) => o.previewUrl).filter((u): u is string => Boolean(u));
    activeUrlsRef.current.push(...urls);
  }, [report]);

  useEffect(() => {
    return () => {
      activeUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      activeUrlsRef.current = [];
    };
  }, []);

  const clearOutputs = useCallback(() => {
    activeUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    activeUrlsRef.current = [];
    setReport(null);
    setErrorMsg(null);
    setProgress(0);
    setProgressMsg('');
  }, []);

  const addFiles = useCallback(
    (incoming: FileList | File[]) => {
      const arr = Array.from(incoming);
      if (!arr.length) return;
      const { valid, rejected } = validateFiles(arr, {
        accept: tool.accept,
        maxFileSizeMB: tool.maxFileSizeMB,
        multiple: tool.multiple,
      });

      setRejectionMessages(rejected.map((r) => `${r.file.name}: ${r.reason}`));
      if (valid.length > 0) {
        clearOutputs();
        setFiles((prev) => (tool.multiple ? [...prev, ...valid] : [valid[0]]));
      }
    },
    [clearOutputs, tool.accept, tool.maxFileSizeMB, tool.multiple]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const moveFile = (index: number, delta: -1 | 1) => {
    setFiles((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    clearOutputs();
  };

  const handleReset = () => {
    abortRef.current?.abort();
    setFiles([]);
    setRejectionMessages([]);
    clearOutputs();
  };

  const handleProcess = async () => {
    if (!files.length || isProcessing) return;
    clearOutputs();
    setIsProcessing(true);
    setProgress(5);
    setProgressMsg('Preparing local processor...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await runFileEngine(
        tool.engineId,
        files,
        options,
        (pct, msg) => {
          setProgress(pct);
          if (msg) setProgressMsg(msg);
        },
        controller.signal
      );
      setReport(result);
      void recordRecentTool(tool.slug);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unexpected processing error occurred.';
      setErrorMsg(message);
    } finally {
      setIsProcessing(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setIsProcessing(false);
    setProgressMsg('Cancelled.');
  };

  const handleDownloadAllZip = async () => {
    if (!report || report.outputs.length < 2) return;
    setZipLoading(true);
    try {
      const zipBlob = await bundleOutputsAsZip(report.outputs);
      downloadBlob(zipBlob, `${tool.slug}-results.zip`);
    } finally {
      setZipLoading(false);
    }
  };

  const totalInputBytes = useMemo(() => files.reduce((s, f) => s + f.size, 0), [files]);

  return (
    <div className="space-y-6">
      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
            : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-blue-600'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={tool.accept}
          multiple={tool.multiple}
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = '';
          }}
          className="sr-only"
          aria-label={`Upload files for ${tool.name}`}
        />

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-blue-400 dark:ring-slate-700">
          <Upload className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
          {files.length === 0
            ? `Drop ${tool.inputFormats.join(', ')} ${tool.multiple ? 'files' : 'file'} here`
            : tool.multiple
            ? 'Add more files or configure options below'
            : 'Replace file or click Process below'}
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Processed locally in your browser • Max {tool.maxFileSizeMB} MB per file •{' '}
          {tool.multiple ? 'Batch upload supported' : 'Single file mode'}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Select {tool.multiple ? 'Files' : 'File'}
          </button>

          {files.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Validation rejections */}
      {rejectionMessages.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <p className="font-semibold">Some files were skipped:</p>
          <ul className="mt-1 list-disc pl-5 text-xs space-y-0.5">
            {rejectionMessages.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* File Queue + Settings */}
      {files.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* File Queue */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                File Queue ({files.length})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Total: {formatBytes(totalInputBytes)}
              </span>
            </div>

            <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
              {files.map((file, idx) => (
                <li
                  key={`${file.name}-${file.size}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-blue-400 dark:ring-slate-700">
                      <FileIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatBytes(file.size)} {file.type ? `• ${file.type}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {tool.multiple && files.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveFile(idx, -1)}
                          disabled={idx === 0}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-700"
                          aria-label={`Move ${file.name} up`}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFile(idx, 1)}
                          disabled={idx === files.length - 1}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-700"
                          aria-label={`Move ${file.name} down`}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      aria-label={`Remove ${file.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Configuration Panel */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <Settings2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Processing Options
                </h3>
              </div>

              {!tool.options || tool.options.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                  This tool uses automatic optimal defaults. Click below to run locally.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {tool.options.map((field) => {
                    const val = options[field.key] ?? field.defaultValue;
                    return (
                      <div key={field.key} className="space-y-1.5">
                        {field.type === 'checkbox' ? (
                          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) =>
                                setOptions((prev) => ({ ...prev, [field.key]: e.target.checked }))
                              }
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>{field.label}</span>
                          </label>
                        ) : (
                          <>
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor={`opt-${field.key}`}
                                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                              >
                                {field.label}
                              </label>
                              {field.type === 'range' && (
                                <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                                  {String(val)}
                                  {field.unit ?? ''}
                                </span>
                              )}
                            </div>

                            {field.type === 'select' && (
                              <select
                                id={`opt-${field.key}`}
                                value={String(val)}
                                onChange={(e) =>
                                  setOptions((prev) => ({ ...prev, [field.key]: e.target.value }))
                                }
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                              >
                                {field.options?.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            )}

                            {field.type === 'range' && (
                              <input
                                id={`opt-${field.key}`}
                                type="range"
                                min={field.min}
                                max={field.max}
                                step={field.step ?? 1}
                                value={Number(val)}
                                onChange={(e) =>
                                  setOptions((prev) => ({
                                    ...prev,
                                    [field.key]: Number(e.target.value),
                                  }))
                                }
                                className="w-full accent-blue-600"
                              />
                            )}

                            {field.type === 'number' && (
                              <input
                                id={`opt-${field.key}`}
                                type="number"
                                min={field.min}
                                max={field.max}
                                step={field.step ?? 1}
                                value={Number(val)}
                                onChange={(e) =>
                                  setOptions((prev) => ({
                                    ...prev,
                                    [field.key]: Number(e.target.value),
                                  }))
                                }
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                              />
                            )}

                            {(field.type === 'text' || field.type === 'password') && (
                              <input
                                id={`opt-${field.key}`}
                                type={field.type}
                                value={String(val)}
                                placeholder={field.placeholder}
                                onChange={(e) =>
                                  setOptions((prev) => ({ ...prev, [field.key]: e.target.value }))
                                }
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                              />
                            )}

                            {field.type === 'color' && (
                              <div className="flex items-center gap-2">
                                <input
                                  id={`opt-${field.key}`}
                                  type="color"
                                  value={String(val)}
                                  onChange={(e) =>
                                    setOptions((prev) => ({ ...prev, [field.key]: e.target.value }))
                                  }
                                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-transparent p-0.5"
                                />
                                <span className="font-mono text-xs text-slate-500">{String(val)}</span>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center gap-2">
              <button
                type="button"
                onClick={handleProcess}
                disabled={isProcessing || files.length === 0}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Process {files.length > 1 ? `${files.length} Files` : 'File'}
                  </>
                )}
              </button>

              {isProcessing && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Progress */}
      {isProcessing && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-900 dark:text-blue-200">
            <span>{progressMsg || 'Processing locally...'}</span>
            <span>{progress}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-200/70 dark:bg-blue-900">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Error */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">Processing failed</p>
            <p className="mt-0.5 text-rose-800 dark:text-rose-300">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Results / Download Panel */}
      {report && report.outputs.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm dark:border-emerald-900/60 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Ready to Download ({report.outputs.length}{' '}
                  {report.outputs.length === 1 ? 'file' : 'files'})
                </h3>
                {report.summary && (
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                    {report.summary}
                  </p>
                )}
              </div>
            </div>

            {report.outputs.length > 1 && (
              <button
                type="button"
                onClick={handleDownloadAllZip}
                disabled={zipLoading}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                <FolderArchive className="h-4 w-4" aria-hidden="true" />
                {zipLoading ? 'Packing ZIP...' : 'Download All as ZIP'}
              </button>
            )}
          </div>

          {report.warnings && report.warnings.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
              {report.warnings.map((w, idx) => (
                <p key={idx}>• {w}</p>
              ))}
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {report.outputs.map((out: ProcessedFileOutput) => {
              const savings =
                out.originalSize && out.originalSize > 0
                  ? calcSavingsPercent(out.originalSize, out.size)
                  : null;

              return (
                <div
                  key={out.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div>
                    {out.previewUrl && out.mimeType.startsWith('image/') && (
                      <div className="mb-3 flex h-40 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={out.previewUrl}
                          alt={out.fileName}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    )}

                    {out.previewUrl && out.mimeType.startsWith('audio/') && (
                      <audio controls src={out.previewUrl} className="mb-3 w-full" />
                    )}

                    {out.previewUrl && out.mimeType.startsWith('video/') && (
                      <video controls src={out.previewUrl} className="mb-3 max-h-48 w-full rounded-lg" />
                    )}

                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {out.fileName}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{formatBytes(out.size)}</span>
                      {out.originalSize && (
                        <span>(was {formatBytes(out.originalSize)})</span>
                      )}
                      {savings !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            savings > 0
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {savings > 0 ? `${savings}% smaller` : `${Math.abs(savings)}% larger`}
                        </span>
                      )}
                    </div>

                    {out.textPreview && (
                      <pre className="mt-3 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                        {out.textPreview}
                      </pre>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => downloadBlob(out.blob, out.fileName)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
