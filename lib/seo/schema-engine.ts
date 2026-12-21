import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../content/site/site.config';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { REGION_REGISTRY } from '../../content/regions/regions.registry';
import { SERVICE_REGISTRY } from '../../content/services/services.registry';
import { MediaAsset, PageDocument, RegionDefinition, ServiceDefinition, SiteConfigV2 } from '../types/v2';
import { buildCanonicalUrl } from '../routing/url-engine';
import { BreadcrumbItem } from '../routing/link-engine';
import { getApprovedMediaAsset } from '../content/image-engine';

/**
 * M08. SCHEMA ENGINE
 * Generates factual, content-aligned JSON-LD structured data:
 * - Organization & WebSite on HOME
 * - WebPage + BreadcrumbList on subpages
 * - Service on SERVICE / AREA / SERVICE_AREA (with verified AdministrativeArea only)
 * - Article on GUIDE / CASE
 *
 * STRICT GUARDRAILS (Section 18):
 * - Zero fake Review / AggregateRating / unverified addresses / unverified prices.
 * - Uses verified brand logo asset from Media Registry (never broken paths).
 */

function resolvePagePrimaryImageUrl(
  page: PageDocument,
  media: readonly MediaAsset[],
  origin: string
): string | undefined {
  const heroSec = page.sections.find((s) => s.type === 'hero');
  const heroImageId = heroSec && heroSec.type === 'hero' ? heroSec.imageId : undefined;
  const asset =
    getApprovedMediaAsset(heroImageId, media) ??
    getApprovedMediaAsset(page.seo.ogImageId, media);
  return asset ? `${origin}${asset.filePath}` : undefined;
}

export function buildPageJsonLd(params: {
  page: PageDocument;
  breadcrumbs: readonly BreadcrumbItem[];
  siteConfig?: SiteConfigV2;
  media?: readonly MediaAsset[];
  regions?: readonly RegionDefinition[];
  services?: readonly ServiceDefinition[];
}): Record<string, unknown>[] {
  const site = params.siteConfig ?? SITE_CONFIG_V2;
  const media = params.media ?? MEDIA_REGISTRY;
  const regions = params.regions ?? REGION_REGISTRY;
  const services = params.services ?? SERVICE_REGISTRY;
  const origin = (site.siteOrigin || OFFICIAL_SITE_ORIGIN).replace(/\/+$/, '');
  const pageUrl = buildCanonicalUrl(params.page.path, origin);

  const logoAsset = getApprovedMediaAsset(site.brandMarkImageId, media);
  const logoUrl = logoAsset ? `${origin}${logoAsset.filePath}` : undefined;
  const organizationId = `${origin}/#organization`;

  const activeServices = [...services]
    .filter((s) => s.active)
    .sort((a, b) => a.cardOrder - b.cardOrder);

  const offerCatalogNode =
    params.page.pageType === 'HOME' && activeServices.length > 0
      ? {
          '@type': 'OfferCatalog',
          name: `${site.brandName} 탄성코트 시공 서비스`,
          itemListElement: activeServices.map((svc) => {
            const svcUrl = buildCanonicalUrl(`/services/${svc.slug}`, origin);
            const coverAsset = getApprovedMediaAsset(svc.coverImageId, media);
            const displayName = svc.serviceId === 'elastic-coating' ? '탄성코트 시공' : svc.name;
            return {
              '@type': 'Offer',
              url: svcUrl,
              itemOffered: {
                '@type': 'Service',
                '@id': `${svcUrl}#service`,
                name: displayName,
                description: svc.shortDescription,
                url: svcUrl,
                ...(coverAsset ? { image: `${origin}${coverAsset.filePath}` } : {}),
                provider: { '@id': organizationId },
              },
            };
          }),
        }
      : undefined;

  const organizationNode: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': organizationId,
    name: site.brandName,
    legalName: site.businessName,
    url: `${origin}/`,
    ...(site.phone ? { telephone: site.phone } : {}),
    ...(site.kakaoConsultUrl ? { sameAs: [site.kakaoConsultUrl] } : {}),
    ...(logoUrl
      ? {
          logo: {
            '@type': 'ImageObject',
            url: logoUrl,
          },
        }
      : {}),
    ...(offerCatalogNode ? { hasOfferCatalog: offerCatalogNode } : {}),
  };

  const schemas: Record<string, unknown>[] = [];

  if (params.page.pageType === 'HOME') {
    schemas.push(organizationNode);
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      name: `${site.brandName} ${site.businessCategory}`,
      url: `${origin}/`,
      publisher: { '@id': `${origin}/#organization` },
    });
  } else {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${pageUrl}#webpage`,
      name: params.page.h1,
      description: params.page.seo.description,
      url: pageUrl,
      dateModified: params.page.governance.contentUpdatedAt,
    });
  }

  // BreadcrumbList for non-home pages with >= 2 items
  if (params.breadcrumbs.length >= 2) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: params.breadcrumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.label,
        item: buildCanonicalUrl(crumb.href, origin),
      })),
    });
  }

  // Service schema for SERVICE / AREA / SERVICE_AREA pages
  if (
    params.page.pageType === 'SERVICE' ||
    params.page.pageType === 'AREA' ||
    params.page.pageType === 'SERVICE_AREA'
  ) {
    const regionMeta = params.page.regionId
      ? regions.find((r) => r.regionId === params.page.regionId)
      : undefined;

    // Only emit Service.areaServed when service coverage is explicitly CONFIRMED.
    // Never treat missing/undefined or UNVERIFIED regions as confirmed service areas.
    const isAreaServedConfirmed =
      Boolean(regionMeta) && regionMeta?.serviceCoverage?.status === 'CONFIRMED';

    const serviceImageUrl = resolvePagePrimaryImageUrl(params.page, media, origin);

    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': `${pageUrl}#service`,
      name: params.page.h1,
      serviceType: params.page.primaryKeyword,
      description: params.page.seo.description,
      url: pageUrl,
      ...(serviceImageUrl ? { image: serviceImageUrl } : {}),
      provider: {
        '@type': 'Organization',
        '@id': organizationId,
        name: site.brandName,
        legalName: site.businessName,
        url: `${origin}/`,
        ...(site.phone ? { telephone: site.phone } : {}),
      },
      ...(isAreaServedConfirmed && regionMeta
        ? {
            areaServed: {
              '@type': 'AdministrativeArea',
              name: regionMeta.fullName,
            },
          }
        : {}),
    });
  }

  // FAQPage schema strictly synced 1:1 with visible FAQ section items
  const faqItems = params.page.sections.flatMap((sec) =>
    sec.type === 'faq' ? sec.items : []
  );
  if (faqItems.length > 0) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  // Article schema for GUIDE / CASE pages
  if (params.page.pageType === 'GUIDE' || params.page.pageType === 'CASE') {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: params.page.h1,
      description: params.page.seo.description,
      dateModified: params.page.governance.contentUpdatedAt,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': pageUrl,
      },
      publisher: {
        '@type': 'Organization',
        name: site.brandName,
        url: `${origin}/`,
        ...(logoUrl
          ? {
              logo: {
                '@type': 'ImageObject',
                url: logoUrl,
              },
            }
          : {}),
      },
    });
  }

  return schemas;
}
