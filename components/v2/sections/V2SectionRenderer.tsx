import React from 'react';
import Link from 'next/link';
import {
  CaseRecord,
  ContentSection,
  MediaAsset,
  MeasurementContext,
  PageDocument,
  RegionDefinition,
  ServiceDefinition,
} from '../../../lib/types/v2';
import { MEDIA_REGISTRY } from '../../../content/media/media.registry';
import { SERVICE_REGISTRY } from '../../../content/services/services.registry';
import { REGION_REGISTRY } from '../../../content/regions/regions.registry';
import { CASE_REGISTRY } from '../../../content/cases/cases.registry';
import { getApprovedMediaAsset } from '../../../lib/content/image-engine';
import { getRegionalCrossLinks, getServiceCards } from '../../../lib/routing/link-engine';
import { resolveRegionalTemplateSections } from '../../../content/shared/regional-page-templates';
import { isPageAccessible } from '../../../lib/content/page-registry';
import { resolveCasesForPage } from '../../../lib/content/case-engine';
import { isLocalPreviewEnabled } from '../../../lib/content/page-registry';
import { V2CtaButtons } from '../common/V2CtaButtons';
import { HomeBeforeAfterShowcase, ShowcaseSlideItem } from '../home/HomeBeforeAfterShowcase';
import { SITE_CONFIG_V2 } from '../../../content/site/site.config';
import { buildCtaDataAttributes } from '../../../lib/measurement/tracking-hooks';

interface V2SectionRendererProps {
  readonly page: PageDocument;
  readonly allPages: readonly PageDocument[];
  readonly media?: readonly MediaAsset[];
  readonly services?: readonly ServiceDefinition[];
  readonly regions?: readonly RegionDefinition[];
  readonly cases?: readonly CaseRecord[];
  readonly includeUnpublished?: boolean;
}

export function V2SectionRenderer({
  page,
  allPages,
  media = MEDIA_REGISTRY,
  services = SERVICE_REGISTRY,
  regions = REGION_REGISTRY,
  cases = CASE_REGISTRY,
  includeUnpublished = isLocalPreviewEnabled(),
}: V2SectionRendererProps) {
  const measurementCtx: MeasurementContext = {
    pageId: page.pageId,
    pageType: page.pageType,
    path: page.path,
    regionId: page.regionId,
    serviceIds: page.serviceIds,
  };

  const resolvedSections = resolveRegionalTemplateSections(page, allPages, includeUnpublished);

  return (
    <div className="flex flex-col">
      {resolvedSections.map((section: ContentSection) => {
        switch (section.type) {
          case 'hero': {
            const heroImg = getApprovedMediaAsset(section.imageId, media);
            if (section.variant === 'regional_centered') {
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="relative overflow-hidden w-full py-14 sm:py-20 lg:py-24 bg-[#283024] text-white border-b border-[#3F4A38]"
                >
                  {heroImg && (
                    <>
                      <img
                        src={heroImg.filePath}
                        alt=""
                        aria-hidden="true"
                        width={heroImg.width}
                        height={heroImg.height}
                        fetchPriority="high"
                        loading="eager"
                        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          backgroundImage:
                            'linear-gradient(180deg, rgba(31,38,28,0.80) 0%, rgba(40,48,36,0.86) 52%, rgba(29,36,26,0.84) 100%)',
                        }}
                      />
                    </>
                  )}
                  <div className="relative z-10 v2-container max-w-[960px] text-center space-y-5 sm:space-y-6">
                    {section.eyebrow && (
                      <p className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-white/12 backdrop-blur-xs border border-white/25 text-xs sm:text-[13px] font-semibold text-[#DCE6D3] tracking-wide">
                        {section.eyebrow}
                      </p>
                    )}
                    <h1
                      id={`${section.id}-heading`}
                      className="text-[30px] sm:text-[42px] lg:text-[48px] font-bold text-white tracking-tight leading-[1.2] break-keep"
                    >
                      {section.heading || page.h1}
                    </h1>
                    <p className="text-[15px] sm:text-[18px] text-[#E6E1D8] leading-[1.65] max-w-2xl mx-auto break-keep">
                      {section.subtitle}
                    </p>
                    {section.showCta !== false && (
                      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                        {SITE_CONFIG_V2.phone && (
                          <a
                            href={SITE_CONFIG_V2.phoneHref || `tel:${SITE_CONFIG_V2.phone}`}
                            {...buildCtaDataAttributes(measurementCtx, 'phone', `hero:${section.id}`)}
                            className="inline-flex items-center justify-center rounded-full bg-white text-[#1F241E] font-bold px-6 py-3.5 text-sm sm:text-[15px] hover:bg-[#F6F4EF] transition-colors shadow-sm"
                          >
                            전화 상담 ({SITE_CONFIG_V2.phone})
                          </a>
                        )}
                        {SITE_CONFIG_V2.kakaoConsultUrl && (
                          <a
                            href={SITE_CONFIG_V2.kakaoConsultUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            {...buildCtaDataAttributes(measurementCtx, 'kakao', `hero:${section.id}`)}
                            className="inline-flex items-center justify-center rounded-full bg-white/12 backdrop-blur-xs border border-white/35 text-white font-semibold px-6 py-3.5 text-sm sm:text-[15px] hover:bg-white/22 transition-colors"
                          >
                            {section.primaryCtaLabel || '카카오톡 사진 상담'}
                          </a>
                        )}
                      </div>
                    )}
                    {heroImg && (
                      <p className="pt-1 text-[11px] text-white/65">
                        ※ 배경 사진은 올케어 일반 시공 참고 이미지입니다.
                      </p>
                    )}
                  </div>
                </section>
              );
            }
            const hasImageSlot = Boolean(section.imageId);
            if (section.variant === 'fullwidth' && heroImg) {
              const headingLines = (section.heading || page.h1).split('\n');
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="relative w-full min-h-[70vh] sm:min-h-[78vh] lg:min-h-[84vh] flex items-end lg:items-center overflow-hidden bg-[#1F241E] pt-16"
                >
                  <img
                    src={heroImg.filePath}
                    alt={section.imageAlt || heroImg.defaultAlt}
                    width={heroImg.width}
                    height={heroImg.height}
                    fetchPriority="high"
                    loading="eager"
                    className="absolute inset-0 w-full h-full object-cover object-center"
                  />
                  {/* Balanced editorial scrim: preserves bright completed balcony while ensuring high text contrast */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#1A2018]/80 via-[#1A2018]/45 to-[#1A2018]/20 lg:bg-gradient-to-r lg:from-[#1A2018]/80 lg:via-[#1A2018]/45 lg:to-transparent"
                  />

                  <div className="relative z-10 v2-container max-w-[1240px] py-14 sm:py-20 lg:py-24">
                    <div className="max-w-2xl space-y-5 sm:space-y-6 text-left">
                      {section.eyebrow && (
                        <p className="inline-flex items-center px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-xs sm:text-[13px] font-semibold text-white tracking-wide">
                          {section.eyebrow}
                        </p>
                      )}
                      <h1
                        id={`${section.id}-heading`}
                        className="text-[34px] sm:text-[48px] lg:text-[58px] font-bold text-white tracking-tight leading-[1.16] break-keep"
                      >
                        {headingLines.map((line, i) => (
                          <React.Fragment key={i}>
                            {line}
                            {i < headingLines.length - 1 && <br />}
                          </React.Fragment>
                        ))}
                      </h1>
                      {section.paragraphs && section.paragraphs.length > 0 ? (
                        <div className="space-y-2 text-[15px] sm:text-[18px] text-white/90 leading-[1.65] max-w-xl break-keep">
                          {section.paragraphs.map((p, idx) => (
                            <p key={idx}>{p}</p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[15px] sm:text-[18px] text-white/90 leading-[1.65] max-w-xl break-keep">
                          {section.subtitle}
                        </p>
                      )}
                      {section.showCta && (
                        <div className="pt-2 flex flex-wrap items-center gap-3">
                          {SITE_CONFIG_V2.kakaoConsultUrl && (
                            <a
                              href={SITE_CONFIG_V2.kakaoConsultUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              {...buildCtaDataAttributes(measurementCtx, 'kakao', `hero:${section.id}`)}
                              className="inline-flex items-center justify-center rounded-full bg-white text-[#1F241E] font-bold px-6 py-3.5 text-sm sm:text-[15px] hover:bg-[#F6F4EF] transition-colors shadow-sm"
                            >
                              {section.primaryCtaLabel || '사진으로 시공 상담'}
                            </a>
                          )}
                          {section.secondaryLinkLabel && section.secondaryLinkHref && (
                            <a
                              href={section.secondaryLinkHref}
                              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/40 text-white font-semibold px-6 py-3.5 text-sm sm:text-[15px] hover:bg-white/25 transition-colors"
                            >
                              <span>{section.secondaryLinkLabel}</span>
                              {!section.secondaryLinkLabel.includes('↓') && <span aria-hidden="true">↓</span>}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            }
            if (section.variant === 'service_portfolio' && heroImg) {
              const headingLines = (section.heading || page.h1).split('\n');
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-10 sm:py-16 lg:py-22 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                    <div className="lg:col-span-5 space-y-5 text-left">
                      {section.eyebrow && (
                        <p className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#E2DBD0] text-xs font-semibold text-[#3F4A38] tracking-wide">
                          {section.eyebrow}
                        </p>
                      )}
                      <h1
                        id={`${section.id}-heading`}
                        className="text-[32px] sm:text-[44px] lg:text-[50px] font-bold text-[#1F241E] tracking-tight leading-[1.18] break-keep"
                      >
                        {headingLines.map((line, i) => (
                          <React.Fragment key={i}>
                            {line}
                            {i < headingLines.length - 1 && <br />}
                          </React.Fragment>
                        ))}
                      </h1>
                      {section.paragraphs && section.paragraphs.length > 0 ? (
                        <div className="space-y-2.5 text-[15px] sm:text-[17px] text-[#57524A] leading-[1.68] break-keep">
                          {section.paragraphs.map((p, idx) => (
                            <p key={idx}>{p}</p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-[1.68] break-keep">
                          {section.subtitle}
                        </p>
                      )}
                      {section.showCta && (
                        <div className="pt-2 flex flex-wrap items-center gap-2.5">
                          {SITE_CONFIG_V2.kakaoConsultUrl && (
                            <a
                              href={SITE_CONFIG_V2.kakaoConsultUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              {...buildCtaDataAttributes(measurementCtx, 'kakao', `hero:${section.id}`)}
                              className="inline-flex items-center justify-center rounded-full bg-[#283024] text-white font-bold px-6 py-3 text-sm hover:bg-[#3F4A38] transition-colors"
                            >
                              {section.primaryCtaLabel || '카카오톡 사진 상담'}
                            </a>
                          )}
                          {SITE_CONFIG_V2.phone && (
                            <a
                              href={SITE_CONFIG_V2.phoneHref || `tel:${SITE_CONFIG_V2.phone}`}
                              {...buildCtaDataAttributes(measurementCtx, 'phone', `hero:${section.id}`)}
                              className="inline-flex items-center justify-center rounded-full border border-[#CFC7B8] bg-white text-[#1F241E] font-semibold px-5 py-3 text-sm hover:border-[#3F4A38] transition-colors"
                            >
                              전화 상담
                            </a>
                          )}
                          {section.secondaryLinkLabel && section.secondaryLinkHref && (
                            <a
                              href={section.secondaryLinkHref}
                              className="inline-flex items-center gap-1 text-sm font-semibold text-[#3F4A38] hover:underline px-2 py-2"
                            >
                              <span>{section.secondaryLinkLabel}</span>
                              {!section.secondaryLinkLabel.includes('↓') && <span aria-hidden="true">↓</span>}
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-7">
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#EAE5DC]">
                        <img
                          src={heroImg.filePath}
                          alt={section.imageAlt || heroImg.defaultAlt}
                          width={heroImg.width}
                          height={heroImg.height}
                          fetchPriority="high"
                          loading="eager"
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                      {section.imageCaption && (
                        <p className="mt-2.5 text-xs text-[#787268] leading-relaxed text-left">
                          {section.imageCaption}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              );
            }
            if (!hasImageSlot) {
              const headingLines = (section.heading || page.h1).split('\n');
              return (
                <section
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-8 sm:py-11 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-3xl space-y-3 text-left">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h1
                      id={`${section.id}-heading`}
                      className="v2-heading-hero text-[#1F241E] break-keep"
                    >
                      {headingLines.map((line, i) => (
                        <React.Fragment key={i}>
                          {line}
                          {i < headingLines.length - 1 && <br />}
                        </React.Fragment>
                      ))}
                    </h1>
                    {section.paragraphs && section.paragraphs.length > 0 ? (
                      <div className="space-y-2.5 v2-body text-[#57524A] max-w-2xl break-keep">
                        {section.paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    ) : (
                      <p className="v2-body text-[#57524A] max-w-2xl">
                        {section.subtitle}
                      </p>
                    )}
                    {section.showCta && (
                      <div className="pt-2 hidden md:flex flex-wrap items-center gap-3">
                        <V2CtaButtons location={`hero:${section.id}`} measurementCtx={measurementCtx} />
                      </div>
                    )}
                  </div>
                </section>
              );
            }
            return (
              <section
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-7 sm:py-14 lg:py-18 bg-[#F6F4EF] border-b border-[#E2DBD0]"
              >
                <div className="v2-container grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
                  <div className="lg:col-span-6 space-y-4 text-left">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h1
                      id={`${section.id}-heading`}
                      className="v2-heading-hero text-[#1F241E]"
                    >
                      {section.heading || page.h1}
                    </h1>
                    <p className="v2-body text-[#57524A] max-w-xl">
                      {section.subtitle}
                    </p>
                    {section.showCta && (
                      <div className="pt-1 hidden md:flex flex-wrap items-center gap-3">
                        <V2CtaButtons location={`hero:${section.id}`} measurementCtx={measurementCtx} />
                        {section.secondaryLinkLabel && section.secondaryLinkHref && (
                          <a
                            href={section.secondaryLinkHref}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3F4A38] hover:underline px-1 py-2"
                          >
                            <span>{section.secondaryLinkLabel}</span>
                            <span aria-hidden="true">↓</span>
                          </a>
                        )}
                      </div>
                    )}
                    {section.secondaryLinkLabel && section.secondaryLinkHref && (
                      <div className="md:hidden pt-0.5">
                        <a
                          href={section.secondaryLinkHref}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3F4A38] underline underline-offset-4"
                        >
                          <span>{section.secondaryLinkLabel}</span>
                          <span aria-hidden="true">↓</span>
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-6">
                    {heroImg ? (
                      <div className="relative aspect-[16/10] sm:aspect-[4/3] lg:aspect-[5/4] w-full overflow-hidden rounded-lg border border-[#E2DBD0] bg-[#EAE5DC]">
                        <img
                          src={heroImg.filePath}
                          alt={section.imageAlt || heroImg.defaultAlt}
                          width={heroImg.width}
                          height={heroImg.height}
                          fetchPriority="high"
                          loading="eager"
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] w-full rounded-lg border border-dashed border-[#CCC3B4] bg-white flex items-center justify-center text-xs text-[#787268]">
                        대표 시공 사진 준비 중
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          case 'service_cards': {
            const cards = getServiceCards({
              pages: allPages,
              serviceIds: section.serviceIds,
              services,
              media,
              includeUnpublished,
            });

            if (section.variant === 'portfolio') {
              const headingLines = section.heading.split('\n');
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 lg:py-28 bg-white border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-10 sm:space-y-12 text-left">
                    <div className="max-w-2xl space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {headingLines.map((line, i) => (
                          <React.Fragment key={i}>
                            {line}
                            {i < headingLines.length - 1 && <br />}
                          </React.Fragment>
                        ))}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    {cards.length > 0 && (
                      <div
                        className={
                          section.columns === 3
                            ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
                            : 'grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8'
                        }
                      >
                        {cards.map((card) => {
                          const ov = section.cardOverrides?.[card.serviceId];
                          const displayEyebrow = ov?.eyebrow;
                          const displayTitle = ov?.title || card.title;
                          const displayDesc = ov?.description || card.description;
                          const displayCta = ov?.ctaLabel;
                          const overrideImg = ov?.imageId
                            ? getApprovedMediaAsset(ov.imageId, media)
                            : null;
                          const resolvedImg = overrideImg ?? card.image;
                          const resolvedAlt =
                            ov?.imageAlt || overrideImg?.defaultAlt || card.imageAlt;
                          const isThreeCol = section.columns === 3;
                          return (
                            <a
                              key={card.serviceId}
                              href={card.href}
                              className={`group relative block overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#1F241E] ${
                                isThreeCol
                                  ? 'min-h-[380px] sm:min-h-[410px] lg:min-h-[440px] flex flex-col justify-between'
                                  : 'aspect-[4/3] sm:aspect-[16/11]'
                              }`}
                            >
                              {resolvedImg && (
                                <img
                                  src={resolvedImg.filePath}
                                  alt={resolvedAlt}
                                  width={resolvedImg.width}
                                  height={resolvedImg.height}
                                  loading="lazy"
                                  className={
                                    isThreeCol
                                      ? 'absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500'
                                      : 'w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500'
                                  }
                                />
                              )}
                              <div
                                aria-hidden="true"
                                className={
                                  isThreeCol
                                    ? 'absolute inset-0 bg-gradient-to-t from-[#1A2018]/92 via-[#1A2018]/48 to-[#1A2018]/20'
                                    : 'absolute inset-0 bg-gradient-to-t from-[#1A2018]/90 via-[#1A2018]/40 to-transparent'
                                }
                              />
                              {displayEyebrow && (
                                <div className="relative z-10 p-5 sm:p-6">
                                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#1A2018]/65 backdrop-blur-xs border border-white/25 text-[11px] sm:text-xs font-semibold text-[#DCE6D3] tracking-wide">
                                    {displayEyebrow}
                                  </span>
                                </div>
                              )}
                              <div
                                className={
                                  isThreeCol
                                    ? 'relative z-10 mt-auto p-6 sm:p-7 flex flex-col justify-end gap-3'
                                    : 'absolute inset-x-0 bottom-0 p-6 sm:p-8 flex items-end justify-between gap-4'
                                }
                              >
                                <div className="space-y-2">
                                  <h3
                                    className={
                                      isThreeCol
                                        ? 'text-[22px] sm:text-[24px] font-bold text-white tracking-tight break-keep'
                                        : 'text-[22px] sm:text-[26px] font-bold text-white tracking-tight'
                                    }
                                  >
                                    {displayTitle}
                                  </h3>
                                  <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed max-w-md break-keep">
                                    {displayDesc}
                                  </p>
                                  {displayCta && (
                                    <span className="inline-flex items-center pt-1.5 text-xs sm:text-sm font-bold text-[#DCE6D3] group-hover:text-white transition-colors">
                                      {displayCta}
                                    </span>
                                  )}
                                </div>
                                {!displayCta && (
                                  <span
                                    aria-hidden="true"
                                    className="w-11 h-11 rounded-full bg-white/95 text-[#1F241E] flex items-center justify-center text-base font-bold shrink-0 group-hover:bg-[#3F4A38] group-hover:text-white transition-colors"
                                  >
                                    →
                                  </span>
                                )}
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (section.variant === 'banner' && cards.length > 0) {
              const card = cards[0];
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-14 sm:py-20 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px]">
                    <a
                      href={card.href}
                      className="group grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-2xl border border-[#E2DBD0] bg-white hover:border-[#3F4A38] transition-colors"
                    >
                      <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:min-h-[300px] overflow-hidden bg-[#EAE5DC]">
                        {card.image && (
                          <img
                            src={card.image.filePath}
                            alt={card.imageAlt}
                            width={card.image.width}
                            height={card.image.height}
                            loading="lazy"
                            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                          />
                        )}
                      </div>
                      <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center space-y-4 text-left">
                        <h2
                          id={`${section.id}-heading`}
                          className="text-xs font-semibold tracking-wider text-[#5A6550]"
                        >
                          {section.heading}
                        </h2>
                        <h3 className="text-[24px] sm:text-[30px] font-bold text-[#1F241E] tracking-tight leading-snug">
                          {card.title}
                        </h3>
                        <p className="text-[15px] sm:text-[16px] text-[#57524A] leading-relaxed">
                          {section.subtitle || card.description}
                        </p>
                        <div className="pt-2">
                          <span className="inline-flex items-center gap-2 rounded-full bg-[#283024] text-white px-5 py-2.5 text-sm font-semibold group-hover:bg-[#3F4A38] transition-colors">
                            <span>자세히 보기</span>
                            <span aria-hidden="true">→</span>
                          </span>
                        </div>
                      </div>
                    </a>
                  </div>
                </section>
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container space-y-8 text-left">
                  <div className="max-w-2xl space-y-2">
                    <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                      SERVICES
                    </p>
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  {cards.length > 0 ? (
                    <div
                      className={`grid grid-cols-1 gap-6 ${
                        cards.length === 2 ? 'md:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
                      }`}
                    >
                      {cards.map((card) => (
                        <a
                          key={card.serviceId}
                          href={card.href}
                          className="group block overflow-hidden rounded-lg border border-[#E2DBD0] bg-[#F6F4EF] hover:border-[#3F4A38] transition-colors"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden bg-[#EAE5DC]">
                            {card.image ? (
                              <img
                                src={card.image.filePath}
                                alt={card.imageAlt}
                                width={card.image.width}
                                height={card.image.height}
                                loading="lazy"
                                className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs text-[#787268]">
                                서비스 대표 이미지 준비 중
                              </div>
                            )}
                          </div>
                          <div className="p-5 sm:p-6 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="v2-heading-card text-[#1F241E] group-hover:text-[#3F4A38]">
                                {card.title}
                              </h3>
                              <span className="text-xs font-semibold text-[#5A6550] shrink-0">
                                자세히 보기 →
                              </span>
                            </div>
                            <p className="text-sm text-[#57524A] leading-relaxed">
                              {card.description}
                            </p>
                          </div>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#787268] py-4">
                      공개 승인된 서비스 페이지가 등록되면 서비스 탐색 카드가 표시됩니다.
                    </p>
                  )}
                </div>
              </section>
            );
          }

          case 'comparison': {
            if (section.variant === 'wall_condition_selector') {
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-10 sm:space-y-12 text-left">
                    <div className="max-w-2xl space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                      {section.items.map((item, idx) => {
                        const isDark = idx % 2 === 1;
                        const cardImg = getApprovedMediaAsset(item.imageId, media);
                        return (
                          <article
                            key={item.num || idx}
                            className={`rounded-2xl border overflow-hidden flex flex-col ${
                              isDark
                                ? 'bg-[#283024] text-white border-[#283024]'
                                : 'bg-white text-[#1F241E] border-[#E2DBD0]'
                            }`}
                          >
                            {cardImg ? (
                              <div className="aspect-[16/10] w-full overflow-hidden bg-[#EAE5DC] border-b border-black/10">
                                <img
                                  src={cardImg.filePath}
                                  alt={item.imageAlt || cardImg.defaultAlt}
                                  width={cardImg.width}
                                  height={cardImg.height}
                                  loading="lazy"
                                  className="w-full h-full object-cover object-center"
                                />
                              </div>
                            ) : (
                              <div
                                className={`px-7 pt-7 sm:px-9 sm:pt-9 flex items-center ${
                                  isDark ? 'text-[#DCE6D3]' : 'text-[#3F4A38]'
                                }`}
                              >
                                <span
                                  className={`w-12 h-12 rounded-xl border flex items-center justify-center ${
                                    isDark
                                      ? 'bg-white/10 border-white/20'
                                      : 'bg-[#F6F4EF] border-[#E2DBD0]'
                                  }`}
                                  aria-hidden="true"
                                >
                                  {item.icon === 'damaged_wall' ? (
                                    <svg
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="1.75"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      className="w-6 h-6"
                                    >
                                      <rect x="3" y="3" width="18" height="18" rx="2" />
                                      <path d="M12 3v5l-2 3 3 3-1 7" />
                                      <path d="M14 14l4-2" />
                                    </svg>
                                  ) : (
                                    <svg
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="1.75"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      className="w-6 h-6"
                                    >
                                      <rect x="3" y="4" width="18" height="16" rx="2" />
                                      <path d="M3 10h18" />
                                      <path d="M9 10v10" />
                                    </svg>
                                  )}
                                </span>
                              </div>
                            )}

                            <div className="p-7 sm:p-9 flex flex-col flex-1 space-y-5">
                              <div className="space-y-2">
                                {item.num && (
                                  <span
                                    className={`inline-block text-xs font-mono font-bold tracking-wider ${
                                      isDark ? 'text-[#C8D4BD]' : 'text-[#5A6550]'
                                    }`}
                                  >
                                    {item.num}
                                  </span>
                                )}
                                <h3 className="text-xl sm:text-[23px] font-bold leading-snug break-keep">
                                  {item.title}
                                </h3>
                                {item.description && (
                                  <p
                                    className={`text-[15px] leading-[1.65] pt-1 break-keep ${
                                      isDark ? 'text-white/85' : 'text-[#57524A]'
                                    }`}
                                  >
                                    {item.description}
                                  </p>
                                )}
                              </div>

                              {item.checklist && item.checklist.length > 0 && (
                                <ul className="space-y-3 flex-1">
                                  {item.checklist.map((entry, cIdx) => (
                                    <li
                                      key={cIdx}
                                      className={`flex items-start gap-2.5 text-[15px] leading-[1.6] break-keep ${
                                        isDark ? 'text-white/90' : 'text-[#3D3A34]'
                                      }`}
                                    >
                                      <svg
                                        viewBox="0 0 20 20"
                                        fill="none"
                                        aria-hidden="true"
                                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                                          isDark ? 'text-[#C8D4BD]' : 'text-[#3F4A38]'
                                        }`}
                                      >
                                        <path
                                          d="M4.5 10.5l3.5 3.5 7.5-7.5"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                      <span>{entry}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {item.ctaLabel && item.ctaHref && (
                                <div className="pt-3">
                                  {item.ctaHref.startsWith('#') ? (
                                    <a
                                      href={item.ctaHref}
                                      className={`inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-bold transition-colors ${
                                        isDark
                                          ? 'bg-white text-[#1F241E] hover:bg-[#F6F4EF]'
                                          : 'bg-[#283024] text-white hover:bg-[#3F4A38]'
                                      }`}
                                    >
                                      {item.ctaLabel}
                                    </a>
                                  ) : (
                                    <Link
                                      href={item.ctaHref}
                                      className={`inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-bold transition-colors ${
                                        isDark
                                          ? 'bg-white text-[#1F241E] hover:bg-[#F6F4EF]'
                                          : 'bg-[#283024] text-white hover:bg-[#3F4A38]'
                                      }`}
                                    >
                                      {item.ctaLabel}
                                    </Link>
                                  )}
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {section.bottomGuide && (
                      <div className="pt-4 sm:pt-6 text-center max-w-xl mx-auto space-y-2.5">
                        <h3 className="text-lg sm:text-xl font-bold text-[#1F241E] tracking-tight break-keep">
                          {section.bottomGuide.title}
                        </h3>
                        <p className="text-[15px] sm:text-base text-[#57524A] leading-relaxed break-keep">
                          {section.bottomGuide.description}
                        </p>
                        {section.bottomGuide.ctaLabel && section.bottomGuide.ctaHref && (
                          <div className="pt-2">
                            <Link
                              href={section.bottomGuide.ctaHref}
                              className="inline-flex items-center justify-center rounded-full bg-[#283024] text-white px-6 py-3 text-sm font-bold hover:bg-[#3F4A38] transition-colors"
                            >
                              {section.bottomGuide.ctaLabel}
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (section.variant === 'two_col_guide') {
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-10 text-left">
                    <div className="max-w-2xl space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {section.items.map((item, idx) => (
                        <article
                          key={item.num || idx}
                          className={`rounded-2xl border p-7 sm:p-9 space-y-4 ${
                            idx % 2 === 1
                              ? 'bg-[#283024] text-white border-[#283024]'
                              : 'bg-white text-[#1F241E] border-[#E2DBD0]'
                          }`}
                        >
                          <span
                            className={`inline-block text-xs font-mono font-bold tracking-wider ${
                              idx % 2 === 1 ? 'text-[#C8D4BD]' : 'text-[#5A6550]'
                            }`}
                          >
                            {item.num}
                          </span>
                          <h3 className="text-xl sm:text-[23px] font-bold leading-snug">
                            {item.title}
                          </h3>
                          <p
                            className={`text-[15px] leading-[1.7] ${
                              idx % 2 === 1 ? 'text-white/85' : 'text-[#57524A]'
                            }`}
                          >
                            {item.symptom}
                          </p>
                          <p
                            className={`text-sm font-semibold pt-3 border-t ${
                              idx % 2 === 1
                                ? 'border-white/15 text-[#DCE6D3]'
                                : 'border-[#E2DBD0] text-[#3F4A38]'
                            }`}
                          >
                            판단 기준: {item.checkPoint}
                          </p>
                        </article>
                      ))}
                    </div>

                    {section.cautionNote && (
                      <p className="text-xs sm:text-[13px] text-[#787268] leading-relaxed">
                        ※ {section.cautionNote}
                      </p>
                    )}
                  </div>
                </section>
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-[#F6F4EF] border-b border-[#E2DBD0]"
              >
                <div className="v2-container space-y-10 text-left">
                  <div className="max-w-2xl space-y-2">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8 border-t border-[#E2DBD0] pt-8">
                    {section.items.map((item) => (
                      <div key={item.num} className="flex items-start gap-4">
                        <span className="text-xs font-mono font-bold text-[#5A6550] pt-1 shrink-0">
                          {item.num}
                        </span>
                        <div className="space-y-1.5">
                          <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                            {item.title}
                          </h3>
                          <p className="text-sm text-[#57524A] leading-relaxed">
                            {item.symptom}
                          </p>
                          <p className="text-xs sm:text-[13px] text-[#3F4A38] font-medium pt-0.5">
                            확인 기준: {item.checkPoint}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {section.cautionNote && (
                    <p className="text-xs text-[#787268] border-t border-[#E2DBD0] pt-4 leading-relaxed">
                      ※ {section.cautionNote}
                    </p>
                  )}
                </div>
              </section>
            );
          }

          case 'before_after': {
            if (section.variant === 'showcase') {
              const showcaseItems: ShowcaseSlideItem[] = [];
              for (const item of section.items) {
                const beforeImg = getApprovedMediaAsset(item.beforeImageId, media);
                const afterImg = getApprovedMediaAsset(item.afterImageId, media);
                if (!beforeImg || !afterImg) continue;
                showcaseItems.push({
                  id: item.id,
                  label: item.label,
                  spaceTitle: item.spaceTitle,
                  summary: item.summary,
                  comparisonMode: item.comparisonMode ?? 'slider',
                  beforeSrc: beforeImg.filePath,
                  beforeAlt: item.beforeAlt || beforeImg.defaultAlt,
                  beforeWidth: beforeImg.width,
                  beforeHeight: beforeImg.height,
                  afterSrc: afterImg.filePath,
                  afterAlt: item.afterAlt || afterImg.defaultAlt,
                  afterWidth: afterImg.width,
                  afterHeight: afterImg.height,
                });
              }
              return (
                <HomeBeforeAfterShowcase
                  key={section.id}
                  sectionId={section.id}
                  heading={section.heading}
                  subtitle={section.subtitle}
                  disclaimer={
                    page.pageType === 'AREA' || page.pageType === 'SERVICE_AREA'
                      ? section.disclaimer
                      : undefined
                  }
                  items={showcaseItems}
                />
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container space-y-10 text-left">
                  <div className="max-w-2xl space-y-2">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  <div className="space-y-10">
                    {section.items.map((item) => {
                      const beforeImg = getApprovedMediaAsset(item.beforeImageId, media);
                      const afterImg = getApprovedMediaAsset(item.afterImageId, media);
                      return (
                        <article
                          key={item.id}
                          className="space-y-3 border-t border-[#E2DBD0] pt-6 first:border-t-0 first:pt-0"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                            <div className="flex items-center gap-2.5">
                              <span className="text-xs font-mono font-bold text-[#5A6550]">
                                {item.label}
                              </span>
                              <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                                {item.spaceTitle}
                              </h3>
                            </div>
                            <p className="text-xs sm:text-sm text-[#57524A]">{item.summary}</p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <figure className="space-y-1.5">
                              <div className="aspect-[4/3] w-full overflow-hidden rounded-md border border-[#E2DBD0] bg-[#F6F4EF]">
                                {beforeImg ? (
                                  <img
                                    src={beforeImg.filePath}
                                    alt={item.beforeAlt || beforeImg.defaultAlt}
                                    width={beforeImg.width}
                                    height={beforeImg.height}
                                    loading="lazy"
                                    className="w-full h-full object-cover object-center"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-xs text-[#787268]">
                                    시공 전 사진 준비 중
                                  </div>
                                )}
                              </div>
                              <figcaption className="text-xs font-medium text-[#787268]">
                                BEFORE · 시공 전 벽면 상태
                              </figcaption>
                            </figure>

                            <figure className="space-y-1.5">
                              <div className="aspect-[4/3] w-full overflow-hidden rounded-md border border-[#E2DBD0] bg-[#F6F4EF]">
                                {afterImg ? (
                                  <img
                                    src={afterImg.filePath}
                                    alt={item.afterAlt || afterImg.defaultAlt}
                                    width={afterImg.width}
                                    height={afterImg.height}
                                    loading="lazy"
                                    className="w-full h-full object-cover object-center"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-xs text-[#787268]">
                                    시공 후 사진 준비 중
                                  </div>
                                )}
                              </div>
                              <figcaption className="text-xs font-semibold text-[#3F4A38]">
                                AFTER · 시공 후 정돈된 벽면 상태
                              </figcaption>
                            </figure>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {section.disclaimer && (
                    <p className="text-xs text-[#787268] border-t border-[#E2DBD0] pt-4 leading-relaxed">
                      ※ {section.disclaimer}
                    </p>
                  )}
                </div>
              </section>
            );
          }

          case 'process': {
            if (section.variant === 'photo_timeline') {
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-10 sm:space-y-12 text-left">
                    <div className="max-w-2xl space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    {/* PC 4-Column Horizontal Timeline */}
                    <ol className="hidden lg:grid lg:grid-cols-4 gap-6 relative">
                      <div
                        aria-hidden="true"
                        className="absolute top-5 left-[12.5%] right-[12.5%] h-[2px] bg-[#D4CCB8]"
                      />
                      {section.steps.map((s) => {
                        const stepImg = getApprovedMediaAsset(s.imageId, media);
                        return (
                          <li key={s.step} className="relative flex flex-col space-y-4">
                            <div className="flex justify-center">
                              <span className="relative z-10 w-10 h-10 rounded-full bg-[#283024] text-white font-mono text-xs font-bold flex items-center justify-center ring-4 ring-[#F6F4EF]">
                                {s.step}
                              </span>
                            </div>

                            <div className="space-y-2">
                              <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E2DBD0] bg-[#EAE5DC]">
                                {stepImg ? (
                                  <img
                                    src={stepImg.filePath}
                                    alt={s.imageAlt || stepImg.defaultAlt}
                                    width={stepImg.width}
                                    height={stepImg.height}
                                    loading="lazy"
                                    className="w-full h-full object-cover object-center"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#3F4A38]">
                                    <svg
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="1.75"
                                      className="w-8 h-8"
                                      aria-hidden="true"
                                    >
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16v10H4z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 11h8" />
                                    </svg>
                                  </div>
                                )}
                              </div>
                              {s.imageNote && (
                                <p className="text-[11px] font-medium text-[#787268] leading-snug">
                                  {s.imageNote}
                                </p>
                              )}
                            </div>

                            <div className="space-y-1.5 pt-1">
                              <h3 className="text-lg font-bold text-[#1F241E] leading-snug break-keep">
                                {s.title}
                              </h3>
                              <p className="text-sm text-[#57524A] leading-relaxed break-keep">
                                {s.description}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>

                    {/* Mobile / Tablet Vertical Timeline */}
                    <ol className="lg:hidden space-y-0">
                      {section.steps.map((s, idx) => {
                        const stepImg = getApprovedMediaAsset(s.imageId, media);
                        const isLast = idx === section.steps.length - 1;
                        return (
                          <li key={s.step} className="flex items-stretch gap-4">
                            <div className="flex flex-col items-center shrink-0 w-9">
                              <span className="w-9 h-9 rounded-full bg-[#283024] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                                {s.step}
                              </span>
                              {!isLast && (
                                <div aria-hidden="true" className="w-[2px] flex-1 bg-[#D4CCB8] my-2" />
                              )}
                            </div>

                            <div className={`flex-1 min-w-0 space-y-3 ${isLast ? 'pb-0' : 'pb-8'}`}>
                              <div className="space-y-1.5">
                                <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#E2DBD0] bg-[#EAE5DC]">
                                  {stepImg ? (
                                    <img
                                      src={stepImg.filePath}
                                      alt={s.imageAlt || stepImg.defaultAlt}
                                      width={stepImg.width}
                                      height={stepImg.height}
                                      loading="lazy"
                                      className="w-full h-full object-cover object-center"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-[#3F4A38]">
                                      <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.75"
                                        className="w-8 h-8"
                                        aria-hidden="true"
                                      >
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16v10H4z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 11h8" />
                                      </svg>
                                    </div>
                                  )}
                                </div>
                                {s.imageNote && (
                                  <p className="text-[11px] font-medium text-[#787268] leading-snug">
                                    {s.imageNote}
                                  </p>
                                )}
                              </div>

                              <div className="space-y-1">
                                <h3 className="text-[17px] sm:text-lg font-bold text-[#1F241E] leading-snug break-keep">
                                  {s.title}
                                </h3>
                                <p className="text-sm text-[#57524A] leading-relaxed break-keep">
                                  {s.description}
                                </p>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>

                    {section.note && (
                      <p className="text-xs sm:text-[13px] text-[#787268] border-t border-[#E2DBD0] pt-4 leading-relaxed">
                        ※ {section.note}
                      </p>
                    )}
                  </div>
                </section>
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-[#F6F4EF] border-b border-[#E2DBD0]"
              >
                <div className="v2-container space-y-10 text-left">
                  <div className="max-w-2xl space-y-2">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  <ol className="grid grid-cols-1 md:grid-cols-5 gap-6 border-t border-[#E2DBD0] pt-8">
                    {section.steps.map((s) => (
                      <li key={s.step} className="space-y-2">
                        <span className="inline-block text-xs font-mono font-bold text-[#3F4A38] border-b-2 border-[#3F4A38] pb-0.5">
                          STEP {s.step}
                        </span>
                        <h3 className="text-base font-bold text-[#1F241E]">{s.title}</h3>
                        <p className="text-sm text-[#57524A] leading-relaxed">{s.description}</p>
                      </li>
                    ))}
                  </ol>

                  {section.note && (
                    <p className="text-xs text-[#787268] border-t border-[#E2DBD0] pt-4 leading-relaxed">
                      ※ {section.note}
                    </p>
                  )}
                </div>
              </section>
            );
          }

          case 'service_intro': {
            const introPhoto = getApprovedMediaAsset(section.imageId, media);
            const headingLines = section.heading.split('\n');
            const renderBenefitIcon = (icon: 'sparkle' | 'clean' | 'home_paint') => {
              if (icon === 'sparkle') {
                return (
                  <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 5h16v14H4z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 9.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1 1-2.2zM16.5 8l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5.5-1.1z" />
                  </svg>
                );
              }
              if (icon === 'clean') {
                return (
                  <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v3m0 12v3m9-9h-3M6 12H3m14.12-6.12l-2.12 2.12M8 16l-2.12 2.12m12.24 0L16 16M8 8L5.88 5.88" />
                    <circle cx="12" cy="12" r="3.2" />
                  </svg>
                );
              }
              return (
                <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 4l9 6.5M5.5 9.5V19h13V9.5" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 14h6m-3 0v5" />
                </svg>
              );
            };

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-16 sm:py-24 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-[1240px] space-y-10 sm:space-y-14 text-left">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                    <div className="lg:col-span-6 space-y-5">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {headingLines.map((line, i) => (
                          <React.Fragment key={i}>
                            {line}
                            {i < headingLines.length - 1 && <br />}
                          </React.Fragment>
                        ))}
                      </h2>
                      <div className="space-y-3 text-[15px] sm:text-[17px] text-[#57524A] leading-[1.72] break-keep">
                        {section.paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    </div>

                    {introPhoto && (
                      <div className="lg:col-span-6">
                        <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF]">
                          <img
                            src={introPhoto.filePath}
                            alt={section.imageAlt || introPhoto.defaultAlt}
                            width={introPhoto.width}
                            height={introPhoto.height}
                            loading="lazy"
                            className="w-full h-full object-cover object-center"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 pt-6 border-t border-[#E2DBD0]">
                    {section.benefits.map((b) => (
                      <div
                        key={b.id}
                        className="flex md:flex-col items-start gap-4 md:gap-3 rounded-xl bg-[#F6F4EF]/70 px-5 py-4 sm:p-6"
                      >
                        <div className="w-11 h-11 rounded-xl bg-white border border-[#E2DBD0] flex items-center justify-center shrink-0">
                          {renderBenefitIcon(b.icon)}
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                            {b.title}
                          </h3>
                          <p className="text-sm text-[#57524A] leading-relaxed break-keep">
                            {b.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          case 'regional_intro': {
            const introImg = getApprovedMediaAsset(section.imageId, media);
            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-[1240px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center text-left">
                  <div className="lg:col-span-7 space-y-5">
                    {section.eyebrow && (
                      <p className="text-xs sm:text-[13px] font-semibold tracking-wide text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2
                      id={`${section.id}-heading`}
                      className="text-[26px] sm:text-[34px] font-bold tracking-tight leading-[1.24] text-[#1F241E] break-keep"
                    >
                      {section.heading}
                    </h2>
                    <div className="space-y-4 text-[15px] sm:text-[17px] text-[#46423B] leading-[1.78] break-keep">
                      {section.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                    {section.sourceNote && (
                      <p className="pt-1 text-xs text-[#787268] leading-relaxed">
                        ※ {section.sourceNote}
                      </p>
                    )}
                  </div>

                  {introImg && (
                    <figure className="lg:col-span-5 space-y-2.5">
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF]">
                        <img
                          src={introImg.filePath}
                          alt={section.imageAlt || introImg.defaultAlt}
                          width={introImg.width}
                          height={introImg.height}
                          loading="lazy"
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                      {section.imageCaption && (
                        <figcaption className="text-xs text-[#787268] leading-relaxed">
                          {section.imageCaption}
                        </figcaption>
                      )}
                    </figure>
                  )}
                </div>
              </section>
            );
          }

          case 'rich_text': {
            if (section.variant === 'criteria_grid') {
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 bg-white border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-10 text-left">
                    <div className="max-w-2xl space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.22] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      <div className="space-y-2.5 text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed">
                        {section.paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    </div>

                    {section.bullets && section.bullets.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                        {section.bullets.map((b, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#E2DBD0] bg-[#F6F4EF] px-5 py-4 sm:px-6 sm:py-5 flex items-start gap-3.5"
                          >
                            <span className="text-xs font-mono font-bold text-[#3F4A38] pt-1 shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <p className="text-sm sm:text-[15px] text-[#1F241E] leading-relaxed font-medium">
                              {b}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-16 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-4xl space-y-4 text-left">
                  <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                    {section.heading}
                  </h2>
                  <div className="space-y-3 v2-body text-[#57524A]">
                    {section.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-2 pt-2 text-sm text-[#1F241E]">
                      {section.bullets.map((b, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="text-[#3F4A38] font-bold">·</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            );
          }

          case 'image_text': {
            const img = getApprovedMediaAsset(section.imageId, media);
            const imgFirst = section.imagePosition === 'left';
            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
                  <div className={`md:col-span-6 space-y-4 text-left ${imgFirst ? 'md:order-2' : 'md:order-1'}`}>
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    <div className="space-y-3 v2-body text-[#57524A]">
                      {section.body.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                  </div>
                  <div className={`md:col-span-6 ${imgFirst ? 'md:order-1' : 'md:order-2'}`}>
                    {img ? (
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#E2DBD0] bg-[#F6F4EF]">
                        <img
                          src={img.filePath}
                          alt={section.imageAlt || img.defaultAlt}
                          width={img.width}
                          height={img.height}
                          loading="lazy"
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] w-full rounded-lg border border-dashed border-[#CCC3B4] bg-[#F6F4EF] flex items-center justify-center text-xs text-[#787268]">
                        이미지 준비 중
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          case 'case_cards': {
            const allowDraftCases = section.hideWhenUnapproved ? false : includeUnpublished;
            const resolvedCases = resolveCasesForPage({
              explicitCaseIds: section.caseIds ?? page.relatedCaseIds,
              regionId: page.regionId,
              serviceIds: page.serviceIds,
              allowAdjacentRegionFallback: section.allowAdjacentRegionFallback,
              includeUnpublished: allowDraftCases,
              cases,
              regions,
            });

            // STRICT RULE (Section 12 & Home Renewal Section 11): Hide empty/unapproved case list
            if (resolvedCases.length === 0 && !allowDraftCases) {
              return null;
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-12 sm:py-16 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container space-y-6 text-left">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                      CASES
                    </p>
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  {resolvedCases.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {resolvedCases.map((item) => {
                        const cover = getApprovedMediaAsset(item.record.coverImageId, media);
                        return (
                          <a
                            key={item.record.caseId}
                            href={item.caseUrl}
                            className="group block rounded-lg overflow-hidden border border-[#E2DBD0] bg-[#F6F4EF] hover:border-[#3F4A38] transition-colors"
                          >
                            <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAE5DC]">
                              {cover ? (
                                <img
                                  src={cover.filePath}
                                  alt={cover.defaultAlt}
                                  width={cover.width}
                                  height={cover.height}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center px-4 text-center gap-1 text-xs text-[#787268]">
                                  <span className="font-semibold text-[#57524A]">현장 사진 승인 대기 중</span>
                                  <span className="text-[11px]">운영자 사진 재사용 승인 후 등록</span>
                                </div>
                              )}
                            </div>
                            <div className="p-5 space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.record.serviceIds.map((sid) => {
                                  const svc = services.find((s) => s.serviceId === sid);
                                  return (
                                    <span
                                      key={sid}
                                      className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E9EFE5] text-[#3F4A38]"
                                    >
                                      {svc?.name || sid}
                                    </span>
                                  );
                                })}
                                {item.displayRegionBadge && (
                                  <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-[#F0ECE3] text-[#57524A]">
                                    {item.matchType === 'RELATED' || item.matchType === 'ADJACENT_REGION'
                                      ? `타 지역 참고 사례 · ${item.displayRegionBadge}`
                                      : item.displayRegionBadge}
                                  </span>
                                )}
                                {item.isUnapprovedPreview && (
                                  <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded border border-[#CCC3B4] bg-white text-[#787268]">
                                    미승인 초안
                                  </span>
                                )}
                              </div>
                              <h3 className="text-base font-bold text-[#1F241E] group-hover:text-[#3F4A38] leading-snug">
                                {item.record.title}
                              </h3>
                              <p className="text-xs text-[#57524A] leading-relaxed line-clamp-2">
                                {item.record.summary}
                              </p>
                              <p className="text-[11px] text-[#787268] pt-1">
                                공간: {item.record.spaceType}
                                {item.record.occupancyStatus ? ` · ${item.record.occupancyStatus}` : ''}
                              </p>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-md border border-dashed border-[#CCC3B4] bg-[#F6F4EF] px-5 py-4 text-xs text-[#57524A]">
                      [로컬 미리보기 안내] 현재 승인된 실제 시공사례가 0건이므로 실제 운영 화면에서는 이 섹션이 자동으로 숨겨집니다. 사례가 등록되면 이곳에 카드가 자동 연결됩니다.
                    </div>
                  )}
                </div>
              </section>
            );
          }

          case 'region_links': {
            if (section.mode === 'contextual') {
              const crossLinks = getRegionalCrossLinks({
                page,
                pages: allPages,
                regions,
                includeUnpublished,
              });
              if (crossLinks.length === 0) {
                return null;
              }
              const RELATION_LABELS: Record<string, string> = {
                REGIONAL_MAIN: '지역 대표',
                PARENT_REGION: '상위 지역',
                CHILD_REGION: '하위 동',
                REGIONAL_SERVICE: '세부 시공',
                RELATED_REGION: '관련 지역',
              };
              const childLinks = crossLinks.filter((l) => l.relation === 'CHILD_REGION');
              const adjacentLinks = crossLinks.filter((l) => l.relation === 'RELATED_REGION');
              const primaryCrossLinks = crossLinks.filter(
                (l) => l.relation !== 'CHILD_REGION' && l.relation !== 'RELATED_REGION'
              );

              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-12 sm:py-16 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-6 text-left">
                    <div className="max-w-2xl space-y-2">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[24px] sm:text-[32px] font-bold tracking-tight leading-[1.22] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] text-[#57524A] leading-relaxed">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    {primaryCrossLinks.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {primaryCrossLinks.map((lnk) => (
                          <Link
                            key={lnk.href}
                            href={lnk.href}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2DBD0] bg-white text-sm font-semibold text-[#1F241E] hover:border-[#3F4A38] transition-colors"
                          >
                            <span className="text-[11px] font-medium text-[#5A6550]">
                              {RELATION_LABELS[lnk.relation] || '관련 지역'}
                            </span>
                            <span>{lnk.label}</span>
                            <span aria-hidden="true" className="text-[#5A6550]">→</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {adjacentLinks.length > 0 && (
                      <div className="space-y-3 pt-3 border-t border-[#E2DBD0]">
                        <h3 className="text-xs font-semibold tracking-wide text-[#5A6550]">
                          인근 지역 시공 안내
                        </h3>
                        <div className="flex flex-wrap gap-2.5">
                          {adjacentLinks.map((lnk) => (
                            <Link
                              key={lnk.href}
                              href={lnk.href}
                              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2DBD0] bg-white text-sm font-semibold text-[#1F241E] hover:border-[#3F4A38] hover:text-[#283024] transition-colors"
                            >
                              <span>{lnk.label}</span>
                              <span aria-hidden="true" className="text-[#5A6550]">→</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {childLinks.length > 0 && (
                      <div className="space-y-3 pt-2 border-t border-[#E2DBD0]">
                        <p className="text-xs font-semibold text-[#5A6550]">
                          하위 동별 안내 ({childLinks.length}곳)
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                          {childLinks.map((lnk) => (
                            <Link
                              key={lnk.href}
                              href={lnk.href}
                              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[#E2DBD0] bg-white text-sm font-semibold text-[#1F241E] hover:border-[#3F4A38] hover:text-[#283024] transition-colors"
                            >
                              <span className="truncate">{lnk.label}</span>
                              <span aria-hidden="true" className="text-[#5A6550] shrink-0">→</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            // Scope directory & service-page region links cleanly:
            // - On common SERVICE pages (/services/elastic-coating, /services/balcony, /services/recoating):
            //   show the 3 metropolitan hubs (서울, 인천, 경기) for that work type as clean cards.
            // - On SIDO hubs (/areas/{sido}, /services/{svc}/{sido}):
            //   show ONLY that SIDO's SIGUGUN pages for that exact pageType/service (or honest pending notice if 0).
            // - On /areas: show all SIGUGUN AREA pages grouped by metropolitan region.
            const currentRegionMeta = page.regionId ? regions.find((r) => r.regionId === page.regionId) : undefined;
            const isSidoHubPage = currentRegionMeta?.level === 'SIDO';
            const isCommonServicePage = page.pageType === 'SERVICE' && Boolean(page.serviceIds?.[0]);
            const targetServiceSlug =
              isCommonServicePage || (isSidoHubPage && page.pageType === 'SERVICE_AREA')
                ? page.serviceIds?.[0]
                : undefined;

            if (section.variant === 'compact_directory') {
              const EMPTY_HUB_NOTICE =
                '지역별 상세 시공 안내는 준비 중입니다. 시공에 관한 문의는 전화 또는 카카오톡으로 편하게 상담해 주세요.';

              if (isSidoHubPage && page.regionId) {
                const childDistrictPages = allPages
                  .filter((p) => {
                    if (!p.regionId || !isPageAccessible(p, includeUnpublished)) return false;
                    const reg = regions.find((r) => r.regionId === p.regionId);
                    if (!reg || reg.parentRegionId !== page.regionId || reg.level === 'DONG') return false;
                    if (targetServiceSlug) {
                      return p.pageType === 'SERVICE_AREA' && p.serviceIds?.[0] === targetServiceSlug;
                    }
                    return p.pageType === 'AREA';
                  })
                  .sort((a, b) => {
                    const ra = regions.find((r) => r.regionId === a.regionId);
                    const rb = regions.find((r) => r.regionId === b.regionId);
                    return (ra?.name || a.h1).localeCompare(rb?.name || b.h1, 'ko');
                  });

                return (
                  <section
                    id={section.id}
                    key={section.id}
                    aria-labelledby={`${section.id}-heading`}
                    className="w-full py-14 sm:py-20 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                  >
                    <div className="v2-container max-w-[1240px] space-y-8 text-left">
                      <div className="max-w-2xl space-y-2.5">
                        <h2
                          id={`${section.id}-heading`}
                          className="text-[26px] sm:text-[34px] font-bold tracking-tight leading-[1.22] text-[#1F241E] break-keep"
                        >
                          {section.heading}
                        </h2>
                        {section.subtitle && (
                          <p className="text-[15px] sm:text-[16px] text-[#57524A] leading-relaxed break-keep">
                            {section.subtitle}
                          </p>
                        )}
                      </div>

                      {childDistrictPages.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                          {childDistrictPages.map((dp) => {
                            const reg = regions.find((r) => r.regionId === dp.regionId);
                            const label = reg?.name || dp.h1;
                            return (
                              <Link
                                key={dp.pageId}
                                href={dp.path}
                                className="group flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-[#E2DBD0] bg-white text-[14px] sm:text-[15px] font-semibold text-[#1F241E] hover:border-[#3F4A38] hover:text-[#3F4A38] transition-colors"
                              >
                                <span className="truncate">{label}</span>
                                <span
                                  aria-hidden="true"
                                  className="text-[#5A6550] shrink-0 group-hover:translate-x-0.5 transition-transform"
                                >
                                  →
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-[#E2DBD0] bg-white px-6 py-7 text-left">
                          <p className="text-[15px] text-[#57524A] leading-relaxed break-keep">
                            {EMPTY_HUB_NOTICE}
                          </p>
                        </div>
                      )}
                    </div>
                  </section>
                );
              }

              // /areas compact collapsible directory preserving all 3 work types
              const METRO_GROUPS: readonly {
                readonly id: 'seoul' | 'gyeonggi' | 'incheon';
                readonly title: string;
                readonly swatch: string;
              }[] = [
                { id: 'seoul', title: '서울특별시', swatch: '#3F4A38' },
                { id: 'gyeonggi', title: '경기도', swatch: '#B7C4A8' },
                { id: 'incheon', title: '인천광역시', swatch: '#8EA6B5' },
              ];

              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-14 sm:py-20 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-8 text-left">
                    <div className="max-w-2xl space-y-2.5">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[26px] sm:text-[34px] font-bold tracking-tight leading-[1.22] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[16px] text-[#57524A] leading-relaxed break-keep">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="space-y-4">
                      {METRO_GROUPS.map((group) => {
                        const metroElastic = allPages.find(
                          (p) =>
                            p.pageType === 'AREA' &&
                            p.regionId === group.id &&
                            isPageAccessible(p, includeUnpublished)
                        );
                        const metroBalcony = allPages.find(
                          (p) =>
                            p.pageType === 'SERVICE_AREA' &&
                            p.serviceIds?.[0] === 'balcony' &&
                            p.regionId === group.id &&
                            isPageAccessible(p, includeUnpublished)
                        );
                        const metroRecoating = allPages.find(
                          (p) =>
                            p.pageType === 'SERVICE_AREA' &&
                            p.serviceIds?.[0] === 'recoating' &&
                            p.regionId === group.id &&
                            isPageAccessible(p, includeUnpublished)
                        );

                        const metroLinks = [
                          metroElastic ? { label: '탄성코트', href: metroElastic.path } : null,
                          metroBalcony ? { label: '베란다 탄성코트', href: metroBalcony.path } : null,
                          metroRecoating ? { label: '탄성코트 재시공', href: metroRecoating.path } : null,
                        ].filter((item): item is { label: string; href: string } => item !== null);

                        const districtRegions = regions
                          .filter((r) => r.parentRegionId === group.id && r.level !== 'DONG')
                          .map((reg) => {
                            const elasticPage = allPages.find(
                              (p) =>
                                p.pageType === 'AREA' &&
                                p.regionId === reg.regionId &&
                                isPageAccessible(p, includeUnpublished)
                            );
                            const balconyPage = allPages.find(
                              (p) =>
                                p.pageType === 'SERVICE_AREA' &&
                                p.serviceIds?.[0] === 'balcony' &&
                                p.regionId === reg.regionId &&
                                isPageAccessible(p, includeUnpublished)
                            );
                            const recoatingPage = allPages.find(
                              (p) =>
                                p.pageType === 'SERVICE_AREA' &&
                                p.serviceIds?.[0] === 'recoating' &&
                                p.regionId === reg.regionId &&
                                isPageAccessible(p, includeUnpublished)
                            );
                            const links = [
                              elasticPage ? { label: '탄성코트', href: elasticPage.path } : null,
                              balconyPage ? { label: '베란다 탄성코트', href: balconyPage.path } : null,
                              recoatingPage ? { label: '탄성코트 재시공', href: recoatingPage.path } : null,
                            ].filter((item): item is { label: string; href: string } => item !== null);
                            return { reg, links };
                          })
                          .filter((item) => item.links.length > 0)
                          .sort((a, b) => a.reg.name.localeCompare(b.reg.name, 'ko'));

                        return (
                          <details
                            key={group.id}
                            className="group rounded-2xl border border-[#E2DBD0] bg-white overflow-hidden"
                          >
                            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF8F4] transition-colors">
                              <div className="flex items-center gap-3">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ backgroundColor: group.swatch }}
                                  aria-hidden="true"
                                />
                                <span className="text-[16px] sm:text-[18px] font-bold text-[#1F241E]">
                                  {group.title}
                                </span>
                              </div>
                              <span className="text-xs font-semibold text-[#5A6550] shrink-0">
                                <span className="group-open:hidden">펼치기 ＋</span>
                                <span className="hidden group-open:inline">접기 －</span>
                              </span>
                            </summary>

                            <div className="px-5 sm:px-6 pb-5 pt-2 border-t border-[#EAE4D9] space-y-4">
                              {metroLinks.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 pt-2">
                                  <span className="text-xs font-semibold text-[#6F6A61] mr-1">
                                    광역 안내
                                  </span>
                                  {metroLinks.map((lnk) => (
                                    <Link
                                      key={lnk.href}
                                      href={lnk.href}
                                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#D8D0C3] bg-[#FAF8F4] text-[14px] font-semibold text-[#1F241E] hover:border-[#3F4A38] hover:text-[#3F4A38] transition-colors"
                                    >
                                      <span>{lnk.label}</span>
                                      <span aria-hidden="true" className="text-[#5A6550]">→</span>
                                    </Link>
                                  ))}
                                </div>
                              )}

                              {districtRegions.length > 0 ? (
                                <div className="divide-y divide-[#EFEAE1] border-t border-[#EFEAE1]">
                                  {districtRegions.map(({ reg, links }) => (
                                    <div
                                      key={reg.regionId}
                                      className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                                    >
                                      <span className="text-[15px] font-bold text-[#1F241E] shrink-0">
                                        {reg.name}
                                      </span>
                                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                        {links.map((lnk) => (
                                          <Link
                                            key={lnk.href}
                                            href={lnk.href}
                                            className="inline-flex items-center gap-1 text-[14px] font-medium text-[#3F4A38] hover:text-[#1F241E] hover:underline underline-offset-4 transition-colors"
                                          >
                                            <span>{lnk.label}</span>
                                            <span aria-hidden="true">→</span>
                                          </Link>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[14px] text-[#57524A] leading-relaxed pt-1 break-keep">
                                  {EMPTY_HUB_NOTICE}
                                </p>
                              )}
                            </div>
                          </details>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            }

            if (
              isCommonServicePage &&
              targetServiceSlug &&
              section.variant !== 'directory' &&
              section.variant !== 'home_navigator'
            ) {
              const SIDO_ORDER = ['seoul', 'incheon', 'gyeonggi'];
              const metroHubs = allPages
                .filter((p) => {
                  if (!isPageAccessible(p, includeUnpublished) || !p.regionId) return false;
                  const reg = regions.find((r) => r.regionId === p.regionId);
                  if (reg?.level !== 'SIDO') return false;
                  if (targetServiceSlug === 'elastic-coating') {
                    return p.pageType === 'AREA';
                  }
                  return p.pageType === 'SERVICE_AREA' && p.serviceIds?.[0] === targetServiceSlug;
                })
                .sort((a, b) => {
                  const ia = SIDO_ORDER.indexOf(a.regionId || '');
                  const ib = SIDO_ORDER.indexOf(b.regionId || '');
                  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
                });

              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-14 sm:py-20 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-8 text-left">
                    <div className="max-w-2xl space-y-2.5">
                      {section.eyebrow && (
                        <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                          {section.eyebrow}
                        </p>
                      )}
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[36px] font-bold tracking-tight leading-[1.22] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    {metroHubs.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {metroHubs.map((hub) => {
                          const reg = regions.find((r) => r.regionId === hub.regionId);
                          const childDistrictCount = allPages.filter((cp) => {
                            if (!cp.regionId || !isPageAccessible(cp, includeUnpublished)) return false;
                            const cReg = regions.find((r) => r.regionId === cp.regionId);
                            if (cReg?.parentRegionId !== hub.regionId || cReg?.level === 'DONG') return false;
                            if (targetServiceSlug === 'elastic-coating') return cp.pageType === 'AREA';
                            return cp.pageType === 'SERVICE_AREA' && cp.serviceIds?.[0] === targetServiceSlug;
                          }).length;

                          return (
                            <Link
                              key={hub.pageId}
                              href={hub.path}
                              className="group flex flex-col justify-between gap-4 rounded-2xl border border-[#E2DBD0] bg-white p-6 hover:border-[#3F4A38] hover:shadow-sm transition-all"
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F6F4EF] text-xs font-semibold text-[#3F4A38]">
                                    {reg?.fullName || hub.regionId}
                                  </span>
                                  <span className="text-[11px] font-medium text-[#787268]">
                                    {childDistrictCount > 0
                                      ? `등록 시·구 ${childDistrictCount}곳`
                                      : '광역 안내 확인'}
                                  </span>
                                </div>
                                <h3 className="text-lg sm:text-xl font-bold text-[#1F241E] group-hover:text-[#3F4A38] transition-colors">
                                  {hub.navigation?.cardLabel || hub.h1}
                                </h3>
                                <p className="text-sm text-[#57524A] leading-relaxed line-clamp-2">
                                  {hub.seo.description}
                                </p>
                              </div>
                              <span className="inline-flex items-center justify-between text-xs font-semibold text-[#3F4A38] pt-3 border-t border-[#F0ECE3]">
                                <span>광역 시공 안내 보기</span>
                                <span aria-hidden="true">→</span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    ) : (
                      section.coverageNote && (
                        <p className="text-sm text-[#57524A] bg-white border border-[#E2DBD0] rounded-xl px-5 py-4 leading-relaxed">
                          {section.coverageNote}
                        </p>
                      )
                    )}

                    {section.coverageNote && metroHubs.length > 0 && (
                      <p className="text-xs sm:text-[13px] text-[#787268] leading-relaxed">
                        ※ {section.coverageNote}
                      </p>
                    )}
                  </div>
                </section>
              );
            }

            const areaPages = allPages.filter((p) => {
              if (p.pageId === page.pageId || !isPageAccessible(p, includeUnpublished)) return false;
              const reg = p.regionId ? regions.find((r) => r.regionId === p.regionId) : undefined;
              if (reg && reg.level === 'DONG') return false;

              if (isSidoHubPage && currentRegionMeta) {
                if (reg?.parentRegionId !== currentRegionMeta.regionId) return false;
                if (page.pageType === 'SERVICE_AREA' && targetServiceSlug) {
                  return p.pageType === 'SERVICE_AREA' && p.serviceIds?.[0] === targetServiceSlug;
                }
                return p.pageType === 'AREA';
              }

              if (section.variant !== 'directory' && targetServiceSlug) {
                if (p.pageType === 'SERVICE_AREA' && p.serviceIds?.[0] === targetServiceSlug) {
                  return true;
                }
                if (p.pageType === 'AREA' && p.regionId && reg?.level !== 'SIDO') {
                  const hasDedicatedSvcArea = allPages.some(
                    (sp) =>
                      sp.pageType === 'SERVICE_AREA' &&
                      sp.regionId === p.regionId &&
                      sp.serviceIds?.[0] === targetServiceSlug &&
                      isPageAccessible(sp, includeUnpublished)
                  );
                  return !hasDedicatedSvcArea;
                }
                return false;
              }

              return p.pageType === 'AREA' && reg?.level !== 'SIDO';
            });

            if (section.variant === 'home_navigator') {
              const accessibleMetroCards = (section.metroCards ?? []).filter((mc) => {
                const targetPage = allPages.find((p) => p.path === mc.href);
                return targetPage ? isPageAccessible(targetPage, includeUnpublished) : true;
              });
              const sigugunPages =
                section.showDetailDistricts === false
                  ? []
                  : allPages.filter((p) => {
                      if (p.pageType !== 'AREA' || !p.regionId || !isPageAccessible(p, includeUnpublished)) return false;
                      const reg = regions.find((r) => r.regionId === p.regionId);
                      return reg?.level === 'SIGUGUN';
                    });

              if (accessibleMetroCards.length === 0 && sigugunPages.length === 0) {
                return null;
              }

              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 bg-[#F6F4EF] border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-10 text-left">
                    <div className="max-w-2xl space-y-2.5">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    {accessibleMetroCards.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
                        {accessibleMetroCards.map((mc) => (
                          <Link
                            key={mc.href}
                            href={mc.href}
                            className="group flex flex-col justify-between gap-4 rounded-2xl border border-[#E2DBD0] bg-white p-6 hover:border-[#3F4A38] hover:shadow-sm transition-all"
                          >
                            <div className="flex items-start gap-3.5">
                              <div className="w-10 h-10 rounded-xl bg-[#F6F4EF] border border-[#E2DBD0] flex items-center justify-center shrink-0 text-[#3F4A38]">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                                  <circle cx="12" cy="11" r="2.2" />
                                </svg>
                              </div>
                              <div className="space-y-1">
                                <h3 className="text-lg sm:text-xl font-bold text-[#1F241E] group-hover:text-[#3F4A38] transition-colors">
                                  {mc.title}
                                </h3>
                                <p className="text-sm text-[#57524A]">{mc.description}</p>
                              </div>
                            </div>
                            <span className="inline-flex items-center justify-between text-xs sm:text-sm font-semibold text-[#3F4A38] pt-3 border-t border-[#F0ECE3]">
                              <span>{mc.ctaLabel}</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {section.showDetailDistricts !== false && sigugunPages.length > 0 && (
                      <div className="space-y-4 pt-6 border-t border-[#E2DBD0]">
                        <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                          {section.detailHeading || '지역별 상세 시공 안내'}
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                          {sigugunPages.map((ap) => (
                            <Link
                              key={ap.pageId}
                              href={ap.path}
                              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[#E2DBD0] bg-white text-xs sm:text-sm font-medium text-[#1F241E] hover:border-[#3F4A38] hover:text-[#3F4A38] transition-colors"
                            >
                              <span className="truncate">{ap.h1}</span>
                              <span aria-hidden="true" className="text-[#5A6550] shrink-0">→</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {section.allLinkLabel && section.allLinkHref && (
                      <div className="pt-1">
                        <Link
                          href={section.allLinkHref}
                          className="inline-flex items-center justify-center rounded-full border border-[#3F4A38] bg-white px-6 py-3 text-sm font-semibold text-[#1F241E] hover:bg-[#3F4A38] hover:text-white transition-colors"
                        >
                          {section.allLinkLabel}
                        </Link>
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (section.variant === 'directory') {
              const GROUP_ORDER = ['서울특별시', '경기도', '인천광역시', '기타 확인된 지역'];
              const grouped = new Map<string, PageDocument[]>();

              for (const ap of areaPages) {
                const reg = ap.regionId
                  ? regions.find((r) => r.regionId === ap.regionId)
                  : undefined;
                const parentReg = reg?.parentRegionId
                  ? regions.find((r) => r.regionId === reg.parentRegionId)
                  : undefined;
                const groupLabel = parentReg?.fullName || (reg?.level === 'SIDO' ? reg.fullName : '기타 확인된 지역');
                const bucket = grouped.get(groupLabel) ?? [];
                bucket.push(ap);
                grouped.set(groupLabel, bucket);
              }

              const orderedGroups = Array.from(grouped.entries()).sort(([a], [b]) => {
                const idxA = GROUP_ORDER.indexOf(a);
                const idxB = GROUP_ORDER.indexOf(b);
                return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
              });

              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-14 sm:py-20 bg-white border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-8 text-left">
                    <div className="max-w-2xl space-y-2.5">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    {orderedGroups.length > 0 ? (
                      <div className="space-y-6">
                        {orderedGroups.map(([groupName, groupPages]) => (
                          <div
                            key={groupName}
                            className="rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF] p-6 sm:p-8 space-y-5"
                          >
                            <div className="flex items-center justify-between gap-3 border-b border-[#E2DBD0] pb-3.5">
                              <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                                {groupName}
                              </h3>
                              <span className="text-xs font-semibold text-[#5A6550]">
                                등록 지역 {groupPages.length}곳
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {groupPages.map((ap) => {
                                const rid = ap.regionId;
                                const balconyPage = rid
                                  ? allPages.find(
                                      (p) =>
                                        p.pageType === 'SERVICE_AREA' &&
                                        p.regionId === rid &&
                                        p.serviceIds?.[0] === 'balcony' &&
                                        isPageAccessible(p, includeUnpublished)
                                    )
                                  : undefined;
                                const recoatingPage = rid
                                  ? allPages.find(
                                      (p) =>
                                        p.pageType === 'SERVICE_AREA' &&
                                        p.regionId === rid &&
                                        p.serviceIds?.[0] === 'recoating' &&
                                        isPageAccessible(p, includeUnpublished)
                                    )
                                  : undefined;
                                const childDongCount = rid
                                  ? allPages.filter((p) => {
                                      if (p.pageType !== 'AREA' || !p.regionId || !isPageAccessible(p, includeUnpublished)) return false;
                                      const cReg = regions.find((r) => r.regionId === p.regionId);
                                      return cReg?.parentRegionId === rid;
                                    }).length
                                  : 0;
                                const regionMeta = rid ? regions.find((r) => r.regionId === rid) : undefined;
                                const districtHeading = regionMeta
                                  ? `${regionMeta.sido} ${regionMeta.name}`
                                  : ap.navigation?.cardLabel || ap.h1;

                                const isSingleServiceHub = Boolean(isSidoHubPage && page.pageType === 'SERVICE_AREA' && targetServiceSlug);
                                const singleServiceLabel =
                                  targetServiceSlug === 'balcony' ? '베란다 탄성코트 안내 보기' : '탄성코트 재시공 안내 보기';
                                const childSectionAnchor = isSingleServiceHub
                                  ? `${ap.path}#${rid}-${targetServiceSlug}-links`
                                  : `${ap.path}#${rid}-related-regions`;

                                return (
                                  <article
                                    key={ap.pageId}
                                    className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2DBD0] bg-white p-5 sm:p-6 hover:border-[#3F4A38] hover:shadow-sm transition-all"
                                  >
                                    <div className="space-y-3">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F6F4EF] text-xs font-semibold text-[#3F4A38]">
                                          {ap.primaryKeyword}
                                        </span>
                                        {childDongCount > 0 && (
                                          <span className="text-[11px] font-medium text-[#787268]">
                                            하위 동 {childDongCount}곳
                                          </span>
                                        )}
                                      </div>

                                      <h4 className="text-lg sm:text-xl font-bold text-[#1F241E] leading-snug break-keep">
                                        <Link href={ap.path} className="hover:text-[#3F4A38] transition-colors">
                                          {districtHeading}
                                        </Link>
                                      </h4>

                                      {isSingleServiceHub ? (
                                        <Link
                                          href={ap.path}
                                          className="flex items-center justify-between rounded-lg bg-[#F6F4EF] px-3 py-2.5 text-sm font-semibold text-[#1F241E] hover:bg-[#E9EFE5] hover:text-[#283024] transition-colors"
                                        >
                                          <span>{singleServiceLabel}</span>
                                          <span aria-hidden="true" className="text-[#5A6550]">→</span>
                                        </Link>
                                      ) : (
                                        <nav
                                          aria-label={`${districtHeading} 시공 작업명 탐색`}
                                          className="flex flex-col gap-1.5 pt-1"
                                        >
                                          <Link
                                            href={ap.path}
                                            className="flex items-center justify-between rounded-lg bg-[#F6F4EF] px-3 py-2 text-sm font-semibold text-[#1F241E] hover:bg-[#E9EFE5] hover:text-[#283024] transition-colors"
                                          >
                                            <span>탄성코트</span>
                                            <span aria-hidden="true" className="text-[#5A6550]">→</span>
                                          </Link>
                                          {balconyPage && (
                                            <Link
                                              href={balconyPage.path}
                                              className="flex items-center justify-between rounded-lg bg-[#F6F4EF] px-3 py-2 text-sm font-semibold text-[#1F241E] hover:bg-[#E9EFE5] hover:text-[#283024] transition-colors"
                                            >
                                              <span>베란다 탄성코트</span>
                                              <span aria-hidden="true" className="text-[#5A6550]">→</span>
                                            </Link>
                                          )}
                                          {recoatingPage && (
                                            <Link
                                              href={recoatingPage.path}
                                              className="flex items-center justify-between rounded-lg bg-[#F6F4EF] px-3 py-2 text-sm font-semibold text-[#1F241E] hover:bg-[#E9EFE5] hover:text-[#283024] transition-colors"
                                            >
                                              <span>탄성코트 재시공</span>
                                              <span aria-hidden="true" className="text-[#5A6550]">→</span>
                                            </Link>
                                          )}
                                        </nav>
                                      )}
                                    </div>

                                    {childDongCount > 0 && (
                                      <Link
                                        href={childSectionAnchor}
                                        className="text-xs font-semibold text-[#3F4A38] pt-2.5 border-t border-[#F0ECE3] hover:underline"
                                      >
                                        하위 지역 {childDongCount}곳 보기 →
                                      </Link>
                                    )}
                                  </article>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : isSidoHubPage ? (
                      <div className="rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF] p-6 sm:p-8 space-y-2">
                        <p className="text-sm sm:text-[15px] font-semibold text-[#1F241E]">
                          등록된 하위 시·구별 상세 안내 문서를 순차 준비 중입니다.
                        </p>
                        <p className="text-sm text-[#57524A] leading-relaxed">
                          개별 시·구 문서가 운영자 검수를 거쳐 등록되면 이곳에 자동으로 목록이 표시됩니다. 현재도 시공 희망 공간의 벽면 사진을 보내주시면 방문 가능 일정과 작업 범위를 상담 시 확인해 드립니다.
                        </p>
                      </div>
                    ) : null}

                    {section.coverageNote && (
                      <p className="text-xs sm:text-[13px] text-[#787268] leading-relaxed">
                        ※ {section.coverageNote}
                      </p>
                    )}
                  </div>
                </section>
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-12 sm:py-16 bg-[#F6F4EF] border-b border-[#E2DBD0]"
              >
                <div className="v2-container space-y-5 text-left">
                  <div className="max-w-2xl space-y-1.5">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  {areaPages.length > 0 ? (
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      {areaPages.map((ap) => (
                        <Link
                          key={ap.pageId}
                          href={ap.path}
                          className="px-4 py-2 rounded border border-[#E2DBD0] bg-white text-sm font-medium text-[#1F241E] hover:border-[#3F4A38] transition-colors"
                        >
                          {ap.h1}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    section.coverageNote && (
                      <p className="text-sm text-[#57524A] bg-white border border-[#E2DBD0] rounded-md px-5 py-4 leading-relaxed">
                        {section.coverageNote}
                      </p>
                    )
                  )}
                </div>
              </section>
            );
          }

          case 'faq': {
            if (section.variant === 'split') {
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 lg:py-28 bg-white border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start text-left">
                    <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[36px] lg:text-[40px] font-bold tracking-tight leading-[1.22] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[16px] text-[#57524A] leading-relaxed">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="lg:col-span-8 divide-y divide-[#E2DBD0] border-t border-b border-[#E2DBD0]">
                      {section.items.map((item, idx) => (
                        <details key={idx} open={idx === 0} className="group py-5">
                          <summary className="flex items-center justify-between gap-4 cursor-pointer text-[16px] sm:text-[17px] font-bold text-[#1F241E] hover:text-[#3F4A38] list-none">
                            <span>{item.question}</span>
                            <span
                              aria-hidden="true"
                              className="w-7 h-7 rounded-full border border-[#E2DBD0] flex items-center justify-center text-xs text-[#57524A] shrink-0 group-open:rotate-180 transition-transform"
                            >
                              ▼
                            </span>
                          </summary>
                          <p className="pt-3.5 pr-8 text-[15px] sm:text-[16px] text-[#57524A] leading-[1.7]">
                            {item.answer}
                          </p>
                        </details>
                      ))}
                    </div>
                  </div>
                </section>
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-4xl space-y-8 text-left">
                  <div className="space-y-1.5">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  <div className="divide-y divide-[#E2DBD0] border-t border-b border-[#E2DBD0]">
                    {section.items.map((item, idx) => (
                      <details key={idx} open={idx === 0} className="group py-4">
                        <summary className="flex items-center justify-between gap-4 cursor-pointer text-[15px] sm:text-base font-bold text-[#1F241E] hover:text-[#3F4A38]">
                          <span>{item.question}</span>
                          <span
                            aria-hidden="true"
                            className="text-xs text-[#787268] shrink-0 group-open:rotate-180 transition-transform"
                          >
                            ▼
                          </span>
                        </summary>
                        <p className="pt-3 pr-6 text-sm text-[#57524A] leading-relaxed">
                          {item.answer}
                        </p>
                      </details>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          case 'cta': {
            const ctaBg = getApprovedMediaAsset('consultation-work-bg', media);
            const ctaBackgroundLayers = ctaBg ? (
              <>
                <img
                  src={ctaBg.filePath}
                  alt=""
                  aria-hidden="true"
                  width={ctaBg.width}
                  height={ctaBg.height}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-[center_58%] sm:object-center pointer-events-none select-none"
                />
                {/* PC horizontal olive-charcoal gradient: subtle photo texture on edges, strong center contrast */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(90deg, rgba(40,48,36,0.64) 0%, rgba(40,48,36,0.88) 50%, rgba(40,48,36,0.64) 100%)',
                  }}
                />
                {/* Mobile vertical olive-charcoal gradient: keeps left-aligned text & buttons highly legible */}
                <div
                  aria-hidden="true"
                  className="sm:hidden absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(180deg, rgba(40,48,36,0.82) 0%, rgba(40,48,36,0.88) 55%, rgba(40,48,36,0.84) 100%)',
                  }}
                />
              </>
            ) : null;

            if (section.variant === 'portfolio') {
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="relative overflow-hidden w-full py-16 sm:py-24 bg-[#283024] text-[#F6F4EF]"
                >
                  {ctaBackgroundLayers}
                  <div className="relative z-10 v2-container max-w-[1000px] text-left sm:text-center space-y-6">
                    <h2
                      id={`${section.id}-heading`}
                      className="text-[28px] sm:text-[40px] font-bold tracking-tight leading-[1.22] text-white break-keep"
                    >
                      {section.heading}
                    </h2>
                    <p className="text-[15px] sm:text-[17px] text-[#E2DBD0] max-w-xl sm:mx-auto leading-relaxed">
                      {section.description}
                    </p>
                    <div className="pt-2 flex flex-wrap sm:justify-center gap-3">
                      {SITE_CONFIG_V2.kakaoConsultUrl && (
                        <a
                          href={SITE_CONFIG_V2.kakaoConsultUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          {...buildCtaDataAttributes(measurementCtx, 'kakao', `cta:${section.id}`)}
                          className="inline-flex items-center justify-center rounded-full bg-white text-[#1F241E] font-bold px-7 py-3.5 text-sm sm:text-[15px] hover:bg-[#F6F4EF] transition-colors"
                        >
                          카카오톡 사진 상담
                        </a>
                      )}
                      {SITE_CONFIG_V2.phone && (
                        <a
                          href={SITE_CONFIG_V2.phoneHref || `tel:${SITE_CONFIG_V2.phone}`}
                          {...buildCtaDataAttributes(measurementCtx, 'phone', `cta:${section.id}`)}
                          className="inline-flex items-center justify-center rounded-full border border-white/40 bg-white/10 text-white font-semibold px-7 py-3.5 text-sm sm:text-[15px] hover:bg-white/20 transition-colors"
                        >
                          전화 상담 ({SITE_CONFIG_V2.phone})
                        </a>
                      )}
                    </div>
                  </div>
                </section>
              );
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="relative overflow-hidden w-full py-14 sm:py-20 bg-[#283024] text-[#F6F4EF]"
              >
                {ctaBackgroundLayers}
                <div className="relative z-10 v2-container max-w-4xl text-left sm:text-center space-y-5">
                  <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#B5C4A8]">
                    CONSULTATION
                  </p>
                  <h2 id={`${section.id}-heading`} className="v2-heading-section text-white">
                    {section.heading}
                  </h2>
                  <p className="text-sm sm:text-base text-[#E2DBD0] max-w-xl sm:mx-auto leading-relaxed">
                    {section.description}
                  </p>
                  <div className="pt-2 flex sm:justify-center">
                    <V2CtaButtons location={`cta:${section.id}`} measurementCtx={measurementCtx} />
                  </div>
                </div>
              </section>
            );
          }

          case 'estimate_guide': {
            const renderFactorIcon = (icon: 'space' | 'area' | 'wall_state' | 'prep_tool' | 'wall_repair' | 'appliance' | 'residence') => {
              switch (icon) {
                case 'space':
                  return (
                    <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <rect x="3" y="4" width="18" height="16" rx="1.5" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 11h10M13 4v16M13 13h8" />
                    </svg>
                  );
                case 'area':
                  return (
                    <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h8M12 8v8" />
                    </svg>
                  );
                case 'wall_state':
                  return (
                    <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <rect x="3" y="4" width="18" height="16" rx="1.5" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v4l-2 3 3 3-1.5 6" />
                    </svg>
                  );
                case 'prep_tool':
                  return (
                    <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l4-6h6l4 6H5z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 10v3.5a2 2 0 004 0V10" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15.5V20" />
                    </svg>
                  );
                case 'wall_repair':
                  return (
                    <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <rect x="3" y="5" width="18" height="14" rx="1.5" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M9 10v9M15 5v5" />
                    </svg>
                  );
                case 'appliance':
                  return (
                    <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <rect x="4" y="3" width="16" height="18" rx="2" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 8h16" />
                      <circle cx="12" cy="14" r="3.5" />
                      <circle cx="8" cy="5.5" r="0.6" fill="currentColor" />
                      <circle cx="10.5" cy="5.5" r="0.6" fill="currentColor" />
                    </svg>
                  );
                case 'residence':
                  return (
                    <svg className="w-6 h-6 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 4l9 6.5M5.5 9.5V19h13V9.5" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 19v-5h5v5" />
                    </svg>
                  );
              }
            };

            const renderPrepIcon = (icon: 'camera' | 'zoom' | 'calendar') => {
              if (icon === 'camera') {
                return (
                  <svg className="w-5 h-5 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 8a2 2 0 012-2h2.2l1.3-1.6A1.5 1.5 0 0110.7 4h2.6a1.5 1.5 0 011.2.4L15.8 6H18a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V8z" />
                    <circle cx="12" cy="13" r="3.2" />
                  </svg>
                );
              }
              if (icon === 'zoom') {
                return (
                  <svg className="w-5 h-5 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                    <circle cx="11" cy="11" r="6.5" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 16l4 4M11 8.5v5M8.5 11h5" />
                  </svg>
                );
              }
              return (
                <svg className="w-5 h-5 text-[#3F4A38]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 3v4M8 3v4M3 10h18" />
                </svg>
              );
            };

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-16 sm:py-24 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-[1240px] space-y-10 sm:space-y-12 text-left">
                  <div className="max-w-2xl space-y-3">
                    <h2
                      id={`${section.id}-heading`}
                      className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                    >
                      {section.heading}
                    </h2>
                    <div className="space-y-1.5 text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                      {section.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                  </div>

                  {/* 6 Estimate Factor Cards: 3x2 PC, 2-col Mobile (360px+), 1-col ultra-narrow (320px) */}
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6">
                    {section.items.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-[#E2DBD0] bg-[#FAF8F4] p-4 sm:p-6 space-y-3"
                      >
                        <div className="w-11 h-11 rounded-xl bg-white border border-[#E2DBD0] flex items-center justify-center">
                          {renderFactorIcon(item.icon)}
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="text-[15px] sm:text-lg font-bold text-[#1F241E] leading-snug break-keep">
                            {item.title}
                          </h3>
                          <p className="text-[13px] sm:text-sm text-[#57524A] leading-relaxed break-keep">
                            {item.description}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>

                  {/* Consultation Preparation Sub-block */}
                  {section.preparation && (
                    <div className="rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF] p-6 sm:p-8 lg:p-10 space-y-6">
                      <div className="max-w-2xl space-y-2">
                        <h3 className="text-lg sm:text-[22px] font-bold text-[#1F241E] tracking-tight break-keep">
                          {section.preparation.heading}
                        </h3>
                        <p className="text-sm sm:text-[15px] text-[#57524A] leading-relaxed break-keep">
                          {section.preparation.description}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 pt-2 border-t border-[#E2DBD0]">
                        {section.preparation.items.map((prep) => (
                          <div key={prep.step} className="flex sm:flex-col items-start gap-3.5 sm:gap-3 pt-2">
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="w-10 h-10 rounded-xl bg-white border border-[#E2DBD0] flex items-center justify-center">
                                {renderPrepIcon(prep.icon)}
                              </span>
                              <span className="text-xs font-mono font-bold text-[#3F4A38]">
                                {prep.step}
                              </span>
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-[15px] sm:text-base font-bold text-[#1F241E] leading-snug break-keep">
                                {prep.title}
                              </h4>
                              <p className="text-xs sm:text-sm text-[#57524A] leading-relaxed break-keep">
                                {prep.description}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          }

          case 'service_coverage_map': {
            const mapImg = getApprovedMediaAsset(section.imageId, media);
            const headingLines = section.heading.split('\n');
            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 lg:py-24 bg-[#F6F4EF] border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-[1240px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-center text-left">
                  {/* Heading + Paragraphs */}
                  <div
                    className={
                      mapImg
                        ? 'lg:col-span-6 lg:col-start-7 lg:row-start-1 space-y-4'
                        : 'lg:col-span-6 space-y-4'
                    }
                  >
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2
                      id={`${section.id}-heading`}
                      className="text-[28px] sm:text-[36px] lg:text-[40px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                    >
                      {headingLines.map((line, i) => (
                        <React.Fragment key={i}>
                          {line}
                          {i < headingLines.length - 1 && <br />}
                        </React.Fragment>
                      ))}
                    </h2>
                    <div className="space-y-2.5 text-[15px] sm:text-[17px] text-[#57524A] leading-[1.7] break-keep">
                      {section.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                  </div>

                  {/* Optional Coverage Map Image (shown only when image rights are approvedForPublic) */}
                  {mapImg && (
                    <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:row-span-2">
                      <figure className="space-y-2.5">
                        <div className="rounded-2xl border border-[#E2DBD0] bg-[#FBF9F5] p-4 sm:p-6 flex items-center justify-center overflow-hidden">
                          <img
                            src={mapImg.filePath}
                            alt={section.imageAlt || mapImg.defaultAlt}
                            width={mapImg.width}
                            height={mapImg.height}
                            loading="lazy"
                            className="w-full max-w-[460px] h-auto object-contain"
                          />
                        </div>
                        {section.caption && (
                          <figcaption className="text-xs text-[#6F6A61] text-center">
                            {section.caption}
                          </figcaption>
                        )}
                      </figure>
                    </div>
                  )}

                  {/* 3 Metropolitan Region Legend Items & Links */}
                  <div
                    className={
                      mapImg
                        ? 'lg:col-span-6 lg:col-start-7 lg:row-start-2 space-y-3'
                        : 'lg:col-span-6 space-y-3'
                    }
                  >
                    {section.regions.map((item) => {
                      const isActive =
                        Boolean(section.activeRegionId) && section.activeRegionId === item.regionId;
                      const targetPage =
                        !isActive && item.href
                          ? allPages.find(
                              (p) => p.path === item.href && isPageAccessible(p, includeUnpublished)
                            )
                          : undefined;
                      const resolvedHref = targetPage?.path;

                      const innerContent = (
                        <>
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white shadow-sm"
                              style={{ backgroundColor: item.swatchColor }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[15px] sm:text-[16px] font-bold text-[#1F241E]">
                                  {item.label}
                                </span>
                                {isActive && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#3F4A38] text-white text-[11px] font-semibold">
                                    현재 지역
                                  </span>
                                )}
                              </div>
                              <p className="text-[13px] sm:text-[14px] text-[#57524A] mt-0.5">
                                {item.summary}
                              </p>
                            </div>
                          </div>
                          {resolvedHref && (
                            <span
                              aria-hidden="true"
                              className="text-sm font-semibold text-[#3F4A38] shrink-0"
                            >
                              →
                            </span>
                          )}
                        </>
                      );

                      if (resolvedHref) {
                        return (
                          <Link
                            key={item.regionId}
                            href={resolvedHref}
                            className="flex items-center justify-between gap-4 rounded-xl border border-[#E2DBD0] bg-white px-4 sm:px-5 py-3.5 hover:border-[#3F4A38] transition-colors"
                          >
                            {innerContent}
                          </Link>
                        );
                      }

                      return (
                        <div
                          key={item.regionId}
                          aria-current={isActive ? 'location' : undefined}
                          className={
                            isActive
                              ? 'flex items-center justify-between gap-4 rounded-xl border-2 border-[#3F4A38] bg-[#EEF1EA] px-4 sm:px-5 py-3.5'
                              : 'flex items-center justify-between gap-4 rounded-xl border border-[#E2DBD0] bg-white px-4 sm:px-5 py-3.5'
                          }
                        >
                          {innerContent}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          }

          case 'wall_prep_diagram': {
            const diagramImg = getApprovedMediaAsset(section.diagram.imageId, media);
            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-16 sm:py-24 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-[1240px] space-y-8 sm:space-y-10 text-left">
                  <div className="max-w-2xl space-y-3">
                    <h2
                      id={`${section.id}-heading`}
                      className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                    >
                      {section.heading}
                    </h2>
                    <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                      {section.description}
                    </p>
                  </div>

                  {diagramImg ? (
                    <figure className="w-full max-w-[960px] mx-auto space-y-3">
                      <div className="rounded-2xl border border-[#E2DBD0] bg-[#FAF8F4] overflow-hidden">
                        <img
                          src={diagramImg.filePath}
                          alt={section.diagram.imageAlt || diagramImg.defaultAlt}
                          width={diagramImg.width}
                          height={diagramImg.height}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-auto object-contain block"
                        />
                      </div>
                      <figcaption className="text-xs sm:text-[13px] text-[#787268] text-center">
                        {section.diagram.note}
                      </figcaption>
                      <div className="sr-only">
                        <p>
                          {section.diagram.leftTitle}: {section.diagram.leftLayers.join(' → ')} ({section.diagram.leftCaption})
                        </p>
                        <p>
                          {section.diagram.rightTitle}: {section.diagram.rightLayers.join(' → ')} ({section.diagram.rightCaption})
                        </p>
                      </div>
                    </figure>
                  ) : (
                    <div className="max-w-[820px] mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#E2DBD0] bg-[#FAF8F4] p-5 space-y-2">
                        <p className="text-xs font-bold text-[#7A4A3A]">{section.diagram.leftTitle}</p>
                        <ul className="space-y-1.5 text-xs text-[#57524A]">
                          {section.diagram.leftLayers.map((l, i) => (
                            <li key={i}>{l}</li>
                          ))}
                        </ul>
                        <p className="text-xs font-semibold text-[#7A4A3A] pt-1">{section.diagram.leftCaption}</p>
                      </div>
                      <div className="rounded-xl border border-[#3F4A38]/40 bg-[#F6F4EF] p-5 space-y-2">
                        <p className="text-xs font-bold text-[#283024]">{section.diagram.rightTitle}</p>
                        <ul className="space-y-1.5 text-xs text-[#1F241E]">
                          {section.diagram.rightLayers.map((l, i) => (
                            <li key={i}>{l}</li>
                          ))}
                        </ul>
                        <p className="text-xs font-semibold text-[#283024] pt-1">{section.diagram.rightCaption}</p>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          }

          case 'bento_grid': {
            const spanClasses: Record<string, string> = {
              wide: 'lg:col-span-7',
              medium: 'lg:col-span-6',
              narrow: 'lg:col-span-5',
            };
            const headingLines = section.heading.split('\n');
            const renderBentoIcon = (icon: 'wall_check' | 'shield_protect', isDark: boolean) => {
              const strokeClass = isDark ? 'text-[#DCE6D3]' : 'text-[#3F4A38]';
              const bgClass = isDark
                ? 'bg-white/10 border-white/20'
                : 'bg-white border-[#E2DBD0]';
              return (
                <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${bgClass} ${strokeClass}`}>
                  {icon === 'wall_check' ? (
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <circle cx="11" cy="11" r="6.5" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M20 20l-4.2-4.2M8.5 11l1.8 1.8 3.4-3.6" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v5.5c0 4.4-3 7.7-7 9.5-4-1.8-7-5.1-7-9.5V6l7-3z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
                    </svg>
                  )}
                </div>
              );
            };
            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-16 sm:py-24 lg:py-28 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-[1240px] space-y-10 sm:space-y-12 text-left">
                  <div className="max-w-2xl space-y-3">
                    <h2
                      id={`${section.id}-heading`}
                      className="text-[28px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                    >
                      {headingLines.map((line, i) => (
                        <React.Fragment key={i}>
                          {line}
                          {i < headingLines.length - 1 && <br />}
                        </React.Fragment>
                      ))}
                    </h2>
                    {section.paragraphs && section.paragraphs.length > 0 ? (
                      <div className="space-y-2 text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed break-keep">
                        {section.paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    ) : (
                      section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed">
                          {section.subtitle}
                        </p>
                      )
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
                    {section.items.map((item) => {
                      const colClass = spanClasses[item.span] || 'lg:col-span-6';
                      const img = item.imageId ? getApprovedMediaAsset(item.imageId, media) : null;

                      if (item.kind === 'photo' && img) {
                        return (
                          <article
                            key={item.id}
                            className={`${colClass} relative overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#1F241E] min-h-[260px] sm:min-h-[340px] flex items-end`}
                          >
                            <img
                              src={img.filePath}
                              alt={item.imageAlt || img.defaultAlt}
                              width={img.width}
                              height={img.height}
                              loading="lazy"
                              className="absolute inset-0 w-full h-full object-cover object-center"
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-[#1A2018]/88 via-[#1A2018]/35 to-transparent"
                            />
                            <div className="relative z-10 p-6 sm:p-8 space-y-1.5 max-w-lg">
                              {item.label && (
                                <p className="text-xs font-semibold text-white/80 tracking-wide">
                                  {item.label}
                                </p>
                              )}
                              <h3 className="text-xl sm:text-[23px] font-bold text-white leading-snug">
                                {item.title}
                              </h3>
                              <p className="text-sm text-white/90 leading-relaxed break-keep">
                                {item.description}
                              </p>
                            </div>
                          </article>
                        );
                      }

                      const isDark = item.kind === 'dark' || item.kind === 'olive';
                      const toneClasses =
                        item.kind === 'dark'
                          ? 'bg-[#283024] text-white border-[#283024]'
                          : item.kind === 'olive'
                            ? 'bg-[#3F4A38] text-white border-[#3F4A38]'
                            : 'bg-[#F6F4EF] text-[#1F241E] border-[#E2DBD0]';
                      const subTone =
                        item.kind === 'stone' ? 'text-[#57524A]' : 'text-white/85';
                      const labelTone =
                        item.kind === 'stone' ? 'text-[#5A6550]' : 'text-[#C8D4BD]';

                      return (
                        <article
                          key={item.id}
                          className={`${colClass} rounded-2xl border p-6 sm:p-8 flex flex-col justify-between gap-5 lg:min-h-[270px] ${toneClasses}`}
                        >
                          <div className="space-y-3">
                            {item.icon && renderBentoIcon(item.icon, isDark)}
                            {item.label && (
                              <p className={`text-xs font-semibold tracking-wide ${labelTone}`}>
                                {item.label}
                              </p>
                            )}
                            <h3 className="text-xl sm:text-[24px] font-bold leading-snug break-keep">
                              {item.title}
                            </h3>
                            <p className={`text-sm sm:text-[15px] leading-[1.7] break-keep ${subTone}`}>
                              {item.description}
                            </p>
                          </div>

                          {item.diagram && (() => {
                            const diagramImg = item.diagram.imageId
                              ? getApprovedMediaAsset(item.diagram.imageId, media)
                              : null;

                            if (diagramImg) {
                              return (
                                <figure className="space-y-2.5 pt-1 -mx-2 sm:mx-0">
                                  <div className="w-full overflow-hidden rounded-xl border border-[#E2DBD0] bg-white">
                                    <img
                                      src={diagramImg.filePath}
                                      alt={item.diagram.imageAlt || diagramImg.defaultAlt}
                                      width={diagramImg.width}
                                      height={diagramImg.height}
                                      loading="lazy"
                                      className="w-full h-auto object-contain block"
                                    />
                                  </div>
                                  <figcaption className="text-[11px] sm:text-xs text-[#787268] leading-relaxed px-2 sm:px-0">
                                    {item.diagram.note}
                                  </figcaption>
                                  <div className="sr-only">
                                    <p>
                                      {item.diagram.leftTitle}: {item.diagram.leftLayers.join(' → ')} ({item.diagram.leftCaption})
                                    </p>
                                    <p>
                                      {item.diagram.rightTitle}: {item.diagram.rightLayers.join(' → ')} ({item.diagram.rightCaption})
                                    </p>
                                  </div>
                                </figure>
                              );
                            }

                            return (
                              <div className="space-y-3 pt-1">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {/* Left: 단순 덧칠 */}
                                  <div className="rounded-xl border border-[#DFD8CC] bg-white p-4 space-y-2.5">
                                    <p className="text-xs font-bold text-[#7A3E3E]">
                                      {item.diagram.leftTitle}
                                    </p>
                                    <div className="space-y-1.5" role="list" aria-label={item.diagram.leftTitle}>
                                      {item.diagram.leftLayers.map((layer, idx) => (
                                        <div
                                          key={idx}
                                          role="listitem"
                                          className={`rounded-md px-3 py-2 text-xs font-semibold text-center border ${
                                            idx === 0
                                              ? 'bg-[#F6F4EF] border-[#D8D1C4] text-[#46423B]'
                                              : idx === 1
                                                ? 'bg-[#FBECEC] border-[#E5B8B8] border-dashed text-[#8A3A3A]'
                                                : 'bg-[#ECEAE4] border-[#D5D0C5] text-[#57524A]'
                                          }`}
                                        >
                                          {layer}
                                        </div>
                                      ))}
                                    </div>
                                    <p className="text-[11px] sm:text-xs font-medium text-[#8A3A3A] text-center pt-0.5">
                                      {item.diagram.leftCaption}
                                    </p>
                                  </div>

                                  {/* Right: 올케어 시공 */}
                                  <div className="rounded-xl border border-[#C7D4BE] bg-white p-4 space-y-2.5">
                                    <p className="text-xs font-bold text-[#3F4A38]">
                                      {item.diagram.rightTitle}
                                    </p>
                                    <div className="space-y-1.5" role="list" aria-label={item.diagram.rightTitle}>
                                      {item.diagram.rightLayers.map((layer, idx) => (
                                        <div
                                          key={idx}
                                          role="listitem"
                                          className={`rounded-md px-3 py-2 text-xs font-semibold text-center border ${
                                            idx === 0
                                              ? 'bg-[#3F4A38] border-[#3F4A38] text-white'
                                              : idx === 1
                                                ? 'bg-[#E9EFE5] border-[#BFCFBA] text-[#283024]'
                                                : 'bg-[#ECEAE4] border-[#D5D0C5] text-[#57524A]'
                                          }`}
                                        >
                                          {layer}
                                        </div>
                                      ))}
                                    </div>
                                    <p className="text-[11px] sm:text-xs font-semibold text-[#3F4A38] text-center pt-0.5">
                                      {item.diagram.rightCaption}
                                    </p>
                                  </div>
                                </div>
                                <p className="text-[11px] text-[#787268] leading-relaxed">
                                  {item.diagram.note}
                                </p>
                              </div>
                            );
                          })()}

                          {item.links && item.links.length > 0 && (
                            <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-2">
                              {item.links.map((lnk) => (
                                <Link
                                  key={lnk.href}
                                  href={lnk.href}
                                  className="inline-flex items-center justify-center rounded-full bg-white text-[#1F241E] px-4 py-2.5 text-xs sm:text-sm font-bold hover:bg-[#F6F4EF] transition-colors"
                                >
                                  {lnk.label}
                                </Link>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  {section.cautionNote && (
                    <p className="text-xs sm:text-[13px] text-[#787268] leading-relaxed pt-1">
                      ※ {section.cautionNote}
                    </p>
                  )}
                </div>
              </section>
            );
          }

          case 'case_summary': {
            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-10 sm:py-12 bg-white border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-3xl space-y-5 text-left">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                      SITE OVERVIEW
                    </p>
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 rounded-lg border border-[#E2DBD0] bg-[#F6F4EF] p-5 sm:p-6">
                    {section.items.map((item, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <dt className="text-xs font-semibold text-[#787268]">{item.label}</dt>
                        <dd className="text-sm font-semibold text-[#1F241E]">{item.value}</dd>
                      </div>
                    ))}
                  </dl>

                  {section.sourceNotice && (
                    <p className="text-xs text-[#787268] leading-relaxed">
                      ※ {section.sourceNotice}
                    </p>
                  )}
                </div>
              </section>
            );
          }

          case 'gallery': {
            const PHASE_LABELS: Record<string, string> = {
              BEFORE: '시공 전',
              DURING: '작업 과정',
              AFTER: '시공 후',
              OVERVIEW: '현장 기록',
            };
            const validItems = section.items
              .map((it) => ({
                ...it,
                asset: getApprovedMediaAsset(it.imageId, media),
              }))
              .filter((it) => Boolean(it.asset));

            if (validItems.length > 0 && section.variant === 'asymmetric') {
              const [first, ...rest] = validItems;
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="w-full py-16 sm:py-24 bg-white border-b border-[#E2DBD0]"
                >
                  <div className="v2-container max-w-[1240px] space-y-10 text-left">
                    <div className="max-w-2xl space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                      <figure className="lg:col-span-7 space-y-3">
                        <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF]">
                          <img
                            src={first.asset!.filePath}
                            alt={first.alt || first.asset!.defaultAlt}
                            width={first.asset!.width}
                            height={first.asset!.height}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <figcaption className="space-y-1 pt-1">
                          <h3 className="text-lg sm:text-xl font-bold text-[#1F241E]">
                            {first.title || first.badgeLabel}
                          </h3>
                          <p className="text-sm sm:text-[15px] text-[#57524A] leading-relaxed">
                            {first.caption}
                          </p>
                        </figcaption>
                      </figure>

                      <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
                        {rest.map((it) => (
                          <figure key={it.id} className="space-y-2.5">
                            <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#F6F4EF]">
                              <img
                                src={it.asset!.filePath}
                                alt={it.alt || it.asset!.defaultAlt}
                                width={it.asset!.width}
                                height={it.asset!.height}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <figcaption className="space-y-0.5">
                              <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                                {it.title || it.badgeLabel}
                              </h3>
                              <p className="text-sm text-[#57524A] leading-relaxed">
                                {it.caption}
                              </p>
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              );
            }

            if (validItems.length > 0 && (section.variant === 'process_strip' || section.variant === 'work_gallery')) {
              const isStrip = section.variant === 'process_strip';
              return (
                <section
                  id={section.id}
                  key={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className={`w-full py-16 sm:py-24 border-b border-[#E2DBD0] ${
                    isStrip ? 'bg-[#F6F4EF]' : 'bg-white'
                  }`}
                >
                  <div className="v2-container max-w-[1240px] space-y-10 text-left">
                    <div className="max-w-2xl space-y-3">
                      <h2
                        id={`${section.id}-heading`}
                        className="text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.2] text-[#1F241E] break-keep"
                      >
                        {section.heading}
                      </h2>
                      {section.subtitle && (
                        <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed">
                          {section.subtitle}
                        </p>
                      )}
                    </div>

                    <div
                      className={`grid grid-cols-1 gap-6 ${
                        isStrip ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2'
                      }`}
                    >
                      {validItems.map((it) => (
                        <figure key={it.id} className="space-y-3">
                          <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#EAE5DC]">
                            <img
                              src={it.asset!.filePath}
                              alt={it.alt || it.asset!.defaultAlt}
                              width={it.asset!.width}
                              height={it.asset!.height}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <figcaption className="space-y-1">
                            {it.badgeLabel && (
                              <span className="inline-block text-xs font-mono font-bold text-[#3F4A38]">
                                {it.badgeLabel}
                              </span>
                            )}
                            {it.title && (
                              <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                                {it.title}
                              </h3>
                            )}
                            <p className="text-sm text-[#57524A] leading-relaxed">
                              {it.caption}
                            </p>
                          </figcaption>
                        </figure>
                      ))}
                    </div>

                    {section.disclaimer && (
                      <p className="text-xs sm:text-[13px] text-[#787268] leading-relaxed">
                        ※ {section.disclaimer}
                      </p>
                    )}
                  </div>
                </section>
              );
            }

            if (validItems.length === 0 && !includeUnpublished) {
              return null;
            }

            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-12 sm:py-16 bg-[#F6F4EF] border-b border-[#E2DBD0]"
              >
                <div className="v2-container max-w-3xl space-y-6 text-left">
                  <div className="space-y-1.5">
                    {section.eyebrow && (
                      <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#5A6550]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h2 id={`${section.id}-heading`} className="v2-heading-section text-[#1F241E]">
                      {section.heading}
                    </h2>
                    {section.subtitle && (
                      <p className="v2-body text-[#57524A]">{section.subtitle}</p>
                    )}
                  </div>

                  {validItems.length > 0 ? (
                    <div className="space-y-8">
                      {validItems.map((it) => (
                        <figure key={it.id} className="space-y-2.5">
                          <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#E2DBD0] bg-white">
                            <img
                              src={it.asset!.filePath}
                              alt={it.alt || it.asset!.defaultAlt}
                              width={it.asset!.width}
                              height={it.asset!.height}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <figcaption className="flex items-start gap-2 text-xs sm:text-sm text-[#57524A] leading-relaxed">
                            <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E9EFE5] text-[#3F4A38] shrink-0">
                              {PHASE_LABELS[it.phase] || it.phase}
                            </span>
                            <span>{it.caption}</span>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#CCC3B4] bg-white p-6 space-y-2 text-xs text-[#57524A] leading-relaxed">
                      <p className="font-semibold text-[#1F241E]">현장 사진 사용 승인 대기 중 (미표시)</p>
                      <p>
                        {section.pendingNotice ||
                          '운영자의 공식 블로그 사진 재사용 승인 및 원본 파일 전달 완료 후, 시공 전·중·후 단계별 실제 사진이 이곳에 등록됩니다. (무단 복제·핫링크·타 현장 사진 혼용 금지)'}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            );
          }

          default:
            return null;
        }
      })}
    </div>
  );
}
