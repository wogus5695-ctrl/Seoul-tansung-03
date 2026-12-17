import React from 'react';
import Link from 'next/link';
import { SITE_CONFIG_V2 } from '../../../content/site/site.config';
import { MEDIA_REGISTRY } from '../../../content/media/media.registry';
import { getApprovedMediaAsset } from '../../../lib/content/image-engine';
import { loadAllPages, isLocalPreviewEnabled } from '../../../lib/content/page-registry';
import { getHeaderNavLinks } from '../../../lib/routing/link-engine';
import { V2CtaButtons } from './V2CtaButtons';
import { V2MobileMenu } from './V2MobileMenu';
import { V2HeaderChrome } from './V2HeaderChrome';

export function V2Header() {
  const isPreview = isLocalPreviewEnabled();
  const pages = loadAllPages();
  const navLinks = getHeaderNavLinks(pages, isPreview);
  const logo = getApprovedMediaAsset(SITE_CONFIG_V2.brandLogoImageId, MEDIA_REGISTRY);

  return (
    <V2HeaderChrome>
      <div className="v2-container h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center shrink-0" aria-label={`${SITE_CONFIG_V2.brandName} 홈`}>
          {logo ? (
            <img
              src={logo.filePath}
              alt={SITE_CONFIG_V2.brandName}
              width={150}
              height={56}
              className="w-[122px] sm:w-[144px] h-auto object-contain"
            />
          ) : (
            <span className="font-bold text-lg text-[#1F241E]">{SITE_CONFIG_V2.brandName}</span>
          )}
        </Link>

        {/* Desktop Hierarchical Navigation */}
        <nav aria-label="주요 메뉴" className="hidden lg:flex items-center gap-8 whitespace-nowrap">
          {navLinks.map((item) =>
            item.children && item.children.length > 0 ? (
              <div key={item.pageId} className="relative group">
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1 py-2 text-[14px] font-medium text-[#57524A] hover:text-[#1F241E] transition-colors whitespace-nowrap"
                >
                  <span>{item.label}</span>
                  <span className="text-[10px] text-[#787268]" aria-hidden="true">▼</span>
                </Link>
                <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity absolute left-0 top-full pt-1 z-50">
                  <div className="min-w-[230px] rounded-lg border border-[#E2DBD0] bg-white shadow-lg py-2 divide-y divide-[#F0ECE3]">
                    {item.children.map((child) => (
                      <div key={child.pageId} className="py-1 first:pt-0 last:pb-0">
                        <Link
                          href={child.href}
                          className="block px-4 py-1.5 text-sm font-bold text-[#1F241E] hover:bg-[#F6F4EF] hover:text-[#3F4A38]"
                        >
                          {child.label}
                        </Link>
                        {child.children && child.children.length > 0 && (
                          <div className="pl-3 pb-1">
                            {child.children.map((sub) => (
                              <Link
                                key={sub.pageId}
                                href={sub.href}
                                className="block px-4 py-1 text-xs font-medium text-[#57524A] hover:bg-[#F6F4EF] hover:text-[#283024]"
                              >
                                └ {sub.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                key={item.pageId}
                href={item.href}
                className="text-[14px] font-medium text-[#57524A] hover:text-[#1F241E] transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        {/* Desktop CTA */}
        <div className="hidden lg:block shrink-0">
          <V2CtaButtons location="header" compact />
        </div>

        {/* Mobile/Tablet Hamburger Only (Fixed bottom CTA handles mobile 1-tap calls) */}
        <div className="flex lg:hidden items-center">
          <V2MobileMenu
            navLinks={navLinks}
            phone={SITE_CONFIG_V2.phone}
            phoneHref={SITE_CONFIG_V2.phoneHref}
            kakaoConsultUrl={SITE_CONFIG_V2.kakaoConsultUrl}
            isPreviewMode={isPreview}
          />
        </div>
      </div>
    </V2HeaderChrome>
  );
}
