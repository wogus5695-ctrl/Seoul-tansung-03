import { SERVICE_REGISTRY } from '../../content/services/services.registry';
import { REGION_REGISTRY } from '../../content/regions/regions.registry';
import { REGION_ADJACENCY_MAP } from '../../content/regions/region-adjacency';
import { MediaAsset, PageDocument, RegionDefinition, ServiceDefinition } from '../types/v2';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { getApprovedMediaAsset } from '../content/image-engine';
import { isLocalPreviewEnabled, isPageAccessible } from '../content/page-registry';
import { evaluatePageIndexing } from '../seo/indexing-engine';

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

  // Header 시공서비스 dropdown: ONLY the 3 work types (탄성코트, 베란다 탄성코트, 탄성코트 재시공).
  // Metropolitan (서울·인천·경기) and district/dong links live inside each common service page body, never in Header.
  const serviceChildren: NavLinkItem[] = visible
    .filter((pg) => pg.pageType === 'SERVICE')
    .sort((a, b) => (a.navigation?.cardOrder ?? 99) - (b.navigation?.cardOrder ?? 99))
    .map((p) => ({
      pageId: p.pageId,
      label: p.navigation?.cardLabel || p.h1,
      href: p.path,
      order: p.navigation?.cardOrder ?? 99,
    }));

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

export type RegionalLinkRelation =
  | 'REGIONAL_MAIN'
  | 'PARENT_REGION'
  | 'CHILD_REGION'
  | 'RELATED_REGION'
  | 'REGIONAL_SERVICE';

export interface RegionalCrossLinkItem {
  readonly relation: RegionalLinkRelation;
  readonly pageId: string;
  readonly regionId: string | null;
  readonly label: string;
  readonly href: string;
}

export interface RegionHierarchyResolution {
  readonly current: RegionDefinition | null;
  readonly ancestors: readonly RegionDefinition[]; // Ordered top-down (e.g. [SIDO, SIGUGUN])
  readonly children: readonly RegionDefinition[];
  readonly sameNameRegions: readonly RegionDefinition[]; // Distinct regions sharing the same `name`
}

/**
 * Resolves arbitrary-depth administrative hierarchy (SIDO -> SIGUGUN -> DONG)
 * purely from RegionDefinition data (never inferred from URL folder depth).
 * Distinguishes identical region names across different parents via `regionId` + `parentRegionId`.
 */
export function resolveRegionHierarchy(
  regionId: string,
  regions: readonly RegionDefinition[] = REGION_REGISTRY
): RegionHierarchyResolution {
  const byId = new Map(regions.map((r) => [r.regionId, r]));
  const current = byId.get(regionId) ?? null;
  if (!current) {
    return { current: null, ancestors: [], children: [], sameNameRegions: [] };
  }

  const ancestors: RegionDefinition[] = [];
  const visited = new Set<string>([current.regionId]);
  let cursor = current.parentRegionId ? byId.get(current.parentRegionId) : undefined;
  while (cursor && !visited.has(cursor.regionId)) {
    visited.add(cursor.regionId);
    ancestors.unshift(cursor);
    cursor = cursor.parentRegionId ? byId.get(cursor.parentRegionId) : undefined;
  }

  const children = regions.filter((r) => r.parentRegionId === current.regionId);
  const sameNameRegions = regions.filter(
    (r) => r.name === current.name && r.regionId !== current.regionId
  );

  return { current, ancestors, children, sameNameRegions };
}

/**
 * Resolves accessible cross-region & regional-service links for a regional page.
 * Strictly enforces:
 * - Only real, accessible pages (`isPageAccessible`)
 * - Zero links to unregistered or private/draft pages in production
 * - Deduplicated by canonical `href`
 */
export function getRegionalCrossLinks(params: {
  page: PageDocument;
  pages: readonly PageDocument[];
  regions?: readonly RegionDefinition[];
  includeUnpublished?: boolean;
}): RegionalCrossLinkItem[] {
  const includeUnpublished = params.includeUnpublished ?? isLocalPreviewEnabled();
  const regions = params.regions ?? REGION_REGISTRY;
  const currentRegionId = params.page.regionId;
  if (!currentRegionId) return [];

  const hierarchy = resolveRegionHierarchy(currentRegionId, regions);
  const accessibleAreaPages = params.pages.filter(
    (p) =>
      p.pageId !== params.page.pageId &&
      (p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA') &&
      isPageAccessible(p, includeUnpublished)
  );

  const seenHref = new Set<string>([params.page.path]);
  const results: RegionalCrossLinkItem[] = [];

  const pushIfNew = (relation: RegionalLinkRelation, target: PageDocument) => {
    if (seenHref.has(target.path)) return;
    seenHref.add(target.path);
    results.push({
      relation,
      pageId: target.pageId,
      regionId: target.regionId ?? null,
      label: target.navigation?.cardLabel || target.h1,
      href: target.path,
    });
  };

  const isServiceArea = params.page.pageType === 'SERVICE_AREA';
  const currentPrimarySvc = params.page.serviceIds?.[0];

  const currentRegionMeta = hierarchy.current;
  const regionById = new Map(regions.map((r) => [r.regionId, r]));

  const isEligibleAdjacentTarget = (target: PageDocument): boolean => {
    if (!target.regionId) return false;
    const targetRegion = regionById.get(target.regionId);
    if (!targetRegion || !currentRegionMeta) return false;
    // RULE 02: strictly same administrative level (DONG <-> DONG, SIGUGUN <-> SIGUGUN; never on SIDO hubs)
    if (currentRegionMeta.level === 'SIDO' || targetRegion.level !== currentRegionMeta.level) {
      return false;
    }
    // RULE 04: in production mode, require CONFIRMED coverage & full sitemap/index eligibility
    if (!includeUnpublished) {
      if (targetRegion.serviceCoverage?.status !== 'CONFIRMED') return false;
      if (!evaluatePageIndexing(target).isSitemapEligible) return false;
    }
    return true;
  };

  const getAdjacentCandidateIds = (): string[] => {
    if (!currentRegionMeta || currentRegionMeta.level === 'SIDO') return [];
    const ordered: string[] = [];
    const seen = new Set<string>([currentRegionId]);
    for (const rid of [
      ...(REGION_ADJACENCY_MAP[currentRegionId] ?? []),
      ...(currentRegionMeta.adjacentRegionIds ?? []),
      ...(params.page.relatedRegionIds ?? []),
    ]) {
      if (!seen.has(rid)) {
        seen.add(rid);
        ordered.push(rid);
      }
    }
    return ordered;
  };

  if (isServiceArea && currentPrimarySvc) {
    // On TYPE B/C (/services/{svc}/{region}):
    // 1. Same region's main AREA page (/areas/{region})
    const mainAreaPage = accessibleAreaPages.find(
      (p) => p.pageType === 'AREA' && p.regionId === currentRegionId
    );
    if (mainAreaPage) pushIfNew('REGIONAL_MAIN', mainAreaPage);

    // 2. Same region's sibling SERVICE_AREA page (e.g. balcony <-> recoating)
    for (const sib of accessibleAreaPages) {
      if (sib.pageType === 'SERVICE_AREA' && sib.regionId === currentRegionId) {
        pushIfNew('REGIONAL_SERVICE', sib);
      }
    }

    // 3. Parent region's SAME service page (/services/{svc}/{parent})
    for (const anc of [...hierarchy.ancestors].reverse()) {
      const parentSvcPage = accessibleAreaPages.find(
        (p) =>
          p.pageType === 'SERVICE_AREA' &&
          p.regionId === anc.regionId &&
          p.serviceIds?.[0] === currentPrimarySvc
      );
      if (parentSvcPage) pushIfNew('PARENT_REGION', parentSvcPage);
    }

    // 4. Child regions' SAME service pages (/services/{svc}/{child})
    for (const child of hierarchy.children) {
      const childSvcPage = accessibleAreaPages.find(
        (p) =>
          p.pageType === 'SERVICE_AREA' &&
          p.regionId === child.regionId &&
          p.serviceIds?.[0] === currentPrimarySvc
      );
      if (childSvcPage) pushIfNew('CHILD_REGION', childSvcPage);
    }

    // 5. RELATED_REGION: Adjacent same-level regions' SAME service pages (max 5, RULE 01-04)
    let addedAdjacent = 0;
    for (const rid of getAdjacentCandidateIds()) {
      if (addedAdjacent >= 5) break;
      const adjSvcPage = accessibleAreaPages.find(
        (p) =>
          p.pageType === 'SERVICE_AREA' &&
          p.regionId === rid &&
          p.serviceIds?.[0] === currentPrimarySvc &&
          isEligibleAdjacentTarget(p)
      );
      if (adjSvcPage) {
        pushIfNew('RELATED_REGION', adjSvcPage);
        addedAdjacent++;
      }
    }

    return results;
  }

  // On TYPE A (/areas/{region}):
  // 1. REGIONAL_SERVICE (same region's balcony & recoating pages)
  for (const svcAreaPage of accessibleAreaPages) {
    if (svcAreaPage.pageType === 'SERVICE_AREA' && svcAreaPage.regionId === currentRegionId) {
      pushIfNew('REGIONAL_SERVICE', svcAreaPage);
    }
  }

  // 2. PARENT_REGION (closest accessible ancestor first)
  for (const anc of [...hierarchy.ancestors].reverse()) {
    const parentPage = accessibleAreaPages.find(
      (p) => p.pageType === 'AREA' && p.regionId === anc.regionId
    );
    if (parentPage) pushIfNew('PARENT_REGION', parentPage);
  }

  // 3. CHILD_REGION (only actually registered & accessible child region pages)
  for (const child of hierarchy.children) {
    const childPage = accessibleAreaPages.find(
      (p) => p.pageType === 'AREA' && p.regionId === child.regionId
    );
    if (childPage) pushIfNew('CHILD_REGION', childPage);
  }

  // 4. RELATED_REGION: Adjacent same-level regions' SAME service (AREA) pages (max 5, RULE 01-04)
  let addedAdjacent = 0;
  for (const rid of getAdjacentCandidateIds()) {
    if (addedAdjacent >= 5) break;
    const relPage = accessibleAreaPages.find(
      (p) => p.pageType === 'AREA' && p.regionId === rid && isEligibleAdjacentTarget(p)
    );
    if (relPage) {
      pushIfNew('RELATED_REGION', relPage);
      addedAdjacent++;
    }
  }

  return results;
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
    if (svcIdx && page.pageType === 'SERVICE') crumbs.push({ label: '서비스 안내', href: '/services' });
    if (page.pageType === 'SERVICE_AREA' && page.serviceIds?.[0]) {
      const svcId = page.serviceIds[0];
      const parentSvc = findIfAccessible(`/services/${svcId}`);
      if (parentSvc) {
        crumbs.push({ label: parentSvc.navigation?.cardLabel || parentSvc.h1, href: parentSvc.path });
      }
      if (page.regionId) {
        const hier = resolveRegionHierarchy(page.regionId, REGION_REGISTRY);
        for (const anc of hier.ancestors) {
          const ancSvcPage = pages.find(
            (p) =>
              p.pageType === 'SERVICE_AREA' &&
              p.regionId === anc.regionId &&
              p.serviceIds?.[0] === svcId &&
              isPageAccessible(p, includeUnpublished)
          );
          if (ancSvcPage) {
            crumbs.push({ label: ancSvcPage.navigation?.cardLabel || ancSvcPage.h1, href: ancSvcPage.path });
          }
        }
      }
    }
  } else if (page.pageType === 'AREA') {
    const elasticSvc = findIfAccessible('/services/elastic-coating');
    if (elasticSvc) {
      crumbs.push({ label: elasticSvc.navigation?.cardLabel || '탄성코트', href: elasticSvc.path });
    } else {
      const areaIdx = findIfAccessible('/areas');
      if (areaIdx) crumbs.push({ label: '시공 지역', href: '/areas' });
    }
    if (page.regionId) {
      const hier = resolveRegionHierarchy(page.regionId, REGION_REGISTRY);
      for (const anc of hier.ancestors) {
        const ancPage = pages.find(
          (p) => p.pageType === 'AREA' && p.regionId === anc.regionId && isPageAccessible(p, includeUnpublished)
        );
        if (ancPage) crumbs.push({ label: ancPage.navigation?.cardLabel || ancPage.h1, href: ancPage.path });
      }
    }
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
