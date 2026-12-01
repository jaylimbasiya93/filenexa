'use client';

import { useRef, useState } from 'react';
import { Check, Eraser, PenTool, Type, Upload, X } from 'lucide-react';

interface SignatureModalProps {
  onConfirm: (dataUrl: string) => void;
  onClose: () => void;
}

export function SignatureModal({ onConfirm, onClose }: SignatureModalProps) {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [typedName, setTypedName] = useState('Alex Morgan');
  const [inkColor, setInkColor] = useState('#0f172a');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = inkColor;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  const saveDraw = () => {
    if (!canvasRef.current) return;
    onConfirm(canvasRef.current.toDataURL('image/png'));
  };

  const saveTyped = () => {
    if (!typedName.trim()) return;
    const c = document.createElement('canvas');
    c.width = 520;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = inkColor;
    ctx.font = 'italic 600 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedName.trim(), 260, 82);
    onConfirm(c.toDataURL('image/png'));
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onConfirm(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Create Signature"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Create & Place Signature
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close signature dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('draw')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'draw'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" /> Draw
          </button>
          <button
            type="button"
            onClick={() => setTab('type')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'type'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Type className="h-3.5 w-3.5" /> Type
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'upload'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Upload className="h-3.5 w-3.5" /> Upload PNG
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <span>Ink color:</span>
          {['#0f172a', '#1d4ed8', '#334155'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setInkColor(c)}
              className={`h-5 w-5 rounded-full border-2 ${
                inkColor === c ? 'border-blue-500 scale-110' : 'border-slate-300'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Select ink color ${c}`}
            />
          ))}
        </div>

        {tab === 'draw' && (
          <div className="mt-4">
            <canvas
              ref={canvasRef}
              width={480}
              height={180}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full cursor-crosshair touch-none rounded-xl border border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-white"
            />
            <div className="mt-4 flex justify-between">
              <button
                type="button"
                onClick={clearCanvas}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <Eraser className="h-3.5 w-3.5" /> Clear
              </button>
              <button
                type="button"
                onClick={saveDraw}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" /> Place Signature
              </button>
            </div>
          </div>
        )}

        {tab === 'type' && (
          <div className="mt-4 space-y-4">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="Type your signature name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div
              className="flex h-28 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-4xl italic font-semibold"
              style={{ fontFamily: 'Georgia, serif', color: inkColor }}
            >
              {typedName || 'Signature Preview'}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={saveTyped}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" /> Place Signature
              </button>
            </div>
          </div>
        )}

        {tab === 'upload' && (
          <div className="mt-4 rounded-xl border-2 border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/*"
              onChange={handleUpload}
              className="text-sm text-slate-600"
            />
            <p className="mt-2 text-xs text-slate-500">
              Transparent PNG signatures work best over contract lines.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
