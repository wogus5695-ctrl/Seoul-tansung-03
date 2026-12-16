import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPageByPath, loadAllPages } from '../lib/content/page-registry';
import { buildPageMetadata } from '../lib/seo/meta-engine';
import { PageShell } from '../components/v2/PageShell';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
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

export default async function HomePage() {
  const allPages = loadAllPages();
  const homePage = getPageByPath('/', { pages: allPages });

  if (!homePage) {
    notFound();
  }

  return <PageShell page={homePage} allPages={allPages} />;
}
