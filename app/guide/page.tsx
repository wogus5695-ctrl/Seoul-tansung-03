import type { Metadata } from 'next';
import Link from 'next/link';
import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../content/site/site.config';
import { isLocalPreviewEnabled } from '../../lib/content/page-registry';
import { GUIDE_ARTICLES } from '../../lib/legacy/guides-data';
import { KEYWORD_GUIDES } from '../../lib/legacy/keyword-guides-data';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  const allowIndex = !isLocalPreviewEnabled();
  return {
    title: '탄성코트 시공 가이드 아카이브 | 올케어',
    description:
      '베란다 탄성코트 시공 전 기존 도막 점검, 재시공 기준, 견적 범위 및 보양 체크리스트를 정리한 올케어 시공 가이드 목록입니다.',
    robots: allowIndex ? { index: true, follow: true } : { index: false, follow: false },
    alternates: { canonical: `${OFFICIAL_SITE_ORIGIN}/guide` },
    openGraph: {
      title: '탄성코트 시공 가이드 아카이브 | 올케어',
      description:
        '베란다 탄성코트 시공 전 기존 도막 점검, 재시공 기준, 견적 범위 및 보양 체크리스트를 정리한 올케어 시공 가이드 목록입니다.',
      url: `${OFFICIAL_SITE_ORIGIN}/guide`,
      siteName: SITE_CONFIG_V2.brandName,
      locale: 'ko_KR',
    },
  };
}

export default function LegacyGuideIndexPage() {
  return (
    <main className="flex-1 bg-[#FAF8F5] text-[#1F241E] py-12 sm:py-16">
      <div className="v2-container max-w-[1040px] space-y-12 text-left">
        <header className="space-y-3 border-b border-[#E2DBD0] pb-8">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
            ALLCARE GUIDE ARCHIVE
          </p>
          <h1 className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep">
            올케어 탄성코트 시공 가이드
          </h1>
          <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed max-w-2xl break-keep">
            기존 도막 점검, 바탕면 보수, 견적 기준 및 지역별 현장 점검 포인트를 정리한 안내 문서입니다.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-[20px] sm:text-[24px] font-bold text-[#1F241E]">핵심 시공 가이드</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GUIDE_ARTICLES.map((g) => (
              <Link
                key={g.slug}
                href={`/guide/${g.slug}`}
                className="block rounded-2xl border border-[#E2DBD0] bg-white p-6 hover:border-[#3F4A38] transition-colors space-y-2"
              >
                <span className="text-xs font-semibold text-[#5A6550]">{g.category}</span>
                <h3 className="text-lg font-bold text-[#1F241E] leading-snug break-keep">{g.h1}</h3>
                <p className="text-sm text-[#57524A] leading-relaxed line-clamp-2">{g.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-[20px] sm:text-[24px] font-bold text-[#1F241E]">지역·주제별 시공 점검 가이드</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {KEYWORD_GUIDES.map((g) => (
              <Link
                key={g.slug}
                href={`/guide/${g.slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E2DBD0] bg-white px-5 py-4 hover:border-[#3F4A38] transition-colors"
              >
                <span className="text-[15px] font-semibold text-[#1F241E] break-keep">{g.h1}</span>
                <span aria-hidden="true" className="text-[#5A6550] shrink-0">→</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
