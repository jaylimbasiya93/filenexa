'use client';

import dynamic from 'next/dynamic';
import type { ToolDefinition } from '@/types/tool';
import { UniversalToolWorkspace } from './UniversalToolWorkspace';

const PdfEditorWorkspace = dynamic(
  () => import('@/components/pdf-editor/PdfEditorWorkspace').then((m) => m.PdfEditorWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Loading PDF Editor workspace...
      </div>
    ),
  }
);

const ImageStudioWorkspace = dynamic(
  () => import('@/components/image-editor/ImageStudioWorkspace').then((m) => m.ImageStudioWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Loading Image Studio...
      </div>
    ),
  }
);

const CsvEditorWorkspace = dynamic(
  () => import('./CsvEditorWorkspace').then((m) => m.CsvEditorWorkspace),
  { ssr: false }
);

const DiffCheckerWorkspace = dynamic(
  () => import('./DiffCheckerWorkspace').then((m) => m.DiffCheckerWorkspace),
  { ssr: false }
);

const AudioRecorderWorkspace = dynamic(
  () => import('./AudioRecorderWorkspace').then((m) => m.AudioRecorderWorkspace),
  { ssr: false }
);

const TextStudioWorkspace = dynamic(
  () => import('./TextStudioWorkspace').then((m) => m.TextStudioWorkspace),
  { ssr: false }
);

export function ToolWorkspaceRouter({ tool }: { tool: ToolDefinition }) {
  switch (tool.workspaceType) {
    case 'pdf-editor':
      return <PdfEditorWorkspace tool={tool} />;
    case 'image-editor':
      return <ImageStudioWorkspace tool={tool} />;
    case 'csv-editor':
      return <CsvEditorWorkspace tool={tool} />;
    case 'diff-checker':
      return <DiffCheckerWorkspace tool={tool} />;
    case 'audio-recorder':
      return <AudioRecorderWorkspace tool={tool} />;
    case 'text-studio':
      return <TextStudioWorkspace tool={tool} />;
    default:
      return <UniversalToolWorkspace tool={tool} />;
  }
}
