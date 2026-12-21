import React from 'react';
import Link from 'next/link';
import { PageDocument } from '../../lib/types/v2';
import { buildBreadcrumbs, getRelatedRegionLinks } from '../../lib/routing/link-engine';
import { buildPageJsonLd } from '../../lib/seo/schema-engine';
import { isLocalPreviewEnabled, isVercelPreviewEnabled } from '../../lib/content/page-registry';
import { V2Breadcrumbs } from './common/V2Breadcrumbs';
import { V2TrackingBridge } from './common/V2TrackingBridge';
import { V2SectionRenderer } from './sections/V2SectionRenderer';
import { AboutGreetingContent } from './about/AboutGreetingContent';

interface PageShellProps {
  readonly page: PageDocument;
  readonly allPages: readonly PageDocument[];
}

export function PageShell({ page, allPages }: PageShellProps) {
  const includeUnpublished = isLocalPreviewEnabled();
  const breadcrumbs = buildBreadcrumbs(page, allPages, includeUnpublished);
  const jsonLd = buildPageJsonLd({ page, breadcrumbs });
  const relatedRegions = getRelatedRegionLinks({ page, pages: allPages, includeUnpublished });

  return (
    <main className="flex-1 flex flex-col">
      {/* M11 Local CTA Event Listener (Zero External Pixels) */}
      <V2TrackingBridge />

      {/* Structured Data (M08) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Preview Banner (Never rendered on PUBLIC production pages) */}
      {page.governance.visibility !== 'PUBLIC' && page.pageType !== 'HOME' && (
        <div className="w-full bg-[#EFE8DC] border-b border-[#D6C7AF] px-4 py-2 text-center text-xs text-[#3E443B]">
          {isVercelPreviewEnabled() ? (
            <>
              <strong>V2 검수용 프리뷰</strong> · 검색 색인 차단(noindex) · 운영 미반영 초안
            </>
          ) : (
            <>
              <strong>로컬 초안 미리보기</strong> · 상태: {page.governance.editorialStatus} / {page.governance.visibility} / {page.governance.indexPolicy} (운영 Sitemap 제외)
            </>
          )}
        </div>
      )}

      {/* Breadcrumbs */}
      <V2Breadcrumbs items={breadcrumbs} />

      {/* Modular Sections (M03) — Dedicated editorial greeting layout for /about */}
      {page.pageType === 'ABOUT' ? (
        <>
          <AboutGreetingContent page={page} />
          <V2SectionRenderer
            page={{ ...page, sections: page.sections.filter((s) => s.type === 'cta') }}
            allPages={allPages}
            includeUnpublished={includeUnpublished}
          />
        </>
      ) : (
        <V2SectionRenderer page={page} allPages={allPages} includeUnpublished={includeUnpublished} />
      )}

      {/* Related Region Links (M05) */}
      {relatedRegions.length > 0 && (
        <section aria-label="관련 지역 안내" className="w-full py-8 bg-[#FAF8F5] border-t border-[#E7D9C1]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-3 text-left">
            <h2 className="text-sm font-bold text-[#3E443B]">관련 지역 시공 안내</h2>
            <div className="flex flex-wrap gap-2">
              {relatedRegions.map((link) => (
                <Link
                  key={link.pageId}
                  href={link.href}
                  className="px-3 py-1.5 rounded-md bg-white border border-[#E7D9C1] text-xs font-medium text-[#3E443B] hover:border-[#4F5844]"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
