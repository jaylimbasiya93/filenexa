import type { ToolCategoryId, ToolDefinition } from '@/types/tool';
import { PDF_TOOLS } from './tools/pdf-tools';
import { IMAGE_TOOLS } from './tools/image-tools';
import { DOC_SHEET_SLIDE_TOOLS } from './tools/document-spreadsheet-presentation';
import { MEDIA_ARCHIVE_DEV_TOOLS } from './tools/media-archive-dev';

export const ALL_TOOLS: ToolDefinition[] = [
  ...PDF_TOOLS,
  ...IMAGE_TOOLS,
  ...DOC_SHEET_SLIDE_TOOLS,
  ...MEDIA_ARCHIVE_DEV_TOOLS,
];

export const TOOL_BY_SLUG: Record<string, ToolDefinition> = ALL_TOOLS.reduce(
  (acc, tool) => {
    acc[tool.slug] = tool;
    return acc;
  },
  {} as Record<string, ToolDefinition>
);

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOL_BY_SLUG[slug];
}

export function getToolsByCategory(category: ToolCategoryId): ToolDefinition[] {
  return ALL_TOOLS.filter((tool) => tool.category === category);
}

export function getPopularTools(limit = 12): ToolDefinition[] {
  return ALL_TOOLS.filter((tool) => tool.popular).slice(0, limit);
}

export function getRecentlyAddedTools(limit = 8): ToolDefinition[] {
  const flagged = ALL_TOOLS.filter((t) => t.recentlyAdded);
  if (flagged.length >= limit) return flagged.slice(0, limit);
  const picks = [
    'edit-pdf',
    'favicon-generator',
    'pptx-image-extractor',
    'csv-editor',
    'video-thumbnail-extractor',
    'tar-extractor',
    'file-type-detector',
    'audio-recorder',
  ];
  return picks
    .map((slug) => TOOL_BY_SLUG[slug])
    .filter((t): t is ToolDefinition => Boolean(t))
    .slice(0, limit);
}

export function getRelatedTools(tool: ToolDefinition, limit = 6): ToolDefinition[] {
  const direct = tool.relatedSlugs
    .map((slug) => TOOL_BY_SLUG[slug])
    .filter((t): t is ToolDefinition => Boolean(t) && t.slug !== tool.slug);

  if (direct.length >= limit) return direct.slice(0, limit);

  const sameCategory = ALL_TOOLS.filter(
    (t) =>
      t.category === tool.category &&
      t.slug !== tool.slug &&
      !direct.some((d) => d.slug === t.slug)
  );
  return [...direct, ...sameCategory].slice(0, limit);
}

export function searchTools(query: string, category?: ToolCategoryId | 'all'): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  return ALL_TOOLS.filter((tool) => {
    if (category && category !== 'all' && tool.category !== category) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      tool.name,
      tool.shortName,
      tool.tagline,
      tool.subcategory,
      ...tool.inputFormats,
      ...tool.outputFormats,
      ...tool.keywords,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
