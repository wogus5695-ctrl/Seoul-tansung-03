import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../content/site/site.config';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { REGION_REGISTRY } from '../../content/regions/regions.registry';
import { MediaAsset, PageDocument, RegionDefinition, SiteConfigV2 } from '../types/v2';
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

export function buildPageJsonLd(params: {
  page: PageDocument;
  breadcrumbs: readonly BreadcrumbItem[];
  siteConfig?: SiteConfigV2;
  media?: readonly MediaAsset[];
  regions?: readonly RegionDefinition[];
}): Record<string, unknown>[] {
  const site = params.siteConfig ?? SITE_CONFIG_V2;
  const media = params.media ?? MEDIA_REGISTRY;
  const regions = params.regions ?? REGION_REGISTRY;
  const origin = (site.siteOrigin || OFFICIAL_SITE_ORIGIN).replace(/\/+$/, '');
  const pageUrl = buildCanonicalUrl(params.page.path, origin);

  const logoAsset = getApprovedMediaAsset(site.brandMarkImageId, media);
  const logoUrl = logoAsset ? `${origin}${logoAsset.filePath}` : undefined;

  const organizationNode: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: site.brandName,
    legalName: site.businessName,
    url: `${origin}/`,
    ...(site.phone ? { telephone: site.phone } : {}),
    ...(logoUrl
      ? {
          logo: {
            '@type': 'ImageObject',
            url: logoUrl,
          },
        }
      : {}),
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

    // Only emit Service.areaServed when service coverage is explicitly CONFIRMED
    // (or legacy region entries without a serviceCoverage status field).
    // Never exaggerate UNVERIFIED / UNAVAILABLE regions as confirmed service areas.
    const isAreaServedConfirmed =
      Boolean(regionMeta) &&
      (!regionMeta?.serviceCoverage || regionMeta.serviceCoverage.status === 'CONFIRMED');

    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: params.page.h1,
      serviceType: params.page.primaryKeyword,
      description: params.page.seo.description,
      url: pageUrl,
      provider: {
        '@type': 'Organization',
        name: site.brandName,
        legalName: site.businessName,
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
