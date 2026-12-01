import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { GUIDES, getGuideBySlug } from '@/data/guides';
import { TOOL_BY_SLUG } from '@/data/tools';
import { CATEGORY_MAP } from '@/data/categories';
import { absoluteUrl, buildBreadcrumbJsonLd, buildFaqJsonLd } from '@/lib/seo/site';
import { JsonLd } from '@/components/seo/JsonLd';
import { ToolCard } from '@/components/tools/ToolCard';
import { AdSlot } from '@/components/common/AdSlot';

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return {};
  return {
    title: `${guide.title} | FileNexa Guides`,
    description: guide.description,
    alternates: { canonical: absoluteUrl(`/guides/${guide.slug}`) },
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const category = CATEGORY_MAP[guide.category];
  const relatedTools = guide.relatedToolSlugs
    .map((s) => TOOL_BY_SLUG[s])
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: 'Home', url: '/' },
          { name: 'Guides', url: '/guides' },
          { name: guide.title, url: `/guides/${guide.slug}` },
        ])}
      />
      <JsonLd data={buildFaqJsonLd(guide.faq)} />

      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-blue-600">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/guides" className="hover:text-blue-600">Guides</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate font-medium text-slate-900 dark:text-white">{guide.title}</span>
      </nav>

      <header>
        <div className="flex items-center gap-3 text-xs font-medium text-blue-600 dark:text-blue-400">
          <Link href={`/categories/${category.id}`} className="hover:underline">
            {category.name}
          </Link>
          <span>•</span>
          <span className="text-slate-500">{guide.readTime}</span>
          <span>•</span>
          <span className="text-slate-500">Updated {guide.updatedAt}</span>
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          {guide.title}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-600 dark:text-slate-300">
          {guide.intro}
        </p>
      </header>

      <AdSlot slotId={`guide-top-${guide.slug}`} variant="leaderboard" />

      <div className="mt-8 space-y-8">
        {guide.sections.map((section) => (
          <section key={section.id} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{section.heading}</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {section.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {section.bullets && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
                {section.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
            {section.tip && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs font-medium text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
                Tip: {section.tip}
              </div>
            )}
          </section>
        ))}
      </div>

      {guide.faq.length > 0 && (
        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">FAQ</h2>
          <div className="mt-4 space-y-3">
            {guide.faq.map((f) => (
              <div key={f.question}>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{f.question}</h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {relatedTools.length > 0 && (
        <section className="mt-12 border-t border-slate-200 pt-8 dark:border-slate-800">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Recommended Tools for This Guide
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {relatedTools.map((t) => (
              <ToolCard key={t.slug} tool={t} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
