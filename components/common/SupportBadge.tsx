'use client';

import type { ToolSupportLevel } from '@/types/tool';
import { CheckCircle2, AlertCircle, Globe } from 'lucide-react';

export function SupportBadge({
  level,
  compact = false,
}: {
  level: ToolSupportLevel;
  compact?: boolean;
}) {
  if (level === 'full') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/30"
        title="Fully implemented client-side processing"
      >
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        {compact ? 'Full Support' : 'Fully Supported'}
      </span>
    );
  }

  if (level === 'partial') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-500/30"
        title="Partially supported — see technical notes for format constraints"
      >
        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        {compact ? 'Partial' : 'Partially Supported'}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-500/30"
      title="Depends on your browser's built-in codec or image decoder"
    >
      <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
      {compact ? 'Browser API' : 'Browser-Dependent'}
    </span>
  );
}
