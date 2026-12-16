import { SERVICE_REGISTRY } from '../../content/services/services.registry';
import { REGION_REGISTRY } from '../../content/regions/regions.registry';
import { MediaAsset, PageDocument, RegionDefinition, ServiceDefinition } from '../types/v2';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { getApprovedMediaAsset } from '../content/image-engine';
import { isLocalPreviewEnabled, isPageAccessible } from '../content/page-registry';

/**
 * M05. LINK ENGINE
 * Generates navigation links, image-based service cards, related region links,
 * and breadcrumbs strictly respecting publication visibility (DRAFT excluded in prod).
 */

export interface NavLinkItem {
  readonly pageId: string;
  readonly label: string;
  readonly href: string;
  readonly order: number;
  readonly children?: readonly NavLinkItem[];
}

export interface ServiceCardItem {
  readonly serviceId: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly image: MediaAsset | null;
  readonly imageAlt: string;
  readonly isDraftPreview: boolean;
}

export interface BreadcrumbItem {
  readonly label: string;
  readonly href: string;
}

export function getHeaderNavLinks(
  pages: readonly PageDocument[],
  includeUnpublished: boolean = isLocalPreviewEnabled()
): NavLinkItem[] {
  const visible = pages.filter((p) => {
    if (!p.navigation?.showInHeader) return false;
    if (!isPageAccessible(p, includeUnpublished)) return false;
    return true;
  });

  const serviceChildren: NavLinkItem[] = visible
    .filter((p) => p.pageType === 'SERVICE')
    .map((p) => ({
      pageId: p.pageId,
      label: p.navigation?.cardLabel || p.h1,
      href: p.path,
      order: p.navigation?.cardOrder ?? 99,
    }))
    .sort((a, b) => a.order - b.order);

  const topLevel: NavLinkItem[] = [];

  // Group SERVICE pages under SERVICE_INDEX ('시공서비스') when SERVICE_INDEX exists
  const serviceIndexPage = visible.find((p) => p.pageType === 'SERVICE_INDEX');
  if (serviceIndexPage) {
    topLevel.push({
      pageId: serviceIndexPage.pageId,
      label: serviceIndexPage.navigation?.cardLabel || '시공서비스',
      href: serviceIndexPage.path,
      order: serviceIndexPage.navigation?.cardOrder ?? 1,
      ...(serviceChildren.length > 0 ? { children: serviceChildren } : {}),
    });
  } else {
    topLevel.push(...serviceChildren);
  }

  for (const p of visible) {
    if (p.pageType === 'SERVICE_INDEX' || p.pageType === 'SERVICE') continue;
    topLevel.push({
      pageId: p.pageId,
      label: p.navigation?.cardLabel || p.h1,
      href: p.path,
      order: p.navigation?.cardOrder ?? 99,
    });
  }

  return topLevel.sort((a, b) => a.order - b.order);
}

export function getServiceCards(params: {
  pages: readonly PageDocument[];
  serviceIds?: readonly string[];
  services?: readonly ServiceDefinition[];
  media?: readonly MediaAsset[];
  includeUnpublished?: boolean;
}): ServiceCardItem[] {
  const services = params.services ?? SERVICE_REGISTRY;
  const media = params.media ?? MEDIA_REGISTRY;
  const includeUnpublished = params.includeUnpublished ?? isLocalPreviewEnabled();

  const targetServices = services
    .filter((s) => s.active)
    .filter((s) => !params.serviceIds || params.serviceIds.length === 0 || params.serviceIds.includes(s.serviceId))
    .sort((a, b) => a.cardOrder - b.cardOrder);

  const cards: ServiceCardItem[] = [];

  for (const svc of targetServices) {
    const servicePage = params.pages.find(
      (p) =>
        p.pageType === 'SERVICE' &&
        p.serviceIds?.includes(svc.serviceId) &&
        isPageAccessible(p, includeUnpublished)
    );

    if (!servicePage) {
      // Never link to an unpublished or non-existent service page in production
      continue;
    }

    const imageId = servicePage.navigation?.cardImageId ?? svc.coverImageId;
    const image = getApprovedMediaAsset(imageId, media);

    cards.push({
      serviceId: svc.serviceId,
      title: servicePage.navigation?.cardLabel || svc.name,
      description: svc.shortDescription,
      href: servicePage.path,
      image,
      imageAlt: image?.defaultAlt || `${svc.name} 대표 이미지`,
      isDraftPreview: servicePage.governance.visibility !== 'PUBLIC',
    });
  }

  return cards;
}

export function getRelatedRegionLinks(params: {
  page: PageDocument;
  pages: readonly PageDocument[];
  regions?: readonly RegionDefinition[];
  includeUnpublished?: boolean;
}): NavLinkItem[] {
  const includeUnpublished = params.includeUnpublished ?? isLocalPreviewEnabled();
  const targetRegionIds = params.page.relatedRegionIds ?? [];
  if (targetRegionIds.length === 0) return [];

  const regions = params.regions ?? REGION_REGISTRY;
  const links: NavLinkItem[] = [];

  for (const rid of targetRegionIds) {
    const targetPage = params.pages.find(
      (p) =>
        (p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA') &&
        p.regionId === rid &&
        isPageAccessible(p, includeUnpublished)
    );
    if (!targetPage) continue;
    const regionMeta = regions.find((r) => r.regionId === rid);
    links.push({
      pageId: targetPage.pageId,
      label: targetPage.h1 || regionMeta?.name || rid,
      href: targetPage.path,
      order: links.length + 1,
    });
  }

  return links;
}

export function buildBreadcrumbs(
  page: PageDocument,
  pages: readonly PageDocument[],
  includeUnpublished: boolean = isLocalPreviewEnabled()
): BreadcrumbItem[] {
  const crumbs: BreadcrumbItem[] = [{ label: '홈', href: '/' }];
  if (page.pageType === 'HOME') return crumbs;

  const findIfAccessible = (pathStr: string) =>
    pages.find((p) => p.path === pathStr && isPageAccessible(p, includeUnpublished));

  if (page.pageType === 'SERVICE' || page.pageType === 'SERVICE_AREA') {
    const svcIdx = findIfAccessible('/services');
    if (svcIdx) crumbs.push({ label: '서비스 안내', href: '/services' });
  } else if (page.pageType === 'AREA') {
    const areaIdx = findIfAccessible('/areas');
    if (areaIdx) crumbs.push({ label: '시공 지역', href: '/areas' });
  } else if (page.pageType === 'CASE') {
    const caseIdx = findIfAccessible('/cases');
    if (caseIdx) crumbs.push({ label: '시공사례', href: '/cases' });
  } else if (page.pageType === 'GUIDE') {
    const guideIdx = findIfAccessible('/guide');
    if (guideIdx) crumbs.push({ label: '시공 가이드', href: '/guide' });
  }

  crumbs.push({ label: page.h1, href: page.path });
  return crumbs;
}
