'use client';

import { useMemo, useRef, useState } from 'react';
import { Download, Filter, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { downloadBlob, stripExtension } from '@/lib/utils/format';
import { recordRecentTool } from '@/lib/storage/recent-tools';

export function CsvEditorWorkspace({ tool }: { tool: ToolDefinition }) {
  const [fileName, setFileName] = useState('spreadsheet.csv');
  const [rows, setRows] = useState<string[][]>([
    ['Name', 'Email', 'Department', 'Status'],
    ['Ada Lovelace', 'ada@example.com', 'Engineering', 'Active'],
    ['Grace Hopper', 'grace@example.com', 'Systems', 'Active'],
    ['Alan Turing', 'alan@example.com', 'Research', 'Active'],
  ]);
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleLoadFile = async (file: File) => {
    setFileName(file.name);
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      setRows(aoa.map((r) => r.map((c) => String(c ?? ''))));
    } else {
      const Papa = (await import('papaparse')).default;
      const parsed = Papa.parse<string[]>(await file.text(), { skipEmptyLines: false });
      if (parsed.data.length) setRows(parsed.data);
    }
    setStatusMsg(`Loaded ${file.name} locally.`);
    void recordRecentTool(tool.slug);
  };

  const colCount = useMemo(() => Math.max(1, ...rows.map((r) => r.length)), [rows]);

  const filteredRowIndices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .map((r, i) => ({ r, i }))
      .filter(({ r, i }) => i === 0 || !q || r.some((cell) => cell.toLowerCase().includes(q)))
      .map(({ i }) => i);
  }, [rows, search]);

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    setRows((prev) =>
      prev.map((row, r) => {
        if (r !== rIdx) return row;
        const copy = Array.from({ length: colCount }, (_, c) => row[c] ?? '');
        copy[cIdx] = val;
        return copy;
      })
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, Array(colCount).fill('')]);
  };

  const addColumn = () => {
    setRows((prev) =>
      prev.map((row, idx) => [...row, idx === 0 ? `Column ${colCount + 1}` : ''])
    );
  };

  const deleteRow = (rIdx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== rIdx));
  };

  const deduplicateRows = () => {
    if (rows.length <= 1) return;
    const seen = new Set<string>();
    const kept = [
      rows[0],
      ...rows.slice(1).filter((r) => {
        const key = JSON.stringify(r);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    ];
    const removed = rows.length - kept.length;
    setRows(kept);
    setStatusMsg(`Removed ${removed} duplicate row(s).`);
  };

  const exportCsv = async () => {
    const Papa = (await import('papaparse')).default;
    const csv = Papa.unparse(rows);
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${stripExtension(fileName)}.csv`);
    void recordRecentTool(tool.slug);
  };

  const exportXlsx = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const arr = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    downloadBlob(
      new Blob([arr], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      `${stripExtension(fileName)}.xlsx`
    );
    void recordRecentTool(tool.slug);
  };

  const exportJson = () => {
    const headers = rows[0] || [];
    const data = rows.slice(1).map((r) =>
      Object.fromEntries(headers.map((h, i) => [h || `col_${i + 1}`, r[i] ?? '']))
    );
    downloadBlob(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      `${stripExtension(fileName)}.json`
    );
    void recordRecentTool(tool.slug);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <input
        ref={inputRef}
        type="file"
        accept={tool.accept}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadFile(f);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Upload className="h-3.5 w-3.5" /> Open CSV / XLSX
          </button>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Row
          </button>
          <button
            type="button"
            onClick={addColumn}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Column
          </button>
          <button
            type="button"
            onClick={deduplicateRows}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Filter className="h-3.5 w-3.5" /> Deduplicate
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter rows..."
              className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={exportXlsx}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> XLSX
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> JSON
          </button>
        </div>
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</p>
      )}

      <div className="max-h-[480px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full border-collapse text-left text-xs">
          <tbody>
            {filteredRowIndices.map((rIdx) => {
              const row = rows[rIdx];
              const isHeader = rIdx === 0;
              return (
                <tr
                  key={rIdx}
                  className={
                    isHeader
                      ? 'sticky top-0 z-10 bg-slate-100 font-semibold dark:bg-slate-800'
                      : 'border-t border-slate-100 hover:bg-slate-50/70 dark:border-slate-800 dark:hover:bg-slate-800/40'
                  }
                >
                  <td className="w-10 border-r border-slate-200 px-2 py-1.5 text-center font-mono text-[11px] text-slate-400 dark:border-slate-700">
                    {isHeader ? '#' : rIdx}
                  </td>
                  {Array.from({ length: colCount }, (_, cIdx) => (
                    <td key={cIdx} className="min-w-[140px] border-r border-slate-200 p-0 dark:border-slate-700">
                      <input
                        type="text"
                        value={row[cIdx] ?? ''}
                        onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                        className={`w-full bg-transparent px-2.5 py-2 focus:bg-blue-50/60 focus:outline-none dark:focus:bg-blue-950/30 ${
                          isHeader ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-200'
                        }`}
                      />
                    </td>
                  ))}
                  <td className="w-10 px-2 text-center">
                    {!isHeader && (
                      <button
                        type="button"
                        onClick={() => deleteRow(rIdx)}
                        className="rounded p-1 text-slate-400 hover:text-rose-600"
                        title="Delete row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500">
        {rows.length} rows × {colCount} columns • Edit cells directly or load any local CSV/XLSX.
      </p>
    </div>
  );
}
