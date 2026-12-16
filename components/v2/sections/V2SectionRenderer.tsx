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
import { getServiceCards } from '../../../lib/routing/link-engine';
import { isPageAccessible } from '../../../lib/content/page-registry';
import { resolveCasesForPage } from '../../../lib/content/case-engine';
import { isLocalPreviewEnabled } from '../../../lib/content/page-registry';
import { V2CtaButtons } from '../common/V2CtaButtons';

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

  return (
    <div className="flex flex-col">
      {page.sections.map((section: ContentSection) => {
        switch (section.type) {
          case 'hero': {
            const heroImg = getApprovedMediaAsset(section.imageId, media);
            const hasImageSlot = Boolean(section.imageId);
            if (!hasImageSlot) {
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
                      className="v2-heading-hero text-[#1F241E]"
                    >
                      {section.heading || page.h1}
                    </h1>
                    <p className="v2-body text-[#57524A] max-w-2xl">
                      {section.subtitle}
                    </p>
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

          case 'rich_text': {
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
            const resolvedCases = resolveCasesForPage({
              explicitCaseIds: section.caseIds ?? page.relatedCaseIds,
              regionId: page.regionId,
              serviceIds: page.serviceIds,
              allowAdjacentRegionFallback: section.allowAdjacentRegionFallback,
              includeUnpublished,
              cases,
              regions,
            });

            // STRICT RULE (Section 12): Hide empty case list in production
            if (resolvedCases.length === 0 && !includeUnpublished) {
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
            const areaPages = allPages.filter(
              (p) =>
                (p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA') &&
                isPageAccessible(p, includeUnpublished)
            );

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
            return (
              <section
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="w-full py-14 sm:py-20 bg-[#283024] text-[#F6F4EF]"
              >
                <div className="v2-container max-w-4xl text-left sm:text-center space-y-5">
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
