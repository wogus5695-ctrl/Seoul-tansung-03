import { CASE_REGISTRY } from '../../content/cases/cases.registry';
import { REGION_REGISTRY } from '../../content/regions/regions.registry';
import { CaseRecord, RegionDefinition } from '../types/v2';

/**
 * M04. CASE ENGINE
 * - Single-source case registry management (1 real site = 1 stable caseId)
 * - Resolves cases for service pages and region pages without duplicating case URLs
 * - Implements 4-tier regional matching contract (Section 16):
 *   EXACT | WITHIN_REGION | RELATED | NONE
 * - Strictly blocks unverified-region cases from being attributed as regional work
 */

export type CaseMatchType =
  | 'EXACT'
  | 'WITHIN_REGION'
  | 'RELATED'
  | 'SERVICE_MATCH'
  | 'EXPLICIT'
  | 'EXACT_REGION' // legacy alias preserved for backwards compatibility
  | 'ADJACENT_REGION'; // legacy alias preserved for backwards compatibility

export interface ResolvedCaseCard {
  readonly record: CaseRecord;
  readonly caseUrl: string;
  readonly matchType: CaseMatchType;
  readonly displayRegionBadge: string | null;
  readonly isUnapprovedPreview: boolean;
}

export function buildCasePath(caseId: string): string {
  return `/cases/${caseId}`;
}

export function getCaseById(
  caseId: string,
  cases: readonly CaseRecord[] = CASE_REGISTRY
): CaseRecord | null {
  return cases.find((c) => c.caseId === caseId) ?? null;
}

export function isCasePublishable(record: CaseRecord): boolean {
  return (
    record.contentVerified &&
    record.imagesApproved &&
    record.publication.visibility === 'PUBLIC' &&
    record.publication.editorialStatus === 'READY' &&
    record.publication.isOperatorApproved
  );
}

export function isCaseRegionVerified(record: CaseRecord): boolean {
  if (!record.confirmedRegionId) return false;
  if (record.regionVerificationStatus === 'UNVERIFIED') return false;
  return true;
}

function isWithinRegion(
  targetRegionId: string,
  caseRegionId: string,
  regions: readonly RegionDefinition[]
): boolean {
  const target = regions.find((r) => r.regionId === targetRegionId);
  const caseReg = regions.find((r) => r.regionId === caseRegionId);
  if (!target || !caseReg) return false;
  return (
    caseReg.parentRegionId === target.regionId ||
    target.parentRegionId === caseReg.regionId
  );
}

export function resolveCasesForPage(params: {
  explicitCaseIds?: readonly string[];
  regionId?: string | null;
  serviceIds?: readonly string[];
  allowAdjacentRegionFallback?: boolean;
  includeUnpublished?: boolean;
  cases?: readonly CaseRecord[];
  regions?: readonly RegionDefinition[];
}): ResolvedCaseCard[] {
  const allCases = params.cases ?? CASE_REGISTRY;
  const allRegions = params.regions ?? REGION_REGISTRY;
  const eligibleCases = params.includeUnpublished
    ? allCases
    : allCases.filter(isCasePublishable);

  const results: ResolvedCaseCard[] = [];
  const seen = new Set<string>();

  const serviceMatches = (c: CaseRecord) =>
    !params.serviceIds ||
    params.serviceIds.length === 0 ||
    params.serviceIds.some((sid) => c.serviceIds.includes(sid));

  const pushUnique = (record: CaseRecord, matchType: CaseMatchType) => {
    if (seen.has(record.caseId)) return;
    seen.add(record.caseId);
    results.push({
      record,
      caseUrl: buildCasePath(record.caseId),
      matchType,
      displayRegionBadge: isCaseRegionVerified(record)
        ? record.confirmedRegionLabel
        : null,
      isUnapprovedPreview: !isCasePublishable(record),
    });
  };

  // 1. Explicit case references
  if (params.explicitCaseIds && params.explicitCaseIds.length > 0) {
    for (const cid of params.explicitCaseIds) {
      const found = eligibleCases.find((c) => c.caseId === cid);
      if (found) pushUnique(found, 'EXPLICIT');
    }
    return results;
  }

  // 2. Regional page resolution (EXACT -> WITHIN_REGION -> RELATED -> NONE)
  if (params.regionId) {
    // 2a. EXACT: verified regionId === target regionId + service match
    for (const c of eligibleCases) {
      if (
        isCaseRegionVerified(c) &&
        c.confirmedRegionId === params.regionId &&
        serviceMatches(c)
      ) {
        pushUnique(c, 'EXACT');
      }
    }

    // 2b. WITHIN_REGION: verified administrative parent/child relationship
    for (const c of eligibleCases) {
      if (
        isCaseRegionVerified(c) &&
        c.confirmedRegionId &&
        c.confirmedRegionId !== params.regionId &&
        isWithinRegion(params.regionId, c.confirmedRegionId, allRegions) &&
        serviceMatches(c)
      ) {
        pushUnique(c, 'WITHIN_REGION');
      }
    }

    // 2c. RELATED: verified case from another/adjacent region (clearly labeled, never counted as local work)
    if (params.allowAdjacentRegionFallback && results.length === 0) {
      const regionDef = allRegions.find((r) => r.regionId === params.regionId);
      const adjacentIds = regionDef?.adjacentRegionIds ?? [];
      for (const c of eligibleCases) {
        if (
          isCaseRegionVerified(c) &&
          c.confirmedRegionId &&
          c.confirmedRegionId !== params.regionId &&
          (adjacentIds.includes(c.confirmedRegionId) || serviceMatches(c))
        ) {
          pushUnique(c, 'RELATED');
        }
      }
    }

    return results;
  }

  // 3. Service-level match (when no specific region is requested)
  if (params.serviceIds && params.serviceIds.length > 0) {
    for (const c of eligibleCases) {
      if (serviceMatches(c)) {
        pushUnique(c, 'SERVICE_MATCH');
      }
    }
    return results;
  }

  // 4. General listing (e.g., Home / Cases index)
  for (const c of eligibleCases) {
    pushUnique(c, 'SERVICE_MATCH');
  }
  return results;
}
