'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  FilePlus,
  Highlighter,
  Image as ImageIcon,
  Loader2,
  Minus,
  MousePointer2,
  Pen,
  PenTool,
  Plus,
  Redo2,
  RotateCw,
  Square,
  Stamp,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
  Upload,
} from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { closePdfDocument, loadPdfDocument, renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-client';
import { createId, downloadBlob, stripExtension } from '@/lib/utils/format';
import { recordRecentTool } from '@/lib/storage/recent-tools';
import { SignatureModal } from './SignatureModal';

type EditorTool =
  | 'select'
  | 'text'
  | 'draw'
  | 'highlight'
  | 'underline'
  | 'strike'
  | 'rect'
  | 'circle'
  | 'line';

interface PdfPageEntry {
  id: string;
  sourceIndex: number | null; // null = blank inserted page
  rotation: number; // extra clockwise degrees (0, 90, 180, 270)
  widthPt: number;
  heightPt: number;
  thumbnailUrl?: string;
}

interface PdfAnnotation {
  id: string;
  pageId: string;
  kind: 'text' | 'image' | 'draw' | 'highlight' | 'underline' | 'strike' | 'rect' | 'circle' | 'line' | 'watermark';
  xPct: number; // 0..100
  yPct: number; // 0..100 (from top)
  wPct: number;
  hPct: number;
  text?: string;
  fontFamily?: 'Helvetica' | 'TimesRoman' | 'Courier';
  fontSize?: number;
  color: string;
  fillColor?: string;
  opacity: number; // 0.1..1
  strokeWidth: number;
  rotation?: number;
  imageDataUrl?: string;
  points?: Array<{ xPct: number; yPct: number }>;
}

interface EditorSnapshot {
  pages: PdfPageEntry[];
  annotations: PdfAnnotation[];
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if ([r, g, b].every((n) => !Number.isNaN(n))) return rgb(r, g, b);
  }
  return rgb(0.1, 0.1, 0.1);
}

export function PdfEditorWorkspace({ tool }: { tool: ToolDefinition }) {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pages, setPages] = useState<PdfPageEntry[]>([]);
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<EditorTool>('select');

  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<'custom' | 'width' | 'page'>('width');
  const [showSignModal, setShowSignModal] = useState(false);

  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<EditorSnapshot[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const pdfjsDocRef = useRef<Awaited<ReturnType<typeof loadPdfDocument>> | null>(null);

  const drawingAnnotationRef = useRef<PdfAnnotation | null>(null);
  const dragStateRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const activePage = pages[activePageIndex] ?? null;

  const commitHistory = useCallback(
    (nextPages: PdfPageEntry[], nextAnnotations: PdfAnnotation[]) => {
      setHistory((prev) => [...prev.slice(-24), { pages, annotations }]);
      setRedoStack([]);
      setPages(nextPages);
      setAnnotations(nextAnnotations);
    },
    [annotations, pages]
  );

  const undo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, { pages, annotations }]);
    setHistory((h) => h.slice(0, -1));
    setPages(prev.pages);
    setAnnotations(prev.annotations);
    setActivePageIndex((idx) => Math.min(idx, Math.max(0, prev.pages.length - 1)));
  };

  const redo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, { pages, annotations }]);
    setRedoStack((r) => r.slice(0, -1));
    setPages(next.pages);
    setAnnotations(next.annotations);
  };

  const handleLoadPdf = async (file: File) => {
    setErrorMsg(null);
    setLoadingPdf(true);
    try {
      const buf = await file.arrayBuffer();
      const doc = await loadPdfDocument(buf.slice(0));
      if (pdfjsDocRef.current) {
        await closePdfDocument(pdfjsDocRef.current);
      }
      pdfjsDocRef.current = doc;

      const entries: PdfPageEntry[] = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale: 1 });
        const thumbCanvas = await renderPdfPageToCanvas(doc, p, 0.28);
        entries.push({
          id: createId('page'),
          sourceIndex: p - 1,
          rotation: 0,
          widthPt: vp.width,
          heightPt: vp.height,
          thumbnailUrl: thumbCanvas.toDataURL('image/png'),
        });
        page.cleanup();
      }

      setPdfFile(file);
      setPdfBytes(buf);
      setPages(entries);
      setAnnotations([]);
      setHistory([]);
      setRedoStack([]);
      setActivePageIndex(0);
      setSelectedId(null);
      void recordRecentTool(tool.slug);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open PDF file.');
    } finally {
      setLoadingPdf(false);
    }
  };

  // Render active page on center canvas
  useEffect(() => {
    let cancelled = false;
    const renderActive = async () => {
      if (!activePage || !canvasRef.current) return;
      const canvas = canvasRef.current;

      const containerW = stageContainerRef.current?.clientWidth ? stageContainerRef.current.clientWidth - 48 : 760;
      const containerH = 680;
      const isRotated = activePage.rotation % 180 !== 0;
      const pageW = isRotated ? activePage.heightPt : activePage.widthPt;
      const pageH = isRotated ? activePage.widthPt : activePage.heightPt;

      let effectiveScale = zoom;
      if (fitMode === 'width') {
        effectiveScale = Math.max(0.4, Math.min(2.2, containerW / pageW));
      } else if (fitMode === 'page') {
        effectiveScale = Math.max(0.4, Math.min(2.2, Math.min(containerW / pageW, containerH / pageH)));
      }

      if (activePage.sourceIndex === null || !pdfjsDocRef.current) {
        canvas.width = Math.round(pageW * effectiveScale);
        canvas.height = Math.round(pageH * effectiveScale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        return;
      }

      const doc = pdfjsDocRef.current;
      const page = await doc.getPage(activePage.sourceIndex + 1);
      if (cancelled) return;
      const vp = page.getViewport({ scale: effectiveScale, rotation: (page.rotate + activePage.rotation) % 360 });
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
      page.cleanup();
    };

    void renderActive();
    return () => {
      cancelled = true;
    };
  }, [activePage, fitMode, zoom]);

  const pageAnnotations = useMemo(
    () => (activePage ? annotations.filter((a) => a.pageId === activePage.id) : []),
    [activePage, annotations]
  );

  const selectedAnnotation = useMemo(
    () => annotations.find((a) => a.id === selectedId) ?? null,
    [annotations, selectedId]
  );

  const updateSelected = (patch: Partial<PdfAnnotation>) => {
    if (!selectedId) return;
    setAnnotations((prev) => prev.map((a) => (a.id === selectedId ? { ...a, ...patch } : a)));
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commitHistory(
      pages,
      annotations.filter((a) => a.id !== selectedId)
    );
    setSelectedId(null);
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    if (activeTool === 'select') {
      if (e.target === e.currentTarget) setSelectedId(null);
      return;
    }

    if (activeTool === 'text') {
      const created: PdfAnnotation = {
        id: createId('ann'),
        pageId: activePage.id,
        kind: 'text',
        xPct,
        yPct,
        wPct: 28,
        hPct: 6,
        text: 'Double-click or edit text',
        fontFamily: 'Helvetica',
        fontSize: 16,
        color: '#0f172a',
        opacity: 1,
        strokeWidth: 1,
        rotation: 0,
      };
      commitHistory(pages, [...annotations, created]);
      setSelectedId(created.id);
      setActiveTool('select');
      return;
    }

    const base: PdfAnnotation = {
      id: createId('ann'),
      pageId: activePage.id,
      kind: activeTool,
      xPct,
      yPct,
      wPct: 0.5,
      hPct: 0.5,
      color:
        activeTool === 'highlight'
          ? '#facc15'
          : activeTool === 'underline'
          ? '#2563eb'
          : activeTool === 'strike'
          ? '#dc2626'
          : '#2563eb',
      fillColor: activeTool === 'highlight' ? '#facc15' : 'transparent',
      opacity: activeTool === 'highlight' ? 0.35 : 1,
      strokeWidth: activeTool === 'draw' ? 2.5 : 2,
      points: activeTool === 'draw' ? [{ xPct, yPct }] : undefined,
    };

    drawingAnnotationRef.current = base;
    setAnnotations((prev) => [...prev, base]);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    if (dragStateRef.current) {
      const { id, startX, startY, origXPct, origYPct } = dragStateRef.current;
      const dxPct = ((e.clientX - startX) / rect.width) * 100;
      const dyPct = ((e.clientY - startY) / rect.height) * 100;
      setAnnotations((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                xPct: Math.max(0, Math.min(95, origXPct + dxPct)),
                yPct: Math.max(0, Math.min(95, origYPct + dyPct)),
              }
            : a
        )
      );
      return;
    }

    const activeDraw = drawingAnnotationRef.current;
    if (!activeDraw) return;

    if (activeDraw.kind === 'draw') {
      const nextPts = [...(activeDraw.points ?? []), { xPct, yPct }];
      activeDraw.points = nextPts;
      setAnnotations((prev) =>
        prev.map((a) => (a.id === activeDraw.id ? { ...a, points: nextPts } : a))
      );
    } else {
      const minX = Math.min(activeDraw.xPct, xPct);
      const minY = Math.min(activeDraw.yPct, yPct);
      const wPct = Math.max(1.5, Math.abs(xPct - activeDraw.xPct));
      const hPct =
        activeDraw.kind === 'underline' || activeDraw.kind === 'strike'
          ? 2.2
          : Math.max(1.5, Math.abs(yPct - activeDraw.yPct));
      setAnnotations((prev) =>
        prev.map((a) =>
          a.id === activeDraw.id
            ? { ...a, xPct: minX, yPct: minY, wPct, hPct }
            : a
        )
      );
    }
  };

  const handleOverlayPointerUp = () => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      return;
    }
    if (drawingAnnotationRef.current) {
      const finishedId = drawingAnnotationRef.current.id;
      drawingAnnotationRef.current = null;
      setSelectedId(finishedId);
      setHistory((prev) => [...prev.slice(-24), { pages, annotations }]);
    }
  };

  const addImageAnnotation = (dataUrl: string, isSignature = false) => {
    if (!activePage) return;
    const ann: PdfAnnotation = {
      id: createId('ann'),
      pageId: activePage.id,
      kind: 'image',
      xPct: isSignature ? 58 : 20,
      yPct: isSignature ? 75 : 20,
      wPct: isSignature ? 28 : 30,
      hPct: isSignature ? 10 : 20,
      color: '#000000',
      opacity: 1,
      strokeWidth: 1,
      imageDataUrl: dataUrl,
    };
    commitHistory(pages, [...annotations, ann]);
    setSelectedId(ann.id);
    setActiveTool('select');
  };

  const addWatermarkToPage = () => {
    if (!activePage) return;
    const ann: PdfAnnotation = {
      id: createId('ann'),
      pageId: activePage.id,
      kind: 'watermark',
      xPct: 22,
      yPct: 45,
      wPct: 56,
      hPct: 12,
      text: 'CONFIDENTIAL',
      fontFamily: 'Helvetica',
      fontSize: 42,
      color: '#dc2626',
      opacity: 0.25,
      strokeWidth: 1,
      rotation: -25,
    };
    commitHistory(pages, [...annotations, ann]);
    setSelectedId(ann.id);
    setActiveTool('select');
  };

  // Page operations
  const movePage = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= pages.length) return;
    const copy = [...pages];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    commitHistory(copy, annotations);
    setActivePageIndex(target);
  };

  const rotatePage = (idx: number) => {
    const copy = pages.map((p, i) => (i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p));
    commitHistory(copy, annotations);
  };

  const duplicatePage = (idx: number) => {
    const src = pages[idx];
    const clone: PdfPageEntry = { ...src, id: createId('page') };
    const copy = [...pages];
    copy.splice(idx + 1, 0, clone);
    commitHistory(copy, annotations);
    setActivePageIndex(idx + 1);
  };

  const deletePage = (idx: number) => {
    if (pages.length <= 1) return;
    const targetId = pages[idx].id;
    const copy = pages.filter((_, i) => i !== idx);
    commitHistory(
      copy,
      annotations.filter((a) => a.pageId !== targetId)
    );
    setActivePageIndex((curr) => Math.min(curr, copy.length - 1));
  };

  const addBlankPage = () => {
    const ref = activePage ?? { widthPt: 595.28, heightPt: 841.89 };
    const blank: PdfPageEntry = {
      id: createId('page'),
      sourceIndex: null,
      rotation: 0,
      widthPt: ref.widthPt,
      heightPt: ref.heightPt,
    };
    const copy = [...pages];
    copy.splice(activePageIndex + 1, 0, blank);
    commitHistory(copy, annotations);
    setActivePageIndex(activePageIndex + 1);
  };

  // Export final PDF with pdf-lib
  const handleDownloadPdf = async () => {
    if (!pdfBytes || !pages.length) return;
    setExporting(true);
    setErrorMsg(null);
    try {
      const srcDoc = await PDFDocument.load(pdfBytes);
      const outDoc = await PDFDocument.create();
      const fonts = {
        Helvetica: await outDoc.embedFont(StandardFonts.Helvetica),
        TimesRoman: await outDoc.embedFont(StandardFonts.TimesRoman),
        Courier: await outDoc.embedFont(StandardFonts.Courier),
      };

      for (const pageEntry of pages) {
        let outPage;
        if (pageEntry.sourceIndex !== null) {
          const [copied] = await outDoc.copyPages(srcDoc, [pageEntry.sourceIndex]);
          const currRot = copied.getRotation().angle;
          if (pageEntry.rotation !== 0) {
            copied.setRotation(degrees((currRot + pageEntry.rotation) % 360));
          }
          outPage = outDoc.addPage(copied);
        } else {
          outPage = outDoc.addPage([pageEntry.widthPt, pageEntry.heightPt]);
        }

        const { width, height } = outPage.getSize();
        const pageAnns = annotations.filter((a) => a.pageId === pageEntry.id);

        for (const ann of pageAnns) {
          const x = (ann.xPct / 100) * width;
          const w = (ann.wPct / 100) * width;
          const h = (ann.hPct / 100) * height;
          const yTop = height - (ann.yPct / 100) * height;
          const yBottom = yTop - h;
          const color = hexToRgb(ann.color);

          if (ann.kind === 'text' || ann.kind === 'watermark') {
            const font = fonts[ann.fontFamily || 'Helvetica'];
            const size = ann.fontSize || 16;
            outPage.drawText(ann.text || '', {
              x,
              y: yTop - size,
              size,
              font,
              color,
              opacity: ann.opacity,
              rotate: ann.rotation ? degrees(ann.rotation) : undefined,
            });
          } else if (ann.kind === 'highlight') {
            outPage.drawRectangle({
              x,
              y: yBottom,
              width: w,
              height: h,
              color,
              opacity: ann.opacity,
            });
          } else if (ann.kind === 'underline' || ann.kind === 'strike') {
            const lineY = ann.kind === 'underline' ? yBottom + 2 : yTop - h / 2;
            outPage.drawLine({
              start: { x, y: lineY },
              end: { x: x + w, y: lineY },
              thickness: ann.strokeWidth || 2,
              color,
              opacity: ann.opacity,
            });
          } else if (ann.kind === 'rect') {
            outPage.drawRectangle({
              x,
              y: yBottom,
              width: w,
              height: h,
              borderColor: color,
              borderWidth: ann.strokeWidth,
              color: ann.fillColor && ann.fillColor !== 'transparent' ? hexToRgb(ann.fillColor) : undefined,
              opacity: ann.opacity,
            });
          } else if (ann.kind === 'circle') {
            outPage.drawEllipse({
              x: x + w / 2,
              y: yBottom + h / 2,
              xScale: Math.max(2, w / 2),
              yScale: Math.max(2, h / 2),
              borderColor: color,
              borderWidth: ann.strokeWidth,
              color: ann.fillColor && ann.fillColor !== 'transparent' ? hexToRgb(ann.fillColor) : undefined,
              opacity: ann.opacity,
            });
          } else if (ann.kind === 'line') {
            outPage.drawLine({
              start: { x, y: yTop },
              end: { x: x + w, y: yBottom },
              thickness: ann.strokeWidth,
              color,
              opacity: ann.opacity,
            });
          } else if (ann.kind === 'draw' && ann.points && ann.points.length > 1) {
            for (let i = 1; i < ann.points.length; i++) {
              const p1 = ann.points[i - 1];
              const p2 = ann.points[i];
              outPage.drawLine({
                start: { x: (p1.xPct / 100) * width, y: height - (p1.yPct / 100) * height },
                end: { x: (p2.xPct / 100) * width, y: height - (p2.yPct / 100) * height },
                thickness: ann.strokeWidth,
                color,
                opacity: ann.opacity,
              });
            }
          } else if (ann.kind === 'image' && ann.imageDataUrl) {
            const resp = await fetch(ann.imageDataUrl);
            const imgBytes = await resp.arrayBuffer();
            const isPng = ann.imageDataUrl.startsWith('data:image/png');
            const img = isPng ? await outDoc.embedPng(imgBytes) : await outDoc.embedJpg(imgBytes);
            outPage.drawImage(img, {
              x,
              y: yBottom,
              width: w,
              height: h,
              opacity: ann.opacity,
            });
          }
        }
      }

      const saved = await outDoc.save();
      const blob = new Blob([new Uint8Array(saved)], { type: 'application/pdf' });
      downloadBlob(blob, `${stripExtension(pdfFile?.name || 'document')}-edited.pdf`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export edited PDF.');
    } finally {
      setExporting(false);
    }
  };

  if (!pdfFile) {
    return (
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f && f.name.toLowerCase().endsWith('.pdf')) void handleLoadPdf(f);
        }}
        className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-12 text-center dark:border-slate-700 dark:bg-slate-900/50"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleLoadPdf(f);
          }}
          className="sr-only"
        />
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-blue-400 dark:ring-slate-700">
          {loadingPdf ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
          Open a PDF in the Interactive Editor
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Add text, images, signatures, highlights, freehand drawings, shapes, watermarks, or organize pages locally.
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={loadingPdf}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Upload className="h-4 w-4" /> Select PDF File
        </button>
        {errorMsg && <p className="mt-3 text-sm text-rose-600">{errorMsg}</p>}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <input
        ref={imageInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            if (typeof r.result === 'string') addImageAnnotation(r.result, false);
          };
          r.readAsDataURL(f);
          e.target.value = '';
        }}
      />

      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'select', label: 'Select', icon: MousePointer2 },
            { id: 'text', label: 'Text', icon: Type },
            { id: 'draw', label: 'Draw', icon: Pen },
            { id: 'highlight', label: 'Highlight', icon: Highlighter },
            { id: 'underline', label: 'Underline', icon: Underline },
            { id: 'strike', label: 'Strike', icon: Strikethrough },
            { id: 'rect', label: 'Rect', icon: Square },
            { id: 'circle', label: 'Circle', icon: Circle },
            { id: 'line', label: 'Line', icon: Minus },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTool(item.id as EditorTool)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Image</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSignModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <PenTool className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign</span>
          </button>

          <button
            type="button"
            onClick={addWatermarkToPage}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Stamp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Watermark</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={undo}
            disabled={!history.length}
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-200 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!redoStack.length}
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-200 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download PDF
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* 3-Column Editor Body */}
      <div className="grid min-h-[640px] lg:grid-cols-12">
        {/* Left Sidebar: Thumbnails & Page Management */}
        <aside className="border-b border-slate-200 bg-slate-50/70 p-3 lg:col-span-2 lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Pages ({pages.length})
            </span>
            <button
              type="button"
              onClick={addBlankPage}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
              title="Insert blank page"
            >
              <FilePlus className="h-3 w-3" /> Blank
            </button>
          </div>

          <div className="flex max-h-[580px] gap-2 overflow-x-auto lg:flex-col lg:overflow-y-auto">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                onClick={() => setActivePageIndex(idx)}
                className={`group shrink-0 cursor-pointer rounded-xl border p-2 transition-colors ${
                  idx === activePageIndex
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex h-24 w-20 items-center justify-center overflow-hidden rounded bg-white lg:w-full">
                  {p.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.thumbnailUrl}
                      alt={`Page ${idx + 1}`}
                      className="max-h-full max-w-full object-contain"
                      style={{ transform: `rotate(${p.rotation}deg)` }}
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">Blank Page</span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="font-medium">#{idx + 1}</span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        movePage(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="rounded p-0.5 hover:bg-slate-200 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        movePage(idx, 1);
                      }}
                      disabled={idx === pages.length - 1}
                      className="rounded p-0.5 hover:bg-slate-200 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        rotatePage(idx);
                      }}
                      className="rounded p-0.5 hover:bg-slate-200"
                      title="Rotate 90°"
                    >
                      <RotateCw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicatePage(idx);
                      }}
                      className="rounded p-0.5 hover:bg-slate-200"
                      title="Duplicate page"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePage(idx);
                      }}
                      disabled={pages.length <= 1}
                      className="rounded p-0.5 hover:text-rose-600 disabled:opacity-30"
                      title="Delete page"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Center Canvas */}
        <div
          ref={stageContainerRef}
          className="flex flex-col items-center bg-slate-100/80 p-4 lg:col-span-7 dark:bg-slate-900/80"
        >
          {/* Zoom + Page Navigation Bar */}
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-xs dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setActivePageIndex((i) => Math.max(0, i - 1))}
              disabled={activePageIndex === 0}
              className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Page {activePageIndex + 1} / {pages.length}
            </span>
            <button
              type="button"
              onClick={() => setActivePageIndex((i) => Math.min(pages.length - 1, i + 1))}
              disabled={activePageIndex === pages.length - 1}
              className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-800" />

            <button
              type="button"
              onClick={() => {
                setFitMode('custom');
                setZoom((z) => Math.max(0.5, Math.round((z - 0.15) * 100) / 100));
              }}
              className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-12 text-center font-mono text-[11px]">
              {fitMode === 'width' ? 'Fit W' : fitMode === 'page' ? 'Fit P' : `${Math.round(zoom * 100)}%`}
            </span>
            <button
              type="button"
              onClick={() => {
                setFitMode('custom');
                setZoom((z) => Math.min(2.2, Math.round((z + 0.15) * 100) / 100));
              }}
              className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFitMode('width')}
              className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                fitMode === 'width' ? 'bg-blue-100 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Fit Width
            </button>
            <button
              type="button"
              onClick={() => setFitMode('page')}
              className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                fitMode === 'page' ? 'bg-blue-100 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Fit Page
            </button>
          </div>

          <div className="max-h-[600px] w-full overflow-auto flex justify-center">
            <div className="relative inline-block shadow-lg">
              <canvas ref={canvasRef} className="block bg-white" />

              {/* Interactive Annotation Layer */}
              <div
                onPointerDown={handleOverlayPointerDown}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={handleOverlayPointerUp}
                className={`absolute inset-0 touch-none ${
                  activeTool === 'select' ? 'cursor-default' : 'cursor-crosshair'
                }`}
              >
                {pageAnnotations.map((ann) => {
                  const isSel = ann.id === selectedId;
                  const onStartDrag = (e: React.PointerEvent) => {
                    if (activeTool !== 'select') return;
                    e.stopPropagation();
                    setSelectedId(ann.id);
                    dragStateRef.current = {
                      id: ann.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origXPct: ann.xPct,
                      origYPct: ann.yPct,
                    };
                  };

                  if (ann.kind === 'draw' && ann.points && ann.points.length > 1) {
                    const d = ann.points
                      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.xPct} ${pt.yPct}`)
                      .join(' ');
                    return (
                      <svg
                        key={ann.id}
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(ann.id);
                        }}
                        className="pointer-events-auto absolute inset-0 h-full w-full"
                      >
                        <path
                          d={d}
                          fill="none"
                          stroke={ann.color}
                          strokeWidth={ann.strokeWidth * 0.35}
                          strokeOpacity={ann.opacity}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    );
                  }

                  return (
                    <div
                      key={ann.id}
                      onPointerDown={onStartDrag}
                      style={{
                        left: `${ann.xPct}%`,
                        top: `${ann.yPct}%`,
                        width: ann.kind === 'text' || ann.kind === 'watermark' ? 'auto' : `${ann.wPct}%`,
                        height: ann.kind === 'text' || ann.kind === 'watermark' ? 'auto' : `${ann.hPct}%`,
                        opacity: ann.opacity,
                        transform: ann.rotation ? `rotate(${ann.rotation}deg)` : undefined,
                      }}
                      className={`absolute select-none ${
                        isSel ? 'ring-2 ring-blue-500 ring-offset-1' : ''
                      }`}
                    >
                      {(ann.kind === 'text' || ann.kind === 'watermark') && (
                        <div
                          style={{
                            color: ann.color,
                            fontSize: `${ann.fontSize || 16}px`,
                            fontFamily:
                              ann.fontFamily === 'TimesRoman'
                                ? 'serif'
                                : ann.fontFamily === 'Courier'
                                ? 'monospace'
                                : 'sans-serif',
                          }}
                          className="whitespace-pre-wrap px-1 font-medium leading-tight cursor-move"
                        >
                          {ann.text}
                        </div>
                      )}

                      {ann.kind === 'highlight' && (
                        <div className="h-full w-full" style={{ backgroundColor: ann.color }} />
                      )}

                      {ann.kind === 'underline' && (
                        <div
                          className="h-full w-full border-b-2"
                          style={{ borderColor: ann.color, borderBottomWidth: `${ann.strokeWidth}px` }}
                        />
                      )}

                      {ann.kind === 'strike' && (
                        <div className="flex h-full w-full items-center">
                          <div
                            className="w-full"
                            style={{ backgroundColor: ann.color, height: `${ann.strokeWidth}px` }}
                          />
                        </div>
                      )}

                      {ann.kind === 'rect' && (
                        <div
                          className="h-full w-full"
                          style={{
                            border: `${ann.strokeWidth}px solid ${ann.color}`,
                            backgroundColor: ann.fillColor || 'transparent',
                          }}
                        />
                      )}

                      {ann.kind === 'circle' && (
                        <div
                          className="h-full w-full rounded-full"
                          style={{
                            border: `${ann.strokeWidth}px solid ${ann.color}`,
                            backgroundColor: ann.fillColor || 'transparent',
                          }}
                        />
                      )}

                      {ann.kind === 'line' && (
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
                          <line
                            x1="0"
                            y1="0"
                            x2="100"
                            y2="100"
                            stroke={ann.color}
                            strokeWidth={ann.strokeWidth * 3}
                          />
                        </svg>
                      )}

                      {ann.kind === 'image' && ann.imageDataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ann.imageDataUrl}
                          alt="Placed PDF graphic"
                          draggable={false}
                          className="h-full w-full object-contain cursor-move"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Selected Object Properties */}
        <aside className="border-t border-slate-200 bg-white p-4 lg:col-span-3 lg:border-t-0 lg:border-l dark:border-slate-800 dark:bg-slate-900">
          <h3 className="border-b border-slate-100 pb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
            Object Properties
          </h3>

          {!selectedAnnotation ? (
            <div className="mt-6 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              <p>Select a tool from the top bar and click or drag on the page to place an annotation.</p>
              <p className="mt-2">Click any placed object in Select mode to customize font, size, color, opacity, or position.</p>
            </div>
          ) : (
            <div className="mt-4 space-y-3 text-xs">
              {(selectedAnnotation.kind === 'text' || selectedAnnotation.kind === 'watermark') && (
                <>
                  <div>
                    <label className="font-medium text-slate-700 dark:text-slate-300">Text</label>
                    <textarea
                      rows={2}
                      value={selectedAnnotation.text || ''}
                      onChange={(e) => updateSelected({ text: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="font-medium text-slate-700 dark:text-slate-300">Font Family</label>
                    <select
                      value={selectedAnnotation.fontFamily || 'Helvetica'}
                      onChange={(e) =>
                        updateSelected({ fontFamily: e.target.value as PdfAnnotation['fontFamily'] })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="Helvetica">Helvetica (Sans)</option>
                      <option value="TimesRoman">Times Roman (Serif)</option>
                      <option value="Courier">Courier (Mono)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-medium text-slate-700 dark:text-slate-300">
                      Font Size ({selectedAnnotation.fontSize || 16} pt)
                    </label>
                    <input
                      type="range"
                      min={8}
                      max={72}
                      value={selectedAnnotation.fontSize || 16}
                      onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                      className="mt-1 w-full accent-blue-600"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300">Color</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={selectedAnnotation.color}
                    onChange={(e) => updateSelected({ color: e.target.value })}
                    className="h-8 w-10 cursor-pointer rounded border border-slate-300"
                  />
                  <span className="font-mono text-slate-500">{selectedAnnotation.color}</span>
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300">
                  Opacity ({Math.round(selectedAnnotation.opacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(selectedAnnotation.opacity * 100)}
                  onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
                  className="mt-1 w-full accent-blue-600"
                />
              </div>

              {(selectedAnnotation.kind === 'rect' ||
                selectedAnnotation.kind === 'circle' ||
                selectedAnnotation.kind === 'line' ||
                selectedAnnotation.kind === 'draw') && (
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300">
                    Stroke Width ({selectedAnnotation.strokeWidth}px)
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={12}
                    value={selectedAnnotation.strokeWidth}
                    onChange={(e) => updateSelected({ strokeWidth: Number(e.target.value) })}
                    className="mt-1 w-full accent-blue-600"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300">X (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={95}
                    value={Math.round(selectedAnnotation.xPct)}
                    onChange={(e) => updateSelected({ xPct: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300">Y (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={95}
                    value={Math.round(selectedAnnotation.yPct)}
                    onChange={(e) => updateSelected({ yPct: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                {selectedAnnotation.kind !== 'text' && selectedAnnotation.kind !== 'draw' && (
                  <>
                    <div>
                      <label className="font-medium text-slate-700 dark:text-slate-300">Width (%)</label>
                      <input
                        type="number"
                        min={2}
                        max={100}
                        value={Math.round(selectedAnnotation.wPct)}
                        onChange={(e) => updateSelected({ wPct: Number(e.target.value) })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="font-medium text-slate-700 dark:text-slate-300">Height (%)</label>
                      <input
                        type="number"
                        min={2}
                        max={100}
                        value={Math.round(selectedAnnotation.hPct)}
                        onChange={(e) => updateSelected({ hPct: Number(e.target.value) })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={deleteSelected}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2 font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Object
              </button>
            </div>
          )}
        </aside>
      </div>

      {showSignModal && (
        <SignatureModal
          onConfirm={(dataUrl) => {
            setShowSignModal(false);
            addImageAnnotation(dataUrl, true);
          }}
          onClose={() => setShowSignModal(false)}
        />
      )}
    </div>
  );
}
