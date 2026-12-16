import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getPageByPath,
  isLocalPreviewEnabled,
  isPageAccessible,
  loadAllPages,
} from '../../lib/content/page-registry';
import { buildPageMetadata } from '../../lib/seo/meta-engine';
import { PageShell } from '../../components/v2/PageShell';

interface CatchAllProps {
  params: Promise<{ slug: string[] }>;
}

export const dynamicParams = true;

export async function generateStaticParams() {
  const allPages = loadAllPages();
  const allowPreview = isLocalPreviewEnabled();

  return allPages
    .filter((p) => p.path !== '/' && isPageAccessible(p, allowPreview))
    .map((p) => ({
      slug: p.path.replace(/^\/+/, '').split('/'),
    }));
}

export async function generateMetadata({ params }: CatchAllProps): Promise<Metadata> {
  const { slug } = await params;
  const targetPath = `/${slug.join('/')}`;
  const page = getPageByPath(targetPath);

  if (!page) {
    return {
      title: '페이지를 찾을 수 없습니다 | 올케어',
      robots: { index: false, follow: false },
    };
  }

  return buildPageMetadata(page);
}

export default async function DynamicV2Page({ params }: CatchAllProps) {
  const { slug } = await params;
  const targetPath = `/${slug.join('/')}`;
  const allPages = loadAllPages();
  const page = getPageByPath(targetPath, { pages: allPages });

  if (!page) {
    notFound();
  }

  return <PageShell page={page} allPages={allPages} />;
}
