import React from 'react';
import { SITE_CONFIG_V2 } from '../../../content/site/site.config';
import { MeasurementContext } from '../../../lib/types/v2';
import { buildCtaDataAttributes } from '../../../lib/measurement/tracking-hooks';

interface V2CtaButtonsProps {
  readonly location: string;
  readonly measurementCtx?: MeasurementContext;
  readonly compact?: boolean;
}

export function V2CtaButtons({ location, measurementCtx, compact = false }: V2CtaButtonsProps) {
  const ctx: MeasurementContext = measurementCtx ?? {
    pageId: 'global',
    pageType: 'HOME',
    path: '/',
  };

  return (
    <div className={`flex flex-wrap items-center ${compact ? 'gap-2' : 'gap-3'}`}>
      {SITE_CONFIG_V2.phone && (
        <a
          href={SITE_CONFIG_V2.phoneHref || `tel:${SITE_CONFIG_V2.phone}`}
          aria-label={`전화 상담 ${SITE_CONFIG_V2.phone}`}
          {...buildCtaDataAttributes(ctx, 'phone', location)}
          className={`inline-flex items-center justify-center rounded-md bg-[#3E443B] text-[#FAF8F5] font-semibold hover:bg-[#2D322A] transition-colors ${
            compact ? 'px-3 py-1.5 text-xs' : 'px-5 py-3 text-sm'
          }`}
        >
          {compact ? '전화 상담' : `전화 상담 (${SITE_CONFIG_V2.phone})`}
        </a>
      )}
      {SITE_CONFIG_V2.kakaoConsultUrl && (
        <a
          href={SITE_CONFIG_V2.kakaoConsultUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="카카오톡 채널 문의하기"
          {...buildCtaDataAttributes(ctx, 'kakao', location)}
          className={`inline-flex items-center justify-center rounded-md bg-white text-[#3E443B] border border-[#4F5844]/40 font-semibold hover:bg-[#EFE8DC] transition-colors ${
            compact ? 'px-3 py-1.5 text-xs' : 'px-5 py-3 text-sm'
          }`}
        >
          카카오톡 문의
        </a>
      )}
    </div>
  );
}
