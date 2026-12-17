import { NextResponse } from 'next/server';
import { OFFICIAL_SITE_ORIGIN } from '../../content/site/site.config';
import { loadAllPages } from '../../lib/content/page-registry';
import { resolveLegacyRedirect } from '../../lib/routing/legacy-migration';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const allPages = loadAllPages();
  const res = resolveLegacyRedirect({ pathname: '/sitemap-gyeonggi', allPages });
  if (res.action === 'REDIRECT_301') {
    const base = request.url.includes('localhost') ? new URL(request.url).origin : OFFICIAL_SITE_ORIGIN;
    return NextResponse.redirect(new URL(res.targetPath, base), 301);
  }
  return new NextResponse('Not Found', {
    status: 404,
    headers: { 'X-Robots-Tag': 'noindex, nofollow' },
  });
}
