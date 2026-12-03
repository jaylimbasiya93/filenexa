import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, ShieldCheck, AlertTriangle } from 'lucide-react';
import { ALL_TOOLS, getRelatedTools, getToolBySlug } from '@/data/tools';
import { CATEGORY_MAP } from '@/data/categories';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildWebAppJsonLd,
  SITE_CONFIG,
} from '@/lib/seo/site';
import { JsonLd } from '@/components/seo/JsonLd';
import { SupportBadge } from '@/components/common/SupportBadge';
import { AdSlot } from '@/components/common/AdSlot';
import { HilltopSidebarAd } from '@/components/common/HilltopSidebarAd';
import { ToolWorkspaceRouter } from '@/components/tools/ToolWorkspaceRouter';
import { ToolCard } from '@/components/tools/ToolCard';

export function generateStaticParams() {
  return ALL_TOOLS.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) return {};
  const url = absoluteUrl(`/tools/${tool.slug}`);
  return {
    title: tool.seoTitle,
    description: tool.seoDescription,
    keywords: tool.keywords,
    alternates: { canonical: url },
    openGraph: {
      title: tool.seoTitle,
      description: tool.seoDescription,
      url,
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title: tool.seoTitle,
      description: tool.seoDescription,
    },
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) notFound();

  const category = CATEGORY_MAP[tool.category];
  const related = getRelatedTools(tool, 6);

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: 'Home', url: '/' },
    { name: category.name, url: `/categories/${category.id}` },
    { name: tool.name, url: `/tools/${tool.slug}` },
  ]);

  const webAppLd = buildWebAppJsonLd({
    name: `${tool.name} — ${SITE_CONFIG.name}`,
    description: tool.seoDescription,
    url: `/tools/${tool.slug}`,
    category: category.name,
  });

  const faqLd = buildFaqJsonLd(tool.faq);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={webAppLd} />
      <JsonLd data={faqLd} />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <Link href="/" className="hover:text-blue-600">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href={`/categories/${category.id}`} className="hover:text-blue-600">
          {category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-medium text-slate-900 dark:text-slate-100">{tool.name}</span>
      </nav>

      {/* Tool Header */}
      <header className="max-w-4xl">
        <div className="flex flex-wrap items-center gap-2.5">
          <SupportBadge level={tool.supportLevel} />
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {tool.subcategory}
          </span>
        </div>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          {tool.name}
        </h1>
        <p className="mt-2.5 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {tool.description}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{SITE_CONFIG.privacyStatement}</span>
        </div>

        {tool.supportNote && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{tool.supportNote}</span>
          </div>
        )}
      </header>

      {/* Non-intrusive ad slot below introduction, separated from workspace buttons */}
      <AdSlot slotId={`tool-top-${tool.slug}`} variant="leaderboard" />

      {/* Interactive Processing Workspace */}
      <section aria-label={`${tool.name} Workspace`} className="mt-6">
        <ToolWorkspaceRouter tool={tool} />
      </section>

      {/* Educational & Technical Documentation Grid */}
      <div className="mt-14 grid gap-10 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-8">
          {/* How to Use */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              How to Use {tool.name}
            </h2>
            <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              {tool.howToSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <AdSlot slotId={`tool-mid-${tool.slug}`} variant="leaderboard" />

          {/* Supported Formats + Technical Explanation */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Supported Formats &amp; How It Works
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Supported Input Formats
                </h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tool.inputFormats.map((fmt) => (
                    <span
                      key={fmt}
                      className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Supported Output Formats
                </h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tool.outputFormats.map((fmt) => (
                    <span
                      key={fmt}
                      className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 ring-1 ring-blue-200 dark:bg-slate-900 dark:text-blue-400 dark:ring-blue-900"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Technical Architecture
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {tool.technicalDetails}
              </p>
            </div>

            {tool.limitations && tool.limitations.length > 0 && (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                <h3 className="text-xs font-semibold tracking-wider text-slate-700 uppercase dark:text-slate-200">
                  Known Browser Limitations
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {tool.limitations.map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* FAQs */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h2>
            <div className="mt-4 space-y-3">
              {tool.faq.map((item) => (
                <details
                  key={item.question}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <summary className="cursor-pointer list-none text-sm font-semibold text-slate-900 dark:text-white">
                    {item.question}
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </div>

        {/* Desktop Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          <HilltopSidebarAd
            zoneId="sidebar-1"
            src="//juvenilechoice.com/bfX/Vrs.dAG/lG0iY/WmcY/desmE9ouXZ/U/l/krPjTCcL2-OPDgc/1INITfMbt-NZzdYy4/NPzZUq1eNXwn"
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Quick Facts
            </h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Category</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  <Link href={`/categories/${category.id}`} className="text-blue-600 hover:underline">
                    {category.name}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Execution</dt>
                <dd className="font-medium text-emerald-700 dark:text-emerald-400">100% Local Browser</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Batch Mode</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {tool.multiple ? 'Multiple Files' : 'Single File'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Safety Cap</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {tool.maxFileSizeMB} MB / file
                </dd>
              </div>
            </dl>
          </div>

          <HilltopSidebarAd
            zoneId="sidebar-2"
            src="//juvenilechoice.com/b.XWVGsidnGYlu0MYbWFcE/me/mV9IuCZZUcl/kePTTUcX2bOBD/cO1ONQzAc_t-N/zhYR4GNzzVUp4hMbQb"
          />
        </aside>
      </div>

      {/* Related Tools */}
      {related.length > 0 && (
        <section className="mt-14 border-t border-slate-200 pt-10 dark:border-slate-800">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Related {category.shortName} &amp; File Tools
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((rel) => (
              <ToolCard key={rel.slug} tool={rel} />
            ))}
          </div>
        </section>
      )}

      <AdSlot slotId={`tool-bottom-${tool.slug}`} variant="leaderboard" />
    </div>
  );
}
