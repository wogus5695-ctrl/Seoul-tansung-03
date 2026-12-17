import { PageDocument, RegionalIntroSectionData } from '../types/v2';

/**
 * Decoupled Regional Editorial Page Generator (STEP 08-04-07-E3-B7)
 *
 * Architecture:
 * 1. Regional Research Facts (external verified research, never statistics substitution)
 * 2. Editorial Draft per Work Type (elastic-coating / balcony / recoating)
 * 3. PageDocument Assembly (combines verified editorial intro + sharedRefId common sections)
 *
 * STRICT GUARDRAILS:
 * - Never falls back to population / household / apartment-complex-count boilerplate.
 * - If independent editorial copy is missing, marks `editorialReviewStatus = 'CONTENT_REVIEW_REQUIRED'`
 *   and refuses to synthesize fake regional facts.
 * - All generated documents strictly start as DRAFT / PRIVATE / NOINDEX / isOperatorApproved: false.
 */

export type RegionalWorkType = 'elastic' | 'balcony' | 'recoating';

export type RegionalEditorialStatus =
  | 'RESEARCH_COMPLETED'
  | 'EDITORIAL_DRAFT'
  | 'CONTENT_REVIEW_REQUIRED'
  | 'READY_FOR_OPERATOR_REVIEW';

export interface RegionalEditorialInput {
  readonly regionId: string;
  readonly regionDisplayName: string;
  readonly sidoName: string;
  readonly workType: RegionalWorkType;
  readonly heading?: string;
  readonly paragraphs?: readonly string[];
  readonly sourceNote?: string;
  readonly editorialStatus?: RegionalEditorialStatus;
}

export interface GeneratedRegionalDraftResult {
  readonly document: PageDocument;
  readonly editorialReviewStatus: RegionalEditorialStatus;
  readonly usesStatsSubstitution: boolean;
  readonly requiresEditorialReview: boolean;
}

const STATS_SUBSTITUTION_PATTERN = /개 단지|세대\)|주민등록 인구|주민등록 세대/;

const WORK_TYPE_CONFIG: Record<
  RegionalWorkType,
  {
    readonly pageType: 'AREA' | 'SERVICE_AREA';
    readonly serviceIds: readonly string[];
    readonly pathPrefix: string;
    readonly keywordSuffix: string;
    readonly heroEyebrowSuffix: string;
    readonly heroSubtitle: string;
    readonly heroImageId: string;
    readonly introImageId: string;
    readonly introImageAlt: string;
    readonly introImageCaption: string;
  }
> = {
  elastic: {
    pageType: 'AREA',
    serviceIds: ['balcony', 'recoating'],
    pathPrefix: '/areas',
    keywordSuffix: '탄성코트',
    heroEyebrowSuffix: 'ELASTIC COATING',
    heroSubtitle: '베란다 · 세탁실 · 다용도실 · 기존 도막 재시공',
    heroImageId: 'service-balcony-card',
    introImageId: 'hero-01',
    introImageAlt: '탄성코트 시공이 완료된 일반 주거공간 베란다 벽면 참고 사진',
    introImageCaption: '※ 일반 주거공간 탄성코트 시공 완료 참고 사진 (특정 현장 아님)',
  },
  balcony: {
    pageType: 'SERVICE_AREA',
    serviceIds: ['balcony'],
    pathPrefix: '/services/balcony',
    keywordSuffix: '베란다 탄성코트',
    heroEyebrowSuffix: 'BALCONY COATING',
    heroSubtitle: '베란다 · 세탁실 · 다용도실 · 벽면 마감',
    heroImageId: 'hero-01',
    introImageId: 'service-balcony-card',
    introImageAlt: '베란다 탄성코트 시공이 완료된 깨끗한 아파트 베란다 일반 참고 사진',
    introImageCaption: '※ 일반 주거공간 베란다 탄성코트 완료 참고 사진 (특정 현장 아님)',
  },
  recoating: {
    pageType: 'SERVICE_AREA',
    serviceIds: ['recoating'],
    pathPrefix: '/services/recoating',
    keywordSuffix: '탄성코트 재시공',
    heroEyebrowSuffix: 'RECOATING',
    heroSubtitle: '들뜸 · 박리 · 벗겨짐 · 바탕면 정리',
    heroImageId: 'service-recoating-card',
    introImageId: 'content-final-cta',
    introImageAlt: '기존 들뜬 도막을 스크래퍼로 정리하는 실제 바탕면 작업 참고 사진',
    introImageCaption: '※ 일반 주거공간 기존 도막 손상 상태 참고 사진 (특정 현장 아님)',
  },
};

export function hasStatisticsSubstitution(paragraphs: readonly string[]): boolean {
  return STATS_SUBSTITUTION_PATTERN.test(paragraphs.join(' '));
}

export function buildRegionalDraftDocument(
  input: RegionalEditorialInput
): GeneratedRegionalDraftResult {
  const cfg = WORK_TYPE_CONFIG[input.workType];
  const hasIndependentEditorial =
    Boolean(input.heading?.trim()) &&
    Array.isArray(input.paragraphs) &&
    input.paragraphs.length >= 2 &&
    !hasStatisticsSubstitution(input.paragraphs);

  const editorialReviewStatus: RegionalEditorialStatus = hasIndependentEditorial
    ? input.editorialStatus ?? 'EDITORIAL_DRAFT'
    : 'CONTENT_REVIEW_REQUIRED';

  const introSection: RegionalIntroSectionData = hasIndependentEditorial
    ? {
        id: `${input.regionId}-${input.workType}-intro`,
        type: 'regional_intro',
        eyebrow: `${input.regionDisplayName} ${cfg.keywordSuffix}`,
        heading: input.heading!.trim(),
        paragraphs: [...input.paragraphs!],
        sourceNote:
          input.sourceNote ||
          '지역 행정구역 기준: 행정안전부 공식 코드. 개별 건물 상태와 방문 가능 여부는 사진 상담 시 확인합니다.',
        imageId: cfg.introImageId,
        imageAlt: cfg.introImageAlt,
        imageCaption: cfg.introImageCaption,
      }
    : {
        id: `${input.regionId}-${input.workType}-intro`,
        type: 'regional_intro',
        eyebrow: `${input.regionDisplayName} ${cfg.keywordSuffix}`,
        heading: `${input.regionDisplayName} ${cfg.keywordSuffix} 현장 확인 안내`,
        paragraphs: [
          `${input.regionDisplayName} 지역 독립 원고 및 현장 특성 조사가 아직 완료되지 않았습니다. 통계 치환형 자동 문구로 대체하지 않으며, 실제 지역 조사와 원고 검수 완료 후 내용을 보강합니다.`,
          '시공 희망 공간의 전체 사진과 기존 벽면 근접 사진을 전달해 주시면 필요한 밑작업 범위와 실제 방문 가능 일정을 상담 시 확인해 드립니다.',
        ],
        sourceNote:
          'CONTENT_REVIEW_REQUIRED: 독립 지역 조사 및 원고 검수 대기 상태 (통계 치환 자동 생성 미사용).',
        imageId: cfg.introImageId,
        imageAlt: cfg.introImageAlt,
        imageCaption: cfg.introImageCaption,
      };

  const pageIdPrefix =
    input.workType === 'elastic' ? 'page-area' : `page-service-${input.workType}`;

  const doc: PageDocument = {
    pageId: `${pageIdPrefix}-${input.regionId}`,
    pageType: cfg.pageType,
    path: `${cfg.pathPrefix}/${input.regionId}`,
    primaryKeyword: `${input.regionDisplayName} ${cfg.keywordSuffix}`,
    relatedKeywords: [
      `${input.sidoName} ${input.regionDisplayName} ${cfg.keywordSuffix}`,
      `${input.regionDisplayName} ${cfg.keywordSuffix} 시공`,
    ],
    searchIntent: {
      intentKey: `${input.regionId}::${input.workType === 'elastic' ? 'elastic-coating' : input.workType}`,
      summary: `${input.regionDisplayName} ${cfg.keywordSuffix} 독립 안내 문서`,
      candidateQueries: [`${input.regionDisplayName} ${cfg.keywordSuffix}`],
    },
    serviceIds: [...cfg.serviceIds],
    regionId: input.regionId,
    seo: {
      title: `${input.regionDisplayName} ${cfg.keywordSuffix} 시공 안내 | 올케어`,
      description: `${input.regionDisplayName} ${cfg.keywordSuffix} 작업 기준 및 사전 사진 상담 안내.`,
      ogImageId: cfg.heroImageId,
    },
    h1: `${input.regionDisplayName} ${cfg.keywordSuffix} 올케어`,
    sections: [
      {
        id: `${input.regionId}-${input.workType}-hero`,
        type: 'hero',
        variant: 'regional_centered',
        eyebrow: `${input.regionDisplayName} · ${cfg.heroEyebrowSuffix}`,
        heading: `${input.regionDisplayName} ${cfg.keywordSuffix} 올케어`,
        subtitle: cfg.heroSubtitle,
        imageId: cfg.heroImageId,
        showCta: true,
        primaryCtaLabel: '카카오톡 사진 상담',
      },
      introSection,
      {
        id: `${input.regionId}-${input.workType}-links`,
        type: 'region_links',
        mode: 'contextual',
        heading: `${input.regionDisplayName} 관련 지역 및 세부 시공 안내`,
        subtitle: '연결된 상위·하위 지역과 동일 지역의 다른 작업명 안내로 이동하실 수 있습니다.',
      },
      {
        id: `${input.regionId}-${input.workType}-cta`,
        type: 'cta',
        heading: '시공 범위 상담 안내',
        description:
          '벽면 전체 사진과 신경 쓰이는 손상 부위 사진을 보내주시면 방문 가능 여부와 필요한 작업 범위를 안내해 드립니다.',
      },
    ],
    navigation: {
      showInHeader: false,
      showInFooter: false,
      showInMainCards: false,
      cardLabel: `${input.regionDisplayName} ${cfg.keywordSuffix}`,
    },
    governance: {
      editorialStatus: 'DRAFT',
      visibility: 'PRIVATE',
      indexPolicy: 'NOINDEX',
      contentUpdatedAt: '2026-12-17',
      reviewStatus: 'PENDING',
      isOperatorApproved: false,
    },
  };

  return {
    document: doc,
    editorialReviewStatus,
    usesStatsSubstitution: hasStatisticsSubstitution(introSection.paragraphs),
    requiresEditorialReview: !hasIndependentEditorial,
  };
}
