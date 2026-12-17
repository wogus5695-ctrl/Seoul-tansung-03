'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { NavLinkItem } from '../../../lib/routing/link-engine';

interface V2MobileMenuProps {
  readonly navLinks: readonly NavLinkItem[];
  readonly phone: string | null;
  readonly phoneHref: string | null;
  readonly kakaoConsultUrl: string | null;
  readonly isPreviewMode: boolean;
}

export function V2MobileMenu({
  navLinks,
  phone,
  phoneHref,
  kakaoConsultUrl,
  isPreviewMode,
}: V2MobileMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="v2-mobile-drawer"
        aria-label={open ? '메뉴 닫기' : '메뉴 열기'}
        className="inline-flex items-center justify-center w-10 h-10 rounded border border-[#E2DBD0] bg-white text-[#1F241E] hover:bg-[#F6F4EF] transition-colors"
      >
        {open ? (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {open && (
        <div
          id="v2-mobile-drawer"
          className="fixed inset-x-0 top-16 z-50 bg-white border-b border-[#E2DBD0] shadow-lg"
        >
          <div className="v2-container py-5 space-y-5">
            {isPreviewMode && (
              <p className="text-[11px] font-medium text-[#57524A] bg-[#F0ECE3] px-3 py-1.5 rounded">
                로컬 미리보기 메뉴 (미공개 DRAFT 페이지 이동 가능)
              </p>
            )}

            {navLinks.length > 0 && (
              <nav aria-label="모바일 주요 메뉴" className="flex flex-col divide-y divide-[#F0ECE3]">
                {navLinks.map((item) => (
                  <div key={item.pageId} className="py-2.5">
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="py-1.5 text-[15px] font-bold text-[#1F241E] hover:text-[#3F4A38] flex items-center justify-between"
                    >
                      <span>{item.label}</span>
                      <span className="text-xs text-[#787268]" aria-hidden="true">→</span>
                    </Link>
                    {item.children && item.children.length > 0 && (
                      <div className="mt-1.5 pl-4 border-l-2 border-[#E2DBD0] flex flex-col gap-1">
                        {item.children.map((child) => (
                          <div key={child.pageId} className="flex flex-col">
                            <Link
                              href={child.href}
                              onClick={() => setOpen(false)}
                              className="py-1.5 text-sm font-semibold text-[#1F241E] hover:text-[#3F4A38]"
                            >
                              {child.label}
                            </Link>
                            {child.children && child.children.length > 0 && (
                              <div className="pl-3 pb-1 flex flex-wrap gap-1.5">
                                {child.children.map((sub) => (
                                  <Link
                                    key={sub.pageId}
                                    href={sub.href}
                                    onClick={() => setOpen(false)}
                                    className="px-2.5 py-1 rounded-full bg-[#F6F4EF] border border-[#E2DBD0] text-xs font-medium text-[#3F4A38] hover:border-[#3F4A38]"
                                  >
                                    {sub.label}
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </nav>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {phone && (
                <a
                  href={phoneHref || `tel:${phone}`}
                  data-track-cta="phone"
                  data-track-location="mobile-menu"
                  className="py-3 px-3 rounded bg-[#3F4A38] text-white text-center text-sm font-semibold"
                >
                  전화 상담
                </a>
              )}
              {kakaoConsultUrl && (
                <a
                  href={kakaoConsultUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-track-cta="kakao"
                  data-track-location="mobile-menu"
                  className="py-3 px-3 rounded border border-[#3F4A38]/40 bg-[#F6F4EF] text-[#1F241E] text-center text-sm font-semibold"
                >
                  카카오톡 문의
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
