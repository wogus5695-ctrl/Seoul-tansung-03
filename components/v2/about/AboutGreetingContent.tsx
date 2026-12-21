import React from 'react';
import Link from 'next/link';
import { HeroSectionData, PageDocument, RichTextSectionData } from '../../../lib/types/v2';
import { SITE_CONFIG_V2 } from '../../../content/site/site.config';

interface AboutGreetingContentProps {
  readonly page: PageDocument;
}

const ABOUT_SERVICE_LINKS = [
  { label: '탄성코트 시공 안내', href: '/services/elastic-coating' },
  { label: '베란다 탄성코트 시공 안내', href: '/services/balcony' },
  { label: '탄성코트 재시공 안내', href: '/services/recoating' },
] as const;

export function AboutGreetingContent({ page }: AboutGreetingContentProps) {
  const heroSection = page.sections.find(
    (s): s is HeroSectionData => s.type === 'hero' && s.id === 'about-hero'
  );
  const introSection = page.sections.find(
    (s): s is RichTextSectionData => s.type === 'rich_text' && s.id === 'about-intro'
  );
  const goodWorkSection = page.sections.find(
    (s): s is RichTextSectionData => s.type === 'rich_text' && s.id === 'about-good-work'
  );
  const promiseSection = page.sections.find(
    (s): s is RichTextSectionData => s.type === 'rich_text' && s.id === 'about-promise'
  );
  const closingSection = page.sections.find(
    (s): s is RichTextSectionData => s.type === 'rich_text' && s.id === 'about-closing'
  );

  const greetingLines = (heroSection?.subtitle || '').split('\n').filter(Boolean);

  return (
    <div className="w-full bg-white border-b border-[#E2DBD0]">
      <article className="mx-auto w-full max-w-[800px] px-5 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-20 text-left">
        {/* 03. 페이지 제목 영역 */}
        <header className="space-y-3">
          {heroSection?.eyebrow && (
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
              {heroSection.eyebrow}
            </p>
          )}
          <h1 className="v2-heading-hero text-[#1F241E]">{page.h1}</h1>
        </header>

        {/* 04. 브랜드 인사말 강조 박스 (H1 아님) */}
        {greetingLines.length > 0 && (
          <div className="mt-8 sm:mt-10 rounded-r-xl rounded-l-xs bg-[#E9EFE5] border-l-4 border-[#3F4A38] px-5 py-5 sm:px-8 sm:py-7">
            <p className="text-[22px] sm:text-[28px] lg:text-[30px] font-bold leading-[1.45] tracking-[-0.02em] text-[#1F241E] break-keep">
              {greetingLines.map((line, idx) => (
                <React.Fragment key={idx}>
                  {idx === greetingLines.length - 1 && line.includes('올케어') ? (
                    <>
                      {line.split('올케어')[0]}
                      <span className="text-[#3F4A38]">올케어</span>
                      {line.split('올케어').slice(1).join('올케어')}
                    </>
                  ) : (
                    line
                  )}
                  {idx < greetingLines.length - 1 && <br />}
                </React.Fragment>
              ))}
            </p>
          </div>
        )}

        {/* 05. 브랜드 소개 원고 */}
        {introSection && introSection.paragraphs.length > 0 && (
          <div className="mt-8 sm:mt-10 space-y-5 sm:space-y-6 text-[16px] sm:text-[17px] leading-[1.85] text-[#2F332D] break-keep">
            {introSection.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        )}

        {/* 06. 올케어가 생각하는 좋은 시공 */}
        {goodWorkSection && (
          <section
            id={goodWorkSection.id}
            aria-labelledby={`${goodWorkSection.id}-heading`}
            className="mt-12 sm:mt-14 space-y-6"
          >
            <div className="relative border-b border-[#E2DBD0] pb-3">
              <h2
                id={`${goodWorkSection.id}-heading`}
                className="text-[20px] sm:text-[23px] font-bold tracking-[-0.02em] text-[#1F241E]"
              >
                {goodWorkSection.heading}
              </h2>
              <span
                aria-hidden="true"
                className="absolute left-0 -bottom-px h-[2px] w-12 bg-[#3F4A38]"
              />
            </div>
            <div className="space-y-5 sm:space-y-6 text-[16px] sm:text-[17px] leading-[1.85] text-[#2F332D] break-keep">
              {goodWorkSection.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </section>
        )}

        {/* 07. 고객님께 드리는 약속 */}
        {promiseSection && (
          <section
            id={promiseSection.id}
            aria-labelledby={`${promiseSection.id}-heading`}
            className="mt-12 sm:mt-14 space-y-6"
          >
            <div className="relative border-b border-[#E2DBD0] pb-3">
              <h2
                id={`${promiseSection.id}-heading`}
                className="text-[20px] sm:text-[23px] font-bold tracking-[-0.02em] text-[#1F241E]"
              >
                {promiseSection.heading}
              </h2>
              <span
                aria-hidden="true"
                className="absolute left-0 -bottom-px h-[2px] w-12 bg-[#3F4A38]"
              />
            </div>
            <div className="space-y-5 sm:space-y-6 text-[16px] sm:text-[17px] leading-[1.85] text-[#2F332D] break-keep">
              {promiseSection.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </section>
        )}

        {/* 08. 마무리 인사 & 09. 서명형 텍스트 */}
        {closingSection && (
          <div className="mt-12 sm:mt-14 pt-8 border-t border-[#E2DBD0] space-y-5 sm:space-y-6 text-[16px] sm:text-[17px] leading-[1.85] text-[#2F332D] break-keep">
            {closingSection.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
            {closingSection.heading && (
              <p className="pt-4 sm:pt-6 text-right text-[16px] sm:text-[17px] font-bold tracking-tight text-[#1F241E]">
                {closingSection.heading}
              </p>
            )}
          </div>
        )}

        {/* 10. 주요 시공서비스 텍스트 링크 */}
        <section
          id="about-services"
          aria-labelledby="about-services-heading"
          className="mt-14 sm:mt-16 pt-9 border-t border-[#E2DBD0] space-y-4"
        >
          <div className="space-y-1.5">
            <h2
              id="about-services-heading"
              className="text-[18px] sm:text-[20px] font-bold tracking-[-0.02em] text-[#1F241E]"
            >
              올케어 주요 시공서비스
            </h2>
            <p className="text-sm sm:text-[15px] text-[#57524A] leading-relaxed">
              우리 집에 필요한 탄성코트 시공서비스를 확인해 보세요.
            </p>
          </div>
          <ul className="flex flex-col sm:flex-row sm:flex-wrap gap-y-2.5 sm:gap-x-7 pt-1">
            {ABOUT_SERVICE_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 text-[15px] sm:text-base font-semibold text-[#3F4A38] hover:text-[#1F241E] underline underline-offset-4 decoration-[#CCC3B4] hover:decoration-[#3F4A38] transition-colors"
                >
                  <span>{item.label}</span>
                  <span aria-hidden="true" className="text-xs">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* 11. 사업자 및 상담 정보 */}
        <section
          id="about-business-info"
          aria-labelledby="about-business-info-heading"
          className="mt-12 sm:mt-14 pt-8 border-t border-[#E2DBD0] space-y-4"
        >
          <h2
            id="about-business-info-heading"
            className="text-[17px] sm:text-[19px] font-bold tracking-[-0.02em] text-[#1F241E]"
          >
            사업자 및 상담 정보
          </h2>
          <dl className="divide-y divide-[#EFEAE1] border-t border-b border-[#EFEAE1] text-sm sm:text-[15px]">
            <div className="py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
              <dt className="w-32 shrink-0 font-semibold text-[#57524A]">상호명</dt>
              <dd className="text-[#1F241E]">
                {SITE_CONFIG_V2.businessName} ({SITE_CONFIG_V2.brandNameEn})
              </dd>
            </div>
            {SITE_CONFIG_V2.representativeName && (
              <div className="py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                <dt className="w-32 shrink-0 font-semibold text-[#57524A]">대표자</dt>
                <dd className="text-[#1F241E]">{SITE_CONFIG_V2.representativeName}</dd>
              </div>
            )}
            {SITE_CONFIG_V2.businessNumber && (
              <div className="py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                <dt className="w-32 shrink-0 font-semibold text-[#57524A]">사업자등록번호</dt>
                <dd className="text-[#1F241E]">{SITE_CONFIG_V2.businessNumber}</dd>
              </div>
            )}
            {SITE_CONFIG_V2.phone && (
              <div className="py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                <dt className="w-32 shrink-0 font-semibold text-[#57524A]">전화 상담</dt>
                <dd className="text-[#1F241E]">
                  <a
                    href={SITE_CONFIG_V2.phoneHref || `tel:${SITE_CONFIG_V2.phone}`}
                    className="font-semibold text-[#3F4A38] hover:underline underline-offset-4"
                  >
                    {SITE_CONFIG_V2.phone}
                  </a>
                </dd>
              </div>
            )}
            {SITE_CONFIG_V2.kakaoConsultUrl && (
              <div className="py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                <dt className="w-32 shrink-0 font-semibold text-[#57524A]">카카오톡 상담</dt>
                <dd className="text-[#1F241E]">
                  <a
                    href={SITE_CONFIG_V2.kakaoConsultUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#3F4A38] hover:underline underline-offset-4"
                  >
                    공식 카카오톡 채널 상담 지원
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </section>
      </article>
    </div>
  );
}
