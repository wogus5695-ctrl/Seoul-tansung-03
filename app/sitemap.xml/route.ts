import { NextResponse } from 'next/server';
import { loadAllPages } from '../../lib/content/page-registry';
import { generateSitemapXml } from '../../lib/seo/indexing-engine';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Never emit indexable URLs on Vercel Preview deployments
  const xml =
    process.env.VERCEL_ENV === 'preview'
      ? generateSitemapXml([])
      : generateSitemapXml(loadAllPages());

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
