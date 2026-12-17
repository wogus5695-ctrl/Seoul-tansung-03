import { NextResponse } from 'next/server';
import { OFFICIAL_SITE_ORIGIN } from '../../content/site/site.config';
import { loadAllPages } from '../../lib/content/page-registry';
import { generateSitemapXml, SitemapExtraEntry } from '../../lib/seo/indexing-engine';
import { getAllGuideSlugs, getAnyGuideBySlug } from '../../lib/legacy/keyword-guides-data';

export const dynamic = 'force-dynamic';

function buildPreservedGuideSitemapEntries(): SitemapExtraEntry[] {
  const entries: SitemapExtraEntry[] = [{ path: '/guide', lastmod: '2026-12-17' }];
  for (const slug of getAllGuideSlugs()) {
    const art = getAnyGuideBySlug(slug, OFFICIAL_SITE_ORIGIN);
    const lastmod = art?.publishedAt ? art.publishedAt.slice(0, 10) : '2026-12-17';
    entries.push({ path: `/guide/${slug}`, lastmod });
  }
  return entries;
}

export async function GET() {
  // Never emit indexable URLs on Vercel Preview deployments
  const xml =
    process.env.VERCEL_ENV === 'preview'
      ? generateSitemapXml([])
      : generateSitemapXml(loadAllPages(), OFFICIAL_SITE_ORIGIN, buildPreservedGuideSitemapEntries());

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
