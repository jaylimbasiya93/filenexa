import type { Metadata } from 'next';
import { ALL_TOOLS } from '@/data/tools';
import { ToolDirectoryClient } from '@/components/tools/ToolDirectoryClient';
import { absoluteUrl } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: `All ${ALL_TOOLS.length} File Tools — Browser-Based File Utilities | FileNexa`,
  description: `Browse all ${ALL_TOOLS.length} free browser-based PDF, image, document, spreadsheet, presentation, audio, video, archive, text, and developer tools.`,
  alternates: { canonical: absoluteUrl('/tools') },
};

export default function AllToolsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          All File Tools ({ALL_TOOLS.length})
        </h1>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
          Every tool below processes files locally inside your browser without uploading data to external servers.
        </p>
      </div>
      <ToolDirectoryClient />
    </div>
  );
}
