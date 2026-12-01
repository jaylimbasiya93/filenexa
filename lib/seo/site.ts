export const SITE_CONFIG = {
  name: 'FileNexa',
  domain: 'filenexa.site',
  tagline: 'Every File Tool You Need, All in One Place',
  description:
    'Convert, compress, edit and manage your files online. Free, fast and privacy-focused file tools that work directly in your browser.',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://filenexa.site',
  email: 'hello@filenexa.site',
  twitterHandle: '@filenexasite',
  privacyStatement:
    'Your files are processed locally in your browser. We do not upload your files to our servers.',
};

export function absoluteUrl(path: string): string {
  const base = SITE_CONFIG.url.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function buildWebAppJsonLd(params: {
  name: string;
  description: string;
  url: string;
  category: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: params.name,
    description: params.description,
    url: absoluteUrl(params.url),
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any (Web Browser)',
    browserRequirements: 'Requires JavaScript and modern HTML5 browser APIs',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    featureList: `Client-side ${params.category} processing directly in the browser`,
  };
}

export function buildFaqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  if (!faqs.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}
