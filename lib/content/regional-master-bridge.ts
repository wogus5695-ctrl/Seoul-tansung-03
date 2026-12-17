import {
  RegionDefinition,
  RegionalMasterRecord,
  SearchIntentSpec,
} from '../types/v2';

/**
 * Regional Master -> V2 E2 Contract Bridge (STEP 08-04-07-E3)
 *
 * Converts an operator-approved `RegionalMasterRecord` from `docs/regional-expansion/V1.0/regional-master.json`
 * into E2-compatible `RegionDefinition` and `SearchIntentSpec` structures without mutating
 * the live `REGION_REGISTRY` or auto-generating any page files.
 */

export function regionalMasterToRegionDefinition(
  record: RegionalMasterRecord
): RegionDefinition {
  const shortSido = record.sido.replace(/(특별시|광역시|도)$/, '');
  const sigugun = [record.siGun, record.gu].filter(Boolean).join(' ') || undefined;

  return {
    regionId: record.regionId,
    name: record.displayName,
    fullName: record.fullName,
    level: record.regionLevel,
    subdivisionType: record.subdivisionType,
    officialCode: record.officialCodes[0],
    parentRegionId: record.parentRegionId,
    sido: shortSido,
    ...(record.regionLevel !== 'SIDO' && sigugun ? { sigugun } : {}),
    ...(record.regionLevel === 'DONG' ? { dong: record.displayName } : {}),
    aliases: record.aliases,
    serviceCoverage: {
      status: record.serviceCoverageStatus,
      scopeSummary: `${record.fullName} 탄성코트 상담 안내 후보 (실제 방문 시공 가능 여부는 운영자 확인 필요)`,
    },
  };
}

export function regionalMasterToSearchIntent(
  record: RegionalMasterRecord,
  serviceIntentSlug: string = 'elastic-coating'
): SearchIntentSpec {
  return {
    intentKey: `${record.regionId}::${serviceIntentSlug}`,
    summary: `${record.fullName} 지역의 탄성코트 시공 안내 및 상담 확인`,
    candidateQueries: record.candidateQueries,
  };
}
