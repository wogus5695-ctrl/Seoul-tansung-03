import React from 'react';
import { SITE_CONFIG_V2 } from '../../../content/site/site.config';
import { MEDIA_REGISTRY } from '../../../content/media/media.registry';
import { getApprovedMediaAsset } from '../../../lib/content/image-engine';
import { V2CtaButtons } from './V2CtaButtons';

export function V2Footer() {
  const mark = getApprovedMediaAsset(SITE_CONFIG_V2.brandMarkImageId, MEDIA_REGISTRY);

  return (
    <footer className="w-full bg-[#F6F4EF] border-t border-[#E2DBD0] mt-auto pt-12 pb-24 md:pb-12">
      <div className="v2-container space-y-6 text-xs text-[#57524A]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-b border-[#E2DBD0] pb-6">
          <div className="flex items-center gap-3.5">
            {mark && (
              <img
                src={mark.filePath}
                alt={mark.defaultAlt}
                width={38}
                height={38}
                className="w-9 h-9 object-contain"
                loading="lazy"
              />
            )}
            <div className="space-y-0.5">
              <div className="font-bold text-sm text-[#1F241E]">{SITE_CONFIG_V2.businessName}</div>
              <div className="text-[11px] text-[#787268]">
                {SITE_CONFIG_V2.brandNameEn} · {SITE_CONFIG_V2.businessCategory}
              </div>
            </div>
          </div>

          <V2CtaButtons location="footer" compact />
        </div>

        <div className="space-y-1.5 text-[#787268] leading-relaxed">
          <p>
            상호: {SITE_CONFIG_V2.businessName}
            {SITE_CONFIG_V2.representativeName && ` | 대표자: ${SITE_CONFIG_V2.representativeName}`}
            {SITE_CONFIG_V2.businessNumber && ` | 사업자등록번호: ${SITE_CONFIG_V2.businessNumber}`}
            {SITE_CONFIG_V2.phone && ` | 문의전화: ${SITE_CONFIG_V2.phone}`}
          </p>
          <p>
            © 2026 {SITE_CONFIG_V2.businessName} ({SITE_CONFIG_V2.brandNameEn}). All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
