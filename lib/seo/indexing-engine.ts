import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../content/site/site.config';
import { PageDocument } from '../types/v2';
import { buildCanonicalUrl, isValidV2Path } from '../routing/url-engine';

/**
 * M09. INDEXING ENGINE
 * - Evaluates strict Sitemap eligibility
 * - Generates Sitemap XML with factual contentUpdatedAt lastmod
 * - Generates environment-aware robots.txt (production vs preview)
 */

export interface IndexingEvaluation {
  readonly isPublic: boolean;
  readonly isIndexable: boolean;
  readonly isSitemapEligible: boolean;
  readonly robotsDirective: { readonly index: boolean; readonly follow: boolean };
  readonly exclusionReasons: readonly string[];
}

export function evaluatePageIndexing(page: PageDocument): IndexingEvaluation {
  const reasons: string[] = [];

  if (page.governance.editorialStatus !== 'READY') {
    reasons.push(`EDITORIAL_NOT_READY:${page.governance.editorialStatus}`);
  }
  if (page.governance.visibility !== 'PUBLIC') {
    reasons.push(`VISIBILITY_NOT_PUBLIC:${page.governance.visibility}`);
  }
  if (!page.governance.isOperatorApproved) {
    reasons.push('OPERATOR_APPROVAL_REQUIRED');
  }
  if (page.governance.indexPolicy !== 'ALLOW') {
    reasons.push(`INDEX_POLICY_BLOCKED:${page.governance.indexPolicy}`);
  }
  if (!isValidV2Path(page.path)) {
    reasons.push(`INVALID_PATH:${page.path}`);
  }
  if (!page.seo.title?.trim() || !page.seo.description?.trim() || !page.h1?.trim()) {
    reasons.push('MISSING_REQUIRED_SEO_FIELDS');
  }

  const isPublic = page.governance.visibility === 'PUBLIC';
  const isIndexable =
    isPublic &&
    page.governance.editorialStatus === 'READY' &&
    page.governance.isOperatorApproved &&
    page.governance.indexPolicy === 'ALLOW';

  const isSitemapEligible = isIndexable && reasons.length === 0;

  return {
    isPublic,
    isIndexable,
    isSitemapEligible,
    robotsDirective: isIndexable
      ? { index: true, follow: true }
      : { index: false, follow: isPublic },
    exclusionReasons: reasons,
  };
}

export function getSitemapEligiblePages(pages: readonly PageDocument[]): PageDocument[] {
  const seenPaths = new Set<string>();
  const eligible: PageDocument[] = [];

  for (const page of pages) {
    const evalResult = evaluatePageIndexing(page);
    if (!evalResult.isSitemapEligible) continue;
    if (seenPaths.has(page.path)) continue;
    seenPaths.add(page.path);
    eligible.push(page);
  }

  return eligible;
}

export interface SitemapExtraEntry {
  readonly path: string;
  readonly lastmod?: string;
}

export function generateSitemapXml(
  pages: readonly PageDocument[],
  siteOrigin: string = SITE_CONFIG_V2.siteOrigin || OFFICIAL_SITE_ORIGIN,
  extraEntries: readonly SitemapExtraEntry[] = []
): string {
  const eligible = getSitemapEligiblePages(pages);
  const seenLocs = new Set<string>();
  const urlNodes: string[] = [];

  for (const page of eligible) {
    const loc = buildCanonicalUrl(page.path, siteOrigin);
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    const lastmod = page.governance.contentUpdatedAt
      ? `\n    <lastmod>${page.governance.contentUpdatedAt}</lastmod>`
      : '';
    urlNodes.push(`  <url>\n    <loc>${loc}</loc>${lastmod}\n  </url>`);
  }

  for (const extra of extraEntries) {
    const loc = buildCanonicalUrl(extra.path, siteOrigin);
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    const lastmod = extra.lastmod ? `\n    <lastmod>${extra.lastmod}</lastmod>` : '';
    urlNodes.push(`  <url>\n    <loc>${loc}</loc>${lastmod}\n  </url>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes.join('\n')}\n</urlset>`;
}

export function generateRobotsTxt(options?: {
  siteOrigin?: string;
  isPreviewEnv?: boolean;
}): string {
  const origin = (options?.siteOrigin || SITE_CONFIG_V2.siteOrigin || OFFICIAL_SITE_ORIGIN).replace(/\/+$/, '');
  const isPreview =
    options?.isPreviewEnv ??
    (process.env.VERCEL_ENV === 'preview' || process.env.ALLCARE_PREVIEW_ROBOTS === 'true');

  if (isPreview) {
    return `User-agent: *\nDisallow: /\n`;
  }

  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}
