import { SiteConfigV2 } from '../../lib/types/v2';

export const OFFICIAL_SITE_ORIGIN = 'https://www.allcaretan.co.kr';
export const OFFICIAL_SITE_HOST = 'www.allcaretan.co.kr';

export function resolveProductionOrigin(rawOrigin?: string | null): string {
  if (!rawOrigin || typeof rawOrigin !== 'string' || rawOrigin.trim().length === 0) {
    return OFFICIAL_SITE_ORIGIN;
  }
  const trimmed = rawOrigin.trim().replace(/\/+$/, '');
  if (!trimmed.startsWith('https://')) return OFFICIAL_SITE_ORIGIN;
  if (
    trimmed.includes('localhost') ||
    trimmed.includes('127.0.0.1') ||
    trimmed.includes('vercel.app') ||
    trimmed.includes('preview')
  ) {
    return OFFICIAL_SITE_ORIGIN;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname === OFFICIAL_SITE_HOST) {
      return `${parsed.protocol}//${parsed.hostname}`;
    }
    return OFFICIAL_SITE_ORIGIN;
  } catch {
    return OFFICIAL_SITE_ORIGIN;
  }
}

/**
 * Preserved Official Brand, Contact, and Verification Configuration (SSOT)
 * All protected values carried forward from verified production baseline.
 */
export const SITE_CONFIG_V2: SiteConfigV2 = {
  brandName: '올케어',
  brandNameEn: 'ALLCARE',
  businessName: '올케어서비스',
  businessCategory: '탄성코트 전문 시공',
  siteOrigin: resolveProductionOrigin(process.env.NEXT_PUBLIC_SITE_ORIGIN),
  siteHost: OFFICIAL_SITE_HOST,
  phone: '010-8492-6900',
  phoneHref: 'tel:01084926900',
  kakaoConsultUrl: 'https://pf.kakao.com/_txoLNX',
  businessNumber: '405-15-02677',
  representativeName: '김재현',
  address: null, // 미제공 (임의 생성 금지)
  naverSiteVerification: '5be6e2d1aa00ee4b34febe66bb5f81e88a8600bd',
  googleSiteVerification: 'RKerf65zCuMWDWW0v_NeoSYk_fqyqfj1Zoda-6rWsFU',
  defaultOgImageId: 'og-default',
  brandLogoImageId: 'brand-signature',
  brandMarkImageId: 'brand-mark',
};
