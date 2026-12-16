import type { Metadata } from 'next';
import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../content/site/site.config';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { MediaAsset, PageDocument, SiteConfigV2 } from '../types/v2';
import { buildCanonicalUrl } from '../routing/url-engine';
import { getApprovedMediaAsset } from '../content/image-engine';
import { evaluatePageIndexing } from './indexing-engine';

/**
 * M07. META ENGINE
 * Builds Next.js Metadata from PageDocument:
 * - Title & Description
 * - Production-locked Canonical URL (never localhost/preview)
 * - OG & Twitter tags using verified Media Registry assets
 * - Robots meta strictly derived from governance & indexing evaluation
 */

export function buildPageMetadata(
  page: PageDocument,
  options?: {
    siteConfig?: SiteConfigV2;
    media?: readonly MediaAsset[];
  }
): Metadata {
  const site = options?.siteConfig ?? SITE_CONFIG_V2;
  const media = options?.media ?? MEDIA_REGISTRY;
  const origin = site.siteOrigin || OFFICIAL_SITE_ORIGIN;

  const canonicalUrl = buildCanonicalUrl(page.path, origin);
  const indexing = evaluatePageIndexing(page);
  const robotsDirective =
    process.env.VERCEL_ENV === 'preview'
      ? { index: false, follow: false }
      : indexing.robotsDirective;

  const ogAsset =
    getApprovedMediaAsset(page.seo.ogImageId, media) ??
    getApprovedMediaAsset(site.defaultOgImageId, media);

  const ogTitle = page.seo.ogTitle || page.seo.title;
  const ogDescription = page.seo.ogDescription || page.seo.description;

  const ogImages = ogAsset
    ? [
        {
          url: `${origin}${ogAsset.filePath}`,
          width: ogAsset.width,
          height: ogAsset.height,
          alt: ogAsset.defaultAlt,
        },
      ]
    : undefined;

  return {
    metadataBase: new URL(origin),
    title: page.seo.title,
    description: page.seo.description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: robotsDirective,
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: canonicalUrl,
      siteName: site.brandName,
      locale: 'ko_KR',
      type: page.pageType === 'GUIDE' || page.pageType === 'CASE' ? 'article' : 'website',
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
      ...(ogAsset ? { images: [`${origin}${ogAsset.filePath}`] } : {}),
    },
  };
}
