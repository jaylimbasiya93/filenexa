import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  FileCheck2,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { TOOL_CATEGORIES } from '@/data/categories';
import {
  ALL_TOOLS,
  getPopularTools,
  getRecentlyAddedTools,
  getToolsByCategory,
} from '@/data/tools';
import { GUIDES } from '@/data/guides';
import { ToolCard } from '@/components/tools/ToolCard';
import { ToolIcon } from '@/components/common/ToolIcon';
import { SmartFileWorkbench } from '@/components/homepage/SmartFileWorkbench';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildFaqJsonLd, SITE_CONFIG } from '@/lib/seo/site';

const HOME_FAQS = [
  {
    question: 'Are my files uploaded to a server when I use FileNexa?',
    answer:
      'No. Every published tool on FileNexa executes locally inside your browser using WebAssembly, Web Workers, Canvas, Web Audio, PDF.js, pdf-lib, SheetJS, and JSZip. Your files never leave your device.',
  },
  {
    question: 'Is FileNexa completely free with no account required?',
    answer:
      'Yes. All tools are free to use without sign-ups, watermarks, or daily upload paywalls.',
  },
  {
    question: 'Are there file size limits for browser-based processing?',
    answer:
      'Because processing runs in your browser tab RAM, each tool displays a sensible safety cap (for example, 50 MB for images, 150 MB for PDFs/videos, and up to 500 MB for file hashing) to prevent mobile or low-memory tab crashes.',
  },
  {
    question: 'Does PDF to Word preserve every complex multi-column layout identically?',
    answer:
      'Browser-based PDF to Word extracts readable text and heading structure into a genuine .docx file, while clearly documenting that complex multi-column magazine layouts and graphics are simplified without desktop server engines.',
  },
];

export default function HomePage() {
  const popularTools = getPopularTools(12);
  const recentTools = getRecentlyAddedTools(8);

  return (
    <>
      <JsonLd data={buildFaqJsonLd(HOME_FAQS)} />

      {/* 1 & 2. Hero Section */}
      <section className="border-b border-slate-200/80 bg-gradient-to-b from-slate-50 to-white px-4 pt-14 pb-16 sm:px-6 lg:px-8 dark:border-slate-800 dark:from-slate-950 dark:to-slate-950">
        <div className="mx-auto max-w-5xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ALL_TOOLS.length} Browser-Based Tools • 100% Client-Side Privacy</span>
          </div>

          <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
            Every File Tool You Need, All in One Place
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            {SITE_CONFIG.description}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <a
              href="#workbench"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload a File
            </a>
            <Link
              href="/tools"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              Explore All Tools
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* 3. Main File Upload / Search Interface */}
          <SmartFileWorkbench />
        </div>
      </section>

      {/* 4. Popular Tools */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Popular File Tools
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Everyday PDF editing, image optimization, spreadsheet conversion, and archive utilities.
            </p>
          </div>
          <Link
            href="/tools"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            View all {ALL_TOOLS.length} tools <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {popularTools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {/* 5. Browse by Category */}
      <section className="border-y border-slate-200/80 bg-slate-50/70 px-4 py-16 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Browse by Category
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                10 specialized file toolkits engineered for accuracy and speed.
              </p>
            </div>
            <Link
              href="/categories"
              className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              All categories <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {TOOL_CATEGORIES.map((cat) => {
              const count = getToolsByCategory(cat.id).length;
              return (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-violet-950/60 dark:text-violet-300">
                      <ToolIcon name={cat.iconName} className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {cat.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs font-medium text-blue-600 dark:text-blue-400">
                    <span>{count} tools</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Recently Added / Featured Flagship Tools */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Specialized Workspaces &amp; New Tools
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Interactive editors, extractors, and inspection suites built without backend servers.
            </p>
          </div>
          <Link
            href="/recent"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Your recently used tools <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {recentTools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {/* 7 & 8. Why Choose FileNexa + Privacy & Security */}
      <section className="border-y border-slate-200/80 bg-slate-50/70 px-4 py-16 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Why Choose FileNexa?
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Built for privacy-conscious professionals, developers, and everyday workflows.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Lock,
                title: 'Zero Server Uploads',
                body: 'Files are read into browser memory and processed locally. Sensitive contracts, IDs, and spreadsheets never cross the network.',
              },
              {
                icon: Zap,
                title: 'Instant Local Speed',
                body: 'Skip upload queues and wait times. Image resizing, PDF merging, CSV cleaning, and ZIP extraction finish in milliseconds.',
              },
              {
                icon: Cpu,
                title: 'Web Workers & WASM',
                body: 'Heavy tasks like PDF rendering, HEIC decoding, and FFmpeg video transcoding load lazily only on the pages that need them.',
              },
              {
                icon: FileCheck2,
                title: 'Honest Capabilities',
                body: 'Every tool clearly states full vs partial browser support, real byte savings, and zero fake conversions.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Privacy Explanation Banner */}
          <div className="mt-10 rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs sm:p-8 dark:border-emerald-900/50 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Privacy &amp; Security Architecture
                </div>
                <h3 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                  Your files are processed locally in your browser. We do not upload your files to our servers.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  FileNexa validates MIME headers locally, sanitizes HTML/SVG with DOMPurify before rendering, revokes temporary object URLs automatically, and stores optional recent-tool history strictly inside your browser’s IndexedDB.
                </p>
              </div>
              <Link
                href="/privacy-policy"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Read Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9. How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            How It Works
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Three transparent steps from selection to download.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              icon: Layers,
              title: 'Choose Your Tool & Select Files',
              desc: 'Pick any tool from our directory. Drag and drop one or multiple files into the local browser queue.',
            },
            {
              step: '02',
              icon: Sparkles,
              title: 'Configure & Process Locally',
              desc: 'Customize quality, DPI, page ranges, or formatting options. Processing starts only when you click Process.',
            },
            {
              step: '03',
              icon: ShieldCheck,
              title: 'Inspect & Download Clean Output',
              desc: 'Preview text, images, audio, or byte reduction metrics, then save individual files or a bundled ZIP.',
            },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                    STEP {s.step}
                  </span>
                  <Icon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {s.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Educational Guides */}
      <section className="border-y border-slate-200/80 bg-slate-50/70 px-4 py-16 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Practical File Guides
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Step-by-step tutorials on compression, format selection, metadata privacy, and conversions.
              </p>
            </div>
            <Link
              href="/guides"
              className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Browse all {GUIDES.length} guides <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {GUIDES.slice(0, 6).map((guide) => (
              <Link
                key={guide.slug}
                href={`/guides/${guide.slug}`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{guide.readTime}</span>
                </div>
                <h3 className="mt-2.5 text-base font-semibold text-slate-900 group-hover:text-blue-600 dark:text-white">
                  {guide.title}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {guide.description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 11. FAQs */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 space-y-4">
          {HOME_FAQS.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-slate-200 bg-white p-5 open:shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <summary className="cursor-pointer list-none text-base font-semibold text-slate-900 dark:text-white">
                {item.question}
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
