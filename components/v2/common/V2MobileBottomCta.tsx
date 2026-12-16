import React from 'react';
import { SITE_CONFIG_V2 } from '../../../content/site/site.config';

export function V2MobileBottomCta() {
  if (!SITE_CONFIG_V2.phone && !SITE_CONFIG_V2.kakaoConsultUrl) {
    return null;
  }

  return (
    <aside
      aria-label="모바일 빠른 상담"
      className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white/95 backdrop-blur-sm border-t border-[#E2DBD0] px-4 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
        {SITE_CONFIG_V2.phone && (
          <a
            href={SITE_CONFIG_V2.phoneHref || `tel:${SITE_CONFIG_V2.phone}`}
            data-track-cta="phone"
            data-track-location="mobile-bottom-bar"
            aria-label={`전화 상담 ${SITE_CONFIG_V2.phone}`}
            className="py-3 rounded bg-[#3F4A38] text-white text-center text-sm font-semibold active:bg-[#283024]"
          >
            전화 상담
          </a>
        )}
        {SITE_CONFIG_V2.kakaoConsultUrl && (
          <a
            href={SITE_CONFIG_V2.kakaoConsultUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-track-cta="kakao"
            data-track-location="mobile-bottom-bar"
            aria-label="카카오톡 채널 문의하기"
            className="py-3 rounded border border-[#3F4A38]/40 bg-[#F6F4EF] text-[#1F241E] text-center text-sm font-semibold active:bg-[#E2DBD0]"
          >
            카카오톡 문의
          </a>
        )}
      </div>
    </aside>
  );
}
