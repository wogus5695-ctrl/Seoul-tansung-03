import path from 'path';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { SERVICE_REGISTRY } from '../../content/services/services.registry';
import { REGION_REGISTRY } from '../../content/regions/regions.registry';
import { CASE_REGISTRY } from '../../content/cases/cases.registry';
import {
  CaseRecord,
  MediaAsset,
  PageDocument,
  RegionDefinition,
  ServiceDefinition,
  ValidationIssue,
  ValidationReport,
} from '../types/v2';
import { detectPathCollisions, isValidV2Path } from '../routing/url-engine';
import { mediaFileExistsOnDisk } from '../content/image-engine';
import { evaluatePageIndexing } from '../seo/indexing-engine';
import { resolveRegionalTemplateSections } from '../../content/shared/regional-page-templates';

/**
 * M10. QA / RELEASE VALIDATOR
 * Separates:
 * - REGISTRY / BUILD checks (duplicate IDs, duplicate paths, broken references, invalid schema)
 * - DRAFT checks (warnings allowed while drafting without breaking build)
 * - PUBLICATION checks (strict requirements for PUBLIC + ALLOW pages)
 */

export interface ValidatorInput {
  readonly pages: readonly PageDocument[];
  readonly media?: readonly MediaAsset[];
  readonly services?: readonly ServiceDefinition[];
  readonly regions?: readonly RegionDefinition[];
  readonly cases?: readonly CaseRecord[];
  readonly publicDir?: string;
  readonly checkDiskFiles?: boolean;
}

export function validateV2Site(input: ValidatorInput): ValidationReport {
  const media = input.media ?? MEDIA_REGISTRY;
  const services = input.services ?? SERVICE_REGISTRY;
  const regions = input.regions ?? REGION_REGISTRY;
  const cases = input.cases ?? CASE_REGISTRY;
  const publicDir = input.publicDir ?? path.join(process.cwd(), 'public');
  const checkDiskFiles = input.checkDiskFiles ?? true;

  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const mediaMap = new Map(media.map((m) => [m.imageId, m]));
  const serviceSet = new Set(services.map((s) => s.serviceId));
  const regionMap = new Map(regions.map((r) => [r.regionId, r]));
  const regionSet = new Set(regions.map((r) => r.regionId));
  const caseSet = new Set(cases.map((c) => c.caseId));
  const seenIntentKeys = new Map<string, string>();

  // 1. Duplicate Page ID & Duplicate Path check (always ERROR)
  const collisions = detectPathCollisions(input.pages);
  for (const dupId of collisions.duplicatePageIds) {
    errors.push({
      code: 'DUPLICATE_PAGE_ID',
      severity: 'ERROR',
      scope: 'REGISTRY',
      pageId: dupId,
      message: `Duplicate pageId detected: ${dupId}`,
    });
  }
  for (const dupPath of collisions.duplicatePaths) {
    errors.push({
      code: 'DUPLICATE_PATH',
      severity: 'ERROR',
      scope: 'REGISTRY',
      path: dupPath,
      message: `Duplicate canonical path detected: ${dupPath}`,
    });
  }

  // 2. Media disk existence check
  if (checkDiskFiles) {
    for (const asset of media) {
      if (!mediaFileExistsOnDisk(asset, publicDir)) {
        errors.push({
          code: 'MISSING_MEDIA_FILE',
          severity: 'ERROR',
          scope: 'REGISTRY',
          message: `Media asset "${asset.imageId}" points to missing file: ${asset.filePath}`,
        });
      }
    }
  }

  // 3. Validate each page
  let publicPages = 0;
  let sitemapEligiblePages = 0;

  for (const page of input.pages) {
    const isPublic = page.governance.visibility === 'PUBLIC';
    if (isPublic) publicPages++;

    const idxEval = evaluatePageIndexing(page);
    if (idxEval.isSitemapEligible) sitemapEligiblePages++;

    // Path format validation
    if (!isValidV2Path(page.path)) {
      errors.push({
        code: 'INVALID_PATH_FORMAT',
        severity: 'ERROR',
        scope: 'REGISTRY',
        pageId: page.pageId,
        path: page.path,
        message: `Invalid V2 path format "${page.path}" (must be lowercase ASCII + hyphens).`,
      });
    }

    // Core structural fields
    if (!page.pageId || !page.h1 || !Array.isArray(page.sections)) {
      errors.push({
        code: 'INVALID_PAGE_STRUCTURE',
        severity: 'ERROR',
        scope: 'REGISTRY',
        pageId: page.pageId,
        path: page.path,
        message: `Page "${page.pageId}" is missing required structural fields (pageId, h1, sections).`,
      });
    }

    // Publication strictness vs Draft tolerance
    if (isPublic) {
      if (!page.seo.title?.trim() || !page.seo.description?.trim()) {
        errors.push({
          code: 'PUBLIC_MISSING_SEO',
          severity: 'ERROR',
          scope: 'PUBLICATION',
          pageId: page.pageId,
          path: page.path,
          message: `PUBLIC page "${page.pageId}" must have non-empty seo.title and seo.description.`,
        });
      }
      if (!page.governance.isOperatorApproved || page.governance.editorialStatus !== 'READY') {
        errors.push({
          code: 'UNAPPROVED_PUBLIC_PAGE',
          severity: 'ERROR',
          scope: 'PUBLICATION',
          pageId: page.pageId,
          path: page.path,
          message: `PUBLIC page "${page.pageId}" requires editorialStatus=READY and isOperatorApproved=true.`,
        });
      }
    } else if (page.sections.length === 0) {
      warnings.push({
        code: 'DRAFT_EMPTY_SECTIONS',
        severity: 'WARNING',
        scope: 'DRAFT',
        pageId: page.pageId,
        path: page.path,
        message: `DRAFT page "${page.pageId}" has no content sections yet.`,
      });
    }

    // Service references
    for (const sid of [...(page.serviceIds ?? []), ...(page.relatedServiceIds ?? [])]) {
      if (!serviceSet.has(sid)) {
        errors.push({
          code: 'UNKNOWN_SERVICE_REF',
          severity: 'ERROR',
          scope: 'REGISTRY',
          pageId: page.pageId,
          path: page.path,
          message: `Page "${page.pageId}" references unknown serviceId "${sid}".`,
        });
      }
    }

    // Region references
    for (const rid of [...(page.regionId ? [page.regionId] : []), ...(page.relatedRegionIds ?? [])]) {
      if (!regionSet.has(rid)) {
        errors.push({
          code: 'UNKNOWN_REGION_REF',
          severity: 'ERROR',
          scope: 'REGISTRY',
          pageId: page.pageId,
          path: page.path,
          message: `Page "${page.pageId}" references unknown regionId "${rid}".`,
        });
      }
    }

    // Case references (page-level & section-level)
    const referencedCaseIds = new Set<string>(page.relatedCaseIds ?? []);
    if (page.caseId) referencedCaseIds.add(page.caseId);
    for (const sec of page.sections) {
      if (sec.type === 'case_cards' && sec.caseIds) {
        for (const cid of sec.caseIds) referencedCaseIds.add(cid);
      }
    }
    for (const cid of referencedCaseIds) {
      if (!caseSet.has(cid)) {
        errors.push({
          code: 'UNKNOWN_CASE_REF',
          severity: 'ERROR',
          scope: 'REGISTRY',
          pageId: page.pageId,
          path: page.path,
          message: `Page "${page.pageId}" references non-existent caseId "${cid}".`,
        });
      }
    }

    // Duplicate representative search intent detection (STEP 08-04-07-E2)
    if (page.searchIntent?.intentKey) {
      const normalizedKey = page.searchIntent.intentKey.trim().toLowerCase();
      const existingPageId = seenIntentKeys.get(normalizedKey);
      if (existingPageId) {
        const issue: ValidationIssue = {
          code: 'DUPLICATE_SEARCH_INTENT',
          severity: isPublic ? 'ERROR' : 'WARNING',
          scope: isPublic ? 'PUBLICATION' : 'DRAFT',
          pageId: page.pageId,
          path: page.path,
          message: `Page "${page.pageId}" shares duplicate searchIntent.intentKey "${normalizedKey}" with "${existingPageId}".`,
        };
        if (issue.severity === 'ERROR') errors.push(issue);
        else warnings.push(issue);
      } else {
        seenIntentKeys.set(normalizedKey, page.pageId);
      }
    }

    // Region coverage publication guard (cannot publish UNVERIFIED/UNAVAILABLE region as PUBLIC)
    if (
      isPublic &&
      (page.pageType === 'AREA' || page.pageType === 'SERVICE_AREA') &&
      page.regionId
    ) {
      const regMeta = regionMap.get(page.regionId);
      if (!regMeta?.serviceCoverage || regMeta.serviceCoverage.status !== 'CONFIRMED') {
        const covStatus = regMeta?.serviceCoverage?.status ?? 'UNVERIFIED(MISSING)';
        errors.push({
          code: 'UNCONFIRMED_REGION_PUBLICATION',
          severity: 'ERROR',
          scope: 'PUBLICATION',
          pageId: page.pageId,
          path: page.path,
          message: `PUBLIC regional page "${page.pageId}" cannot be published while region "${page.regionId}" serviceCoverage is "${covStatus}".`,
        });
      }
    }

    // Image references (SEO, navigation, sections — resolving shared templates too)
    const referencedImageIds = new Set<string>();
    if (page.seo.ogImageId) referencedImageIds.add(page.seo.ogImageId);
    if (page.navigation?.cardImageId) referencedImageIds.add(page.navigation.cardImageId);
    for (const sec of resolveRegionalTemplateSections(page, input.pages, true)) {
      if (
        (sec.type === 'hero' ||
          sec.type === 'image_text' ||
          sec.type === 'regional_intro' ||
          sec.type === 'service_intro' ||
          sec.type === 'service_coverage_map') &&
        sec.imageId
      ) {
        referencedImageIds.add(sec.imageId);
      }
      if (sec.type === 'before_after') {
        for (const item of sec.items) {
          if (item.beforeImageId) referencedImageIds.add(item.beforeImageId);
          if (item.afterImageId) referencedImageIds.add(item.afterImageId);
        }
      }
      if (sec.type === 'gallery') {
        for (const item of sec.items) {
          if (item.imageId) referencedImageIds.add(item.imageId);
        }
      }
      if (sec.type === 'bento_grid') {
        for (const item of sec.items) {
          if (item.imageId) referencedImageIds.add(item.imageId);
          if (item.diagram?.imageId) referencedImageIds.add(item.diagram.imageId);
        }
      }
      if (sec.type === 'service_cards' && sec.cardOverrides) {
        for (const ov of Object.values(sec.cardOverrides)) {
          if (ov?.imageId) referencedImageIds.add(ov.imageId);
        }
      }
      if (sec.type === 'comparison') {
        for (const item of sec.items) {
          if (item.imageId) referencedImageIds.add(item.imageId);
        }
      }
      if (sec.type === 'process') {
        for (const step of sec.steps) {
          if (step.imageId) referencedImageIds.add(step.imageId);
        }
      }
      if (sec.type === 'wall_prep_diagram' && sec.diagram?.imageId) {
        referencedImageIds.add(sec.diagram.imageId);
      }
    }
    const isRegionalPage = page.pageType === 'AREA' || page.pageType === 'SERVICE_AREA';
    for (const iid of referencedImageIds) {
      const asset = mediaMap.get(iid);
      if (!asset) {
        errors.push({
          code: 'UNKNOWN_IMAGE_REF',
          severity: 'ERROR',
          scope: 'REGISTRY',
          pageId: page.pageId,
          path: page.path,
          message: `Page "${page.pageId}" references non-existent imageId "${iid}".`,
        });
      } else {
        if (isRegionalPage && asset.usageScope === 'SERVICES_ONLY') {
          errors.push({
            code: 'IMAGE_SCOPE_VIOLATION',
            severity: 'ERROR',
            scope: 'REGISTRY',
            pageId: page.pageId,
            path: page.path,
            message: `Regional page "${page.pageId}" references SERVICES_ONLY image "${iid}" without regional approval.`,
          });
        }
        if (isPublic && !asset.approvedForPublic) {
          errors.push({
            code: 'UNAPPROVED_IMAGE_ON_PUBLIC_PAGE',
            severity: 'ERROR',
            scope: 'PUBLICATION',
            pageId: page.pageId,
            path: page.path,
            message: `PUBLIC page "${page.pageId}" references unapproved image "${iid}".`,
          });
        }
      }
    }
  }

  // 4. Case Registry duplicate ID, duplicate sourcePostId, publication & image checks
  const pageById = new Map(input.pages.map((p) => [p.pageId, p]));
  const seenCaseIds = new Set<string>();
  const seenSourcePostIds = new Set<string>();
  for (const c of cases) {
    if (seenCaseIds.has(c.caseId)) {
      errors.push({
        code: 'DUPLICATE_CASE_ID',
        severity: 'ERROR',
        scope: 'REGISTRY',
        message: `Duplicate caseId detected: ${c.caseId}`,
      });
    }
    seenCaseIds.add(c.caseId);

    // Consistency check between CaseRecord.publication and linked PageDocument.governance
    if (c.pageId) {
      const linkedPage = pageById.get(c.pageId);
      if (linkedPage) {
        const g = linkedPage.governance;
        const p = c.publication;
        if (
          g.visibility !== p.visibility ||
          g.indexPolicy !== p.indexPolicy ||
          g.isOperatorApproved !== p.isOperatorApproved ||
          g.editorialStatus !== p.editorialStatus
        ) {
          errors.push({
            code: 'CASE_PAGE_PUBLICATION_MISMATCH',
            severity: 'ERROR',
            scope: 'PUBLICATION',
            pageId: c.pageId,
            path: linkedPage.path,
            message: `Case "${c.caseId}" publication state mismatches linked page "${c.pageId}" governance.`,
          });
        }
      }
    }

    if (c.sourcePostId) {
      if (seenSourcePostIds.has(c.sourcePostId)) {
        errors.push({
          code: 'DUPLICATE_SOURCE_POST_ID',
          severity: 'ERROR',
          scope: 'REGISTRY',
          message: `Duplicate sourcePostId "${c.sourcePostId}" detected in case "${c.caseId}".`,
        });
      }
      seenSourcePostIds.add(c.sourcePostId);
    }

    if (c.publication.visibility === 'PUBLIC' && (!c.imagesApproved || !c.contentVerified || !c.publication.isOperatorApproved)) {
      errors.push({
        code: 'UNAPPROVED_PUBLIC_CASE',
        severity: 'ERROR',
        scope: 'PUBLICATION',
        message: `PUBLIC case "${c.caseId}" requires contentVerified, imagesApproved, and isOperatorApproved.`,
      });
    }

    const imgIds = [
      ...(c.coverImageId ? [c.coverImageId] : []),
      ...c.beforeImageIds,
      ...c.duringImageIds,
      ...c.afterImageIds,
    ];
    for (const iid of imgIds) {
      const asset = mediaMap.get(iid);
      if (!asset) {
        errors.push({
          code: 'CASE_UNKNOWN_IMAGE_REF',
          severity: 'ERROR',
          scope: 'REGISTRY',
          message: `Case "${c.caseId}" references unknown imageId "${iid}".`,
        });
      } else if (c.publication.visibility === 'PUBLIC' && !asset.approvedForPublic) {
        errors.push({
          code: 'CASE_UNAPPROVED_IMAGE_REF',
          severity: 'ERROR',
          scope: 'PUBLICATION',
          message: `PUBLIC case "${c.caseId}" references unapproved image "${iid}".`,
        });
      }
    }
  }

  const buildErrors = errors.filter((e) => e.scope === 'REGISTRY');
  const pubErrors = errors.filter((e) => e.scope === 'PUBLICATION');

  return {
    isValidForBuild: buildErrors.length === 0,
    isValidForPublication: buildErrors.length === 0 && pubErrors.length === 0,
    totalPages: input.pages.length,
    publicPages,
    sitemapEligiblePages,
    errors,
    warnings,
  };
}
