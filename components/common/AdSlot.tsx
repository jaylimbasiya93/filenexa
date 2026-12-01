interface AdSlotProps {
  slotId: string;
  label?: string;
  variant?: 'leaderboard' | 'rectangle' | 'sidebar';
  className?: string;
}

/**
 * AdSense-ready reserved container.
 * Uses fixed minimum dimensions to prevent Cumulative Layout Shift (CLS),
 * and is never positioned adjacent to upload or download buttons.
 */
export function AdSlot({
  slotId,
  label = 'Advertisement',
  variant = 'leaderboard',
  className = '',
}: AdSlotProps) {
  const sizeClass =
    variant === 'sidebar'
      ? 'min-h-[280px] w-full'
      : variant === 'rectangle'
      ? 'min-h-[250px] w-full'
      : 'min-h-[96px] w-full';

  return (
    <aside
      aria-label={label}
      data-ad-slot={slotId}
      className={`my-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-center dark:border-slate-800 dark:bg-slate-900/50 ${sizeClass} ${className}`}
    >
      <span className="text-[11px] font-medium tracking-wider text-slate-400 uppercase dark:text-slate-500">
        {label}
      </span>
      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
        Reserved ad placement ({slotId}) — zero layout shift
      </p>
    </aside>
  );
}
