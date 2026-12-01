export type ToolCategoryId =
  | 'pdf-tools'
  | 'image-tools'
  | 'document-tools'
  | 'spreadsheet-tools'
  | 'presentation-tools'
  | 'audio-tools'
  | 'video-tools'
  | 'archive-tools'
  | 'text-tools'
  | 'developer-tools';

export type ToolSupportLevel = 'full' | 'partial' | 'browser-dependent';

export type ToolWorkspaceType =
  | 'universal'
  | 'pdf-editor'
  | 'image-editor'
  | 'csv-editor'
  | 'diff-checker'
  | 'audio-recorder'
  | 'text-studio';

export type OptionFieldType =
  | 'select'
  | 'range'
  | 'number'
  | 'text'
  | 'password'
  | 'checkbox'
  | 'color';

export interface ToolOptionChoice {
  label: string;
  value: string;
}

export interface ToolOptionField {
  key: string;
  label: string;
  type: OptionFieldType;
  defaultValue: string | number | boolean;
  description?: string;
  options?: ToolOptionChoice[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
}

export interface ToolFAQ {
  question: string;
  answer: string;
}

export interface ToolCategoryMeta {
  id: ToolCategoryId;
  name: string;
  shortName: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  iconName: string;
  accentColor: string;
}

export interface ToolDefinition {
  slug: string;
  name: string;
  shortName: string;
  category: ToolCategoryId;
  subcategory: string;
  tagline: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  inputFormats: string[];
  outputFormats: string[];
  accept: string;
  multiple: boolean;
  maxFileSizeMB: number;
  supportLevel: ToolSupportLevel;
  supportNote?: string;
  workspaceType: ToolWorkspaceType;
  engineId: string;
  defaultOptions?: Record<string, string | number | boolean>;
  options?: ToolOptionField[];
  popular?: boolean;
  recentlyAdded?: boolean;
  iconName: string;
  howToSteps: string[];
  technicalDetails: string;
  limitations?: string[];
  faq: ToolFAQ[];
  relatedSlugs: string[];
  keywords: string[];
}

export interface ProcessedFileOutput {
  id: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  size: number;
  originalSize?: number;
  previewUrl?: string;
  textPreview?: string;
  metadata?: Record<string, string | number>;
}

export interface ProcessingReport {
  outputs: ProcessedFileOutput[];
  summary?: string;
  warnings?: string[];
  stats?: Record<string, string | number>;
}

export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  tip?: string;
}

export interface GuideDefinition {
  slug: string;
  title: string;
  description: string;
  category: ToolCategoryId;
  readTime: string;
  updatedAt: string;
  intro: string;
  sections: GuideSection[];
  relatedToolSlugs: string[];
  faq: ToolFAQ[];
}
