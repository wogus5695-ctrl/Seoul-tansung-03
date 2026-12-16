import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../content/site/site.config';
import { V2Header } from '../components/v2/common/V2Header';
import { V2Footer } from '../components/v2/common/V2Footer';
import { V2MobileBottomCta } from '../components/v2/common/V2MobileBottomCta';

const scoreDream = localFont({
  src: [
    { path: './fonts/SCDream4.otf', weight: '400', style: 'normal' },
    { path: './fonts/SCDream5.otf', weight: '500', style: 'normal' },
    { path: './fonts/SCDream6.otf', weight: '600', style: 'normal' },
    { path: './fonts/SCDream7.otf', weight: '700', style: 'normal' },
  ],
  variable: '--font-score-dream',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', 'sans-serif'],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG_V2.siteOrigin || OFFICIAL_SITE_ORIGIN),
  title: `${SITE_CONFIG_V2.brandName} | ${SITE_CONFIG_V2.businessCategory}`,
  description:
    '베란다와 세탁실의 기존 벽면 상태를 먼저 확인하고 필요한 작업 범위와 탄성코트 시공 기준을 안내하는 올케어입니다.',
  verification: {
    google: SITE_CONFIG_V2.googleSiteVerification || undefined,
    other: SITE_CONFIG_V2.naverSiteVerification
      ? { 'naver-site-verification': SITE_CONFIG_V2.naverSiteVerification }
      : undefined,
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`h-full antialiased ${scoreDream.variable}`}>
      <body className={`min-h-full flex flex-col bg-[#F5F3EE] text-[#3E443B] font-sans ${scoreDream.className}`}>
        <V2Header />
        <div className="flex-1 flex flex-col">{children}</div>
        <V2Footer />
        <V2MobileBottomCta />
      </body>
    </html>
  );
}
