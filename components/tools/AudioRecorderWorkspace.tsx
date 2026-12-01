'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Pause, Play, Square } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { audioBufferToWavBlob } from '@/lib/audio/wav-encoder';
import { downloadBlob, formatBytes, formatDuration } from '@/lib/utils/format';
import { recordRecentTool } from '@/lib/storage/recent-tools';

export function AudioRecorderWorkspace({ tool }: { tool: ToolDefinition }) {
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'ready'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [webmBlob, setWebmBlob] = useState<Blob | null>(null);
  const [wavBlob, setWavBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      void audioCtxRef.current?.close();
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setErrorMsg(null);
    setWebmBlob(null);
    setWavBlob(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setElapsedSec(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Live visualizer
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const drawMeter = () => {
        const canvas = canvasRef.current;
        if (canvas) {
          const c = canvas.getContext('2d');
          if (c) {
            analyser.getByteFrequencyData(data);
            c.fillStyle = '#0f172a';
            c.fillRect(0, 0, canvas.width, canvas.height);
            const barW = canvas.width / data.length;
            c.fillStyle = '#3b82f6';
            for (let i = 0; i < data.length; i++) {
              const h = (data[i] / 255) * canvas.height;
              c.fillRect(i * barW, canvas.height - h, Math.max(1, barW - 1), h);
            }
          }
        }
        rafRef.current = requestAnimationFrame(drawMeter);
      };
      drawMeter();

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        if (timerRef.current) clearInterval(timerRef.current);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        stream.getTracks().forEach((t) => t.stop());

        const rawBlob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setWebmBlob(rawBlob);
        setAudioUrl(URL.createObjectURL(rawBlob));
        setStatus('ready');
        void recordRecentTool(tool.slug);

        try {
          const decodeCtx = new AudioContext();
          const decoded = await decodeCtx.decodeAudioData(await rawBlob.arrayBuffer());
          setWavBlob(audioBufferToWavBlob(decoded));
          await decodeCtx.close();
        } catch {
          // WebM remains downloadable even if WAV conversion fails
        }
      };

      recorder.start(250);
      setStatus('recording');
      timerRef.current = setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Microphone access was denied or unavailable in this browser.'
      );
    }
  };

  const togglePause = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      if (timerRef.current) clearInterval(timerRef.current);
      setStatus('paused');
    } else if (rec.state === 'paused') {
      rec.resume();
      timerRef.current = setInterval(() => setElapsedSec((s) => s + 1), 1000);
      setStatus('recording');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
  };

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col items-center text-center">
        <div className="font-mono text-3xl font-bold text-slate-900 dark:text-white">
          {formatDuration(elapsedSec)}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {status === 'recording'
            ? 'Recording locally in browser...'
            : status === 'paused'
            ? 'Recording paused'
            : status === 'ready'
            ? 'Recording complete — preview & download below'
            : 'Click Start Recording to capture microphone audio'}
        </p>

        <canvas
          ref={canvasRef}
          width={640}
          height={120}
          className="mt-4 w-full max-w-2xl rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800"
        />

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {(status === 'idle' || status === 'ready') && (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
            >
              <Mic className="h-4 w-4" /> Start Recording
            </button>
          )}

          {(status === 'recording' || status === 'paused') && (
            <>
              <button
                type="button"
                onClick={togglePause}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                {status === 'recording' ? (
                  <>
                    <Pause className="h-4 w-4" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" /> Resume
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-blue-600"
              >
                <Square className="h-4 w-4" /> Stop & Save
              </button>
            </>
          )}
        </div>
      </div>

      {errorMsg && (
        <p className="rounded-xl bg-rose-50 p-3 text-center text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </p>
      )}

      {audioUrl && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          <audio controls src={audioUrl} className="w-full" />
          <div className="flex flex-wrap gap-3">
            {wavBlob && (
              <button
                type="button"
                onClick={() => downloadBlob(wavBlob, 'recording.wav')}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-3.5 w-3.5" /> Download WAV ({formatBytes(wavBlob.size)})
              </button>
            )}
            {webmBlob && (
              <button
                type="button"
                onClick={() => downloadBlob(webmBlob, 'recording.webm')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> Download WebM ({formatBytes(webmBlob.size)})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
