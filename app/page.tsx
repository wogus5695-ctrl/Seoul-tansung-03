import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getPageByPath, loadAllPages } from '../lib/content/page-registry';
import { buildPageMetadata } from '../lib/seo/meta-engine';
import { resolveLegacyRedirect } from '../lib/routing/legacy-migration';
import { PageShell } from '../components/v2/PageShell';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams?: Promise<{ k?: string | string[] }>;
}

export async function generateMetadata({ searchParams }: HomePageProps): Promise<Metadata> {
  const sp = searchParams ? await searchParams : undefined;
  const kParam = Array.isArray(sp?.k) ? sp?.k[0] : sp?.k;
  if (kParam && kParam.trim().length > 0) {
    return {
      title: '올케어 | 탄성코트 전문 시공',
      robots: { index: false, follow: false },
    };
  }
  const allPages = loadAllPages();
  const homePage = getPageByPath('/', { pages: allPages });
  if (!homePage) {
    return {
      title: '올케어 | 탄성코트 전문 시공',
      robots: { index: false, follow: false },
    };
  }
  return buildPageMetadata(homePage);
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const allPages = loadAllPages();
  const sp = searchParams ? await searchParams : undefined;
  const kParam = Array.isArray(sp?.k) ? sp?.k[0] : sp?.k;

  if (kParam && kParam.trim().length > 0) {
    const legacyRes = resolveLegacyRedirect({ pathname: '/', kParam, allPages });
    if (legacyRes.action === 'REDIRECT_301') {
      permanentRedirect(legacyRes.targetPath);
    }
    // Never silently return unrelated Home HTTP 200 for unmapped/deferred ?k= legacy URLs
    notFound();
  }

  const homePage = getPageByPath('/', { pages: allPages });

  if (!homePage) {
    notFound();
  }

  return <PageShell page={homePage} allPages={allPages} />;
}
