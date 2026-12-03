'use client';

import { useEffect, useRef } from 'react';

interface HilltopSidebarAdProps {
  zoneId: string;
  src: string;
  className?: string;
}

export function HilltopSidebarAd({ zoneId, src, className = '' }: HilltopSidebarAdProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';

    const script = document.createElement('script') as HTMLScriptElement & {
      settings?: Record<string, unknown>;
    };
    script.settings = {};
    script.src = src;
    script.async = true;
    script.referrerPolicy = 'no-referrer-when-downgrade';

    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, [src]);

  return (
    <aside
      aria-label={`Advertisement (${zoneId})`}
      data-ad-zone={zoneId}
      className={`flex min-h-[260px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50 ${className}`}
    >
      <div ref={containerRef} className="flex w-full items-center justify-center" />
    </aside>
  );
}
