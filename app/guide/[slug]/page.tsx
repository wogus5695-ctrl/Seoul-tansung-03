import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../../content/site/site.config';
import { isLocalPreviewEnabled } from '../../../lib/content/page-registry';
import { getAllGuideSlugs, getAnyGuideBySlug } from '../../../lib/legacy/keyword-guides-data';
import { V2CtaButtons } from '../../../components/v2/common/V2CtaButtons';

export const dynamic = 'force-dynamic';

interface GuideDetailProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllGuideSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: GuideDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getAnyGuideBySlug(slug, OFFICIAL_SITE_ORIGIN);
  if (!guide) {
    return {
      title: '가이드를 찾을 수 없습니다 | 올케어',
      robots: { index: false, follow: false },
    };
  }
  const canonicalUrl = `${OFFICIAL_SITE_ORIGIN}/guide/${guide.slug}`;
  const allowIndex = !isLocalPreviewEnabled();

  return {
    title: guide.title,
    description: guide.description,
    robots: allowIndex ? { index: true, follow: true } : { index: false, follow: false },
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: guide.title,
      description: guide.description,
      url: canonicalUrl,
      type: 'article',
      publishedTime: guide.publishedAt,
      siteName: SITE_CONFIG_V2.brandName,
      locale: 'ko_KR',
      images: [
        {
          url: `${OFFICIAL_SITE_ORIGIN}/images/allcare/og-thumbnail.jpg`,
          width: 1200,
          height: 630,
          alt: `${SITE_CONFIG_V2.brandName} ${guide.h1}`,
        },
      ],
    },
  };
}

export default async function LegacyGuideDetailPage({ params }: GuideDetailProps) {
  const { slug } = await params;
  const guide = getAnyGuideBySlug(slug, OFFICIAL_SITE_ORIGIN);
  if (!guide) {
    notFound();
  }

  const canonicalUrl = `${OFFICIAL_SITE_ORIGIN}/guide/${guide.slug}`;

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.h1,
    description: guide.description,
    datePublished: guide.publishedAt,
    dateModified: guide.publishedAt,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG_V2.brandName,
      legalName: SITE_CONFIG_V2.businessName,
      url: `${OFFICIAL_SITE_ORIGIN}/`,
      telephone: SITE_CONFIG_V2.phone,
      sameAs: SITE_CONFIG_V2.kakaoConsultUrl ? [SITE_CONFIG_V2.kakaoConsultUrl] : undefined,
    },
  };

  return (
    <main className="flex-1 bg-[#FAF8F5] text-[#1F241E] py-10 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <article className="v2-container max-w-[840px] space-y-10 text-left">
        <nav aria-label="Breadcrumb" className="text-xs text-[#6F6A61]">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/" className="hover:text-[#3F4A38]">홈</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href="/guide" className="hover:text-[#3F4A38]">시공 가이드</Link></li>
            <li aria-hidden="true">/</li>
            <li className="text-[#1F241E] font-semibold">{guide.h1}</li>
          </ol>
        </nav>

        <header className="space-y-4 border-b border-[#E2DBD0] pb-8">
          <span className="inline-flex px-3 py-1 rounded-full bg-white border border-[#E2DBD0] text-xs font-semibold text-[#3F4A38]">
            {guide.category}
          </span>
          <h1 className="text-[26px] sm:text-[36px] font-bold tracking-tight leading-[1.24] text-[#1F241E] break-keep">
            {guide.h1}
          </h1>
          <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-[1.72] break-keep">
            {guide.intro}
          </p>
        </header>

        <div className="space-y-8">
          {guide.sections.map((sec, idx) => (
            <section key={idx} className="space-y-3">
              <h2 className="text-[20px] sm:text-[23px] font-bold text-[#1F241E] leading-snug break-keep">
                {sec.h2}
              </h2>
              <div className="space-y-3 text-[15px] sm:text-[16px] text-[#4A463F] leading-[1.78] break-keep">
                {sec.paragraphs.map((p, pIdx) => (
                  <p key={pIdx}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="rounded-2xl border border-[#E2DBD0] bg-white p-6 sm:p-8 space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#1F241E]">{guide.checklistTitle}</h2>
          <ul className="space-y-2 text-[15px] text-[#4A463F] list-disc pl-5">
            {guide.checklistItems.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF] p-6 space-y-2">
          <h2 className="text-base font-bold text-[#1F241E]">{guide.limitationTitle}</h2>
          <p className="text-sm text-[#57524A] leading-relaxed break-keep">{guide.limitationNote}</p>
        </section>

        <section className="rounded-2xl border border-[#E2DBD0] bg-[#283024] text-white p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold">우리 집 벽면 상태 확인 및 시공 상담</h2>
          <p className="text-sm text-white/85 leading-relaxed">
            베란다·세탁실 벽면 사진을 보내주시면 필요한 작업 범위와 시공 기준을 안내해 드립니다.
          </p>
          <V2CtaButtons
            location={`legacy-guide:${guide.slug}`}
            measurementCtx={{
              pageId: `legacy-guide-${guide.slug}`,
              pageType: 'GUIDE',
              path: `/guide/${guide.slug}`,
            }}
          />
        </section>

        {guide.relatedLinks.length > 0 && (
          <section className="space-y-3 pt-4 border-t border-[#E2DBD0]">
            <h2 className="text-base font-bold text-[#1F241E]">관련 안내</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {guide.relatedLinks.map((lnk, i) => (
                <Link
                  key={i}
                  href={lnk.href}
                  className="block rounded-xl border border-[#E2DBD0] bg-white p-4 hover:border-[#3F4A38] transition-colors space-y-1"
                >
                  <div className="text-sm font-bold text-[#1F241E]">{lnk.title}</div>
                  <div className="text-xs text-[#6F6A61]">{lnk.desc}</div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}
