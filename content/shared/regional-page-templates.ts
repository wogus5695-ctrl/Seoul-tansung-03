import {
  BeforeAfterSectionData,
  ComparisonSectionData,
  ContentSection,
  EstimateGuideSectionData,
  GallerySectionData,
  PageDocument,
  ProcessSectionData,
  RegionLinksSectionData,
  RegionalTemplateId,
  ServiceCoverageMapSectionData,
  WallPrepDiagramSectionData,
} from '../../lib/types/v2';
import { isPageAccessible } from '../../lib/content/page-registry';
import { resolveSharedSection } from './regional-common-sections';

/**
 * Reusable Regional Keyword Template Master (STEP 08-04-07-L2-A)
 *
 * Strictly separates:
 * 1. Region-specific independent data (Hero, regional_intro / Gemini editorial, FAQ,
 *    contextual region_links, CTA — always preserved verbatim from PageDocument).
 * 2. Work-type shared visual modules (REGIONAL_TEMPLATE_A / B / C):
 *    - Zero hardcoded region names or region URLs.
 *    - Strictly GLOBAL / GENERAL_REFERENCE images (zero SERVICES_ONLY leakage).
 *    - Dynamic same-region link resolution gated by isPageAccessible().
 */

const SHARED_BEFORE_AFTER_ITEMS = [
  {
    id: 'tpl-ba-01',
    label: '01',
    spaceTitle: '한층 밝고 깔끔해진 베란다',
    summary: '노후된 기존 벽면을 정리하고 밝고 균일한 탄성코트로 마감한 일반 참고 사진',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-02-before',
    afterImageId: 'ba-02-after',
    beforeAlt: '일반 주거공간 베란다 탄성코트 시공 전 기존 벽면 상태 참고 사진',
    afterAlt: '일반 주거공간 베란다 탄성코트 시공 후 정돈된 벽면 상태 참고 사진',
  },
  {
    id: 'tpl-ba-02',
    label: '02',
    spaceTitle: '보일러와 배관 주변까지 깔끔하게',
    summary: '보일러와 배관 주변 오염 벽면을 보양·정리 후 균일하게 마감한 일반 참고 사진',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-01-before',
    afterImageId: 'ba-01-after',
    beforeAlt: '일반 주거공간 보일러실 탄성코트 시공 전 기존 벽면 상태 참고 사진',
    afterAlt: '일반 주거공간 보일러실 탄성코트 시공 후 정돈된 벽면 상태 참고 사진',
  },
  {
    id: 'tpl-ba-03',
    label: '03',
    spaceTitle: '다용도 공간 벽면 마감 (일반 참고)',
    summary: '일반 주거공간 다용도실 시공 전후 참고 사진 (촬영 각도에 차이가 있는 시공 전후 사진입니다.)',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-03-before',
    afterImageId: 'ba-03-after',
    beforeAlt: '일반 주거공간 다용도실 탄성코트 시공 전 기존 벽면 상태 참고 사진',
    afterAlt: '일반 주거공간 다용도실 탄성코트 시공 후 정돈된 벽면 상태 참고 사진',
  },
  {
    id: 'tpl-ba-04',
    label: '04',
    spaceTitle: '배관 주변 벽면까지 깔끔하게',
    summary: '가스 계량기와 배관 주변 오염 벽면을 정리해 마감한 일반 참고 사진 (촬영 각도에 차이가 있는 시공 전후 사진입니다.)',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-04-before',
    afterImageId: 'ba-04-after',
    beforeAlt: '일반 주거공간 가스 계량기와 배관 주변 탄성코트 시공 전 벽면 참고 사진',
    afterAlt: '일반 주거공간 가스 계량기와 배관 주변 탄성코트 시공 후 마감 참고 사진',
  },
  {
    id: 'tpl-ba-05',
    label: '05',
    spaceTitle: '손상된 베란다 천장 마감 개선',
    summary: '도막이 들뜨고 벗겨진 베란다 천장을 정리해 마감한 일반 참고 사진 (촬영 각도에 차이가 있는 시공 전후 사진입니다.)',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-05-before',
    afterImageId: 'ba-05-after',
    beforeAlt: '일반 주거공간 베란다 천장 도막 손상 및 정리 작업 참고 사진',
    afterAlt: '일반 주거공간 베란다 천장 탄성코트 시공 후 마감 참고 사진',
  },
  {
    id: 'tpl-ba-06',
    label: '06',
    spaceTitle: '한층 깔끔해진 베란다 벽면',
    summary: '창틀 하단과 모서리 오염 벽면을 정리하고 균일하게 마감한 일반 참고 사진',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-06-before',
    afterImageId: 'ba-06-after',
    beforeAlt: '일반 주거공간 창틀 하단 오염이 있는 베란다 시공 전 참고 사진',
    afterAlt: '일반 주거공간 창틀 하단과 벽면이 정돈된 베란다 시공 후 참고 사진',
  },
];

const SHARED_SPACE_PORTFOLIO: Omit<GallerySectionData, 'id'> = {
  type: 'gallery',
  variant: 'asymmetric',
  heading: '탄성코트가 필요한 공간',
  subtitle:
    '베란다부터 세탁실, 다용도실까지. 관리하기 편하고 깔끔한 생활공간을 원하신다면 탄성코트를 만나보세요.',
  items: [
    {
      id: 'tpl-space-balcony',
      phase: 'AFTER',
      title: '앞·뒤 베란다',
      imageId: 'hero-01',
      alt: '탄성코트 시공이 완료된 일반 주거공간 베란다 벽면 참고 사진',
      caption:
        '햇빛과 외부 공기에 자주 노출되는 베란다. 벽면과 천장을 균일하게 마감해 한층 밝고 깔끔한 공간으로 만들어 드립니다.',
    },
    {
      id: 'tpl-space-laundry',
      phase: 'AFTER',
      title: '세탁실 · 보일러실',
      imageId: 'ba-01-after',
      alt: '보일러와 배관 주변 벽면까지 정돈된 일반 주거공간 보일러실 탄성코트 참고 사진',
      caption:
        '물 사용이 잦은 공간도 깔끔하게 관리할 수 있도록 세탁기와 보일러, 배관 주변까지 세심하게 마감합니다.',
    },
    {
      id: 'tpl-space-utility',
      phase: 'AFTER',
      title: '다용도실',
      imageId: 'ba-03-after',
      alt: '탄성코트 시공 후 정돈된 일반 주거공간 다용도실 벽면 참고 사진',
      caption:
        '생활용품과 짐을 보관하는 다용도실도 벽면을 깨끗하게 정리하고 탄성코트로 마감해 보세요.',
    },
  ],
  disclaimer: '올케어 시공 참고 사진입니다.',
};

const SHARED_WALL_DIAGRAM: Omit<WallPrepDiagramSectionData, 'id'> = {
  type: 'wall_prep_diagram',
  heading: '덧칠보다 중요한 밑작업',
  description:
    '손상된 기존 마감을 그대로 덮기보다 필요한 부분을 정리하고 보수한 후 시공합니다.',
  diagram: {
    imageId: 'wall-preparation-comparison',
    imageAlt:
      '손상된 기존 벽면에 단순 덧칠한 경우와 벽면 정리 및 보수 후 탄성코트로 마감한 경우의 단면 비교 개념도',
    leftTitle: '단순 덧칠',
    leftLayers: ['새로운 마감', '손상된 기존 마감', '벽면'],
    leftCaption: '손상된 부분이 남음',
    rightTitle: '올케어 시공',
    rightLayers: ['탄성코트 마감', '정리·보수', '기존 벽면'],
    rightCaption: '필요한 밑작업 후 마감',
    note: '벽면 정리와 마감의 차이를 보여주는 개념도입니다.',
  },
};

// Strictly GLOBAL images (svc-img-04 approved for GLOBAL general reference in STEP L2-B)
const SHARED_PROCESS_ELASTIC_BALCONY: Omit<ProcessSectionData, 'id'> = {
  type: 'process',
  variant: 'photo_timeline',
  heading: '완성도는 시공 과정에서 달라집니다.',
  subtitle:
    '보양부터 벽면 정리, 탄성코트 시공과 마무리까지. 올케어는 작업의 모든 과정에 기본을 지킵니다.',
  steps: [
    {
      step: '01',
      title: '꼼꼼한 보양 작업',
      description:
        '창문과 바닥, 세탁기와 보일러 주변에 도료가 묻지 않도록 꼼꼼하게 보호합니다.',
      imageId: 'svc-img-04',
      imageAlt: '시공 전 창호와 바닥, 벽면 인접 시설물을 비닐로 보양한 작업 준비 모습 일반 참고 사진',
    },
    {
      step: '02',
      title: '벽면 정리 및 보수',
      description:
        '들뜨거나 벗겨진 부분을 정리하고 균열과 패인 부분을 보수해 탄성코트 시공을 준비합니다.',
      imageId: 'service-recoating-card',
      imageAlt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
    },
    {
      step: '03',
      title: '탄성코트 시공',
      description:
        '공간의 사용환경과 벽면 상태에 맞춰 천장과 벽면을 균일한 질감으로 마감합니다.',
      imageId: 'hero-01',
      imageAlt: '탄성코트 시공이 완료된 일반 주거공간 벽면 참고 사진',
      imageNote: '탄성코트 마감 결과 참고 사진',
    },
    {
      step: '04',
      title: '마무리 및 시공 확인',
      description:
        '보양재를 제거하고 마감 상태를 확인한 뒤 시공 후 건조와 환기 방법을 안내해 드립니다.',
      imageId: 'hero-02',
      imageAlt: '탄성코트 시공이 완료된 세탁실 및 베란다 벽면 일반 참고 사진',
    },
  ],
  note: '각 사진은 시공 단계 이해를 돕기 위한 올케어 현장 참고 사진이며, 실제 공정은 현장 상태에 따라 달라집니다.',
};

const SHARED_CONSULTATION_PREP = {
  heading: '사진을 보내주시면 상담이 더욱 수월합니다.',
  description:
    '시공을 원하시는 공간과 기존 벽면의 상태를 사진으로 보내주세요. 필요한 작업 범위와 시공 견적을 안내해 드립니다.',
  items: [
    {
      step: '01',
      icon: 'camera' as const,
      title: '공간 전체 사진',
      description: '베란다와 세탁실의 전체 모습',
    },
    {
      step: '02',
      icon: 'zoom' as const,
      title: '벽면 상세 사진',
      description: '오염, 균열, 벗겨짐 등 신경 쓰이는 부분',
    },
    {
      step: '03',
      icon: 'calendar' as const,
      title: '시공 희망 일정',
      description: '입주 예정일 또는 원하시는 시공 일정',
    },
  ],
};

const SHARED_ESTIMATE_ITEMS_GENERAL = [
  {
    id: 'tpl-est-space',
    icon: 'space' as const,
    title: '시공할 공간',
    description: '앞·뒤 베란다, 세탁실, 보일러실 등 시공이 필요한 공간을 확인합니다.',
  },
  {
    id: 'tpl-est-area',
    icon: 'area' as const,
    title: '시공 면적',
    description: '벽면과 천장의 넓이, 공간의 크기에 따라 필요한 작업 범위를 확인합니다.',
  },
  {
    id: 'tpl-est-wall-state',
    icon: 'wall_state' as const,
    title: '기존 벽면 상태',
    description: '오염과 변색, 균열이나 벗겨짐 등 기존 벽면의 상태를 살펴봅니다.',
  },
  {
    id: 'tpl-est-prep',
    icon: 'prep_tool' as const,
    title: '밑작업 및 보수',
    description: '기존 페인트 정리와 균열 보수 등 필요한 밑작업을 확인합니다.',
  },
  {
    id: 'tpl-est-appliance',
    icon: 'appliance' as const,
    title: '가전제품과 설비',
    description: '세탁기, 건조기, 보일러 등 공간에 설치된 가전제품과 설비를 확인합니다.',
  },
  {
    id: 'tpl-est-residence',
    icon: 'residence' as const,
    title: '입주 및 거주 환경',
    description: '입주 전 공실인지, 거주 중인 공간인지에 따라 작업 준비 사항을 확인합니다.',
  },
];

// Strictly GLOBAL images for Template C (zero SERVICES_ONLY)
const SHARED_DAMAGE_PORTFOLIO_REGIONAL: Omit<GallerySectionData, 'id'> = {
  type: 'gallery',
  variant: 'asymmetric',
  heading: '우리 집 탄성코트, 이런 상태인가요?',
  subtitle:
    '처음에는 작은 균열이나 들뜸으로 시작되더라도 시간이 지나면서 벽면의 손상 범위가 넓어질 수 있습니다. 현재 우리 집의 탄성코트 상태를 확인해 보세요.',
  items: [
    {
      id: 'tpl-recoat-dmg-01',
      phase: 'BEFORE',
      title: '오염과 습기 흔적이 남은 벽면',
      imageId: 'content-final-cta',
      alt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
      caption:
        '창틀과 벽면 주변에 습기 자국이나 오염이 반복된다면, 벽면이 손상된 원인을 확인하고 그에 맞는 작업을 진행합니다.',
    },
    {
      id: 'tpl-recoat-dmg-02',
      phase: 'DURING',
      title: '기존 도막 정리 후 균열·패임 바탕면 보수',
      imageId: 'service-recoating-card',
      alt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
      caption:
        '들뜬 도막을 정리한 뒤 드러난 바탕면의 실금과 단차는 퍼티 보수와 평탄화를 거쳐야 재도포 후 마감이 안정적입니다.',
    },
    {
      id: 'tpl-recoat-dmg-03',
      phase: 'BEFORE',
      title: '배관·보일러 주변 기존 벽면 노후',
      imageId: 'ba-01-before',
      alt: '시공 전 보일러 및 배관 주변 노후 벽면 상태 일반 참고 사진',
      caption:
        '배관과 보일러 뒤편처럼 환기가 부족한 구간은 기존 도막의 들뜸·얼룩 범위를 확인해 필요한 밑작업과 보양 범위를 산정합니다.',
    },
  ],
  disclaimer: '올케어 시공 참고 사진입니다.',
};

const SHARED_PROCESS_RECOATING_REGIONAL: Omit<ProcessSectionData, 'id'> = {
  type: 'process',
  variant: 'photo_timeline',
  heading: '탄성코트 재시공, 밑작업부터 다릅니다.',
  subtitle:
    '기존 벽면 상태 확인부터 손상된 탄성코트 정리, 벽면 보수와 새로운 마감까지. 필요한 작업을 세심하게 진행합니다.',
  steps: [
    {
      step: '01',
      title: '기존 벽면 상태 확인',
      description:
        '기존 탄성코트의 들뜸과 벗겨짐, 균열 및 습기 흔적을 살펴보고 필요한 작업 범위를 확인합니다.',
      imageId: 'content-final-cta',
      imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
    },
    {
      step: '02',
      title: '손상된 탄성코트 정리',
      description:
        '들뜨고 벗겨진 기존 탄성코트를 정리하고, 필요한 범위의 제거 작업을 진행합니다.',
      imageId: 'svc-img-07',
      imageAlt: '박리되어 떨어지는 기존 도막을 헤라로 정리하는 현장 작업 모습 일반 참고 사진',
    },
    {
      step: '03',
      title: '바탕면 정리 및 보수',
      description:
        '균열과 패인 부분을 보수하고 벽면의 건조 상태를 확인해 새로운 탄성코트 시공을 준비합니다.',
      imageId: 'service-recoating-card',
      imageAlt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
    },
    {
      step: '04',
      title: '탄성코트 재시공 및 마무리',
      description:
        '정리된 벽면에 탄성코트를 시공하고 마감 상태를 확인한 뒤 건조와 환기 방법을 안내해 드립니다.',
      imageId: 'hero-02',
      imageAlt: '탄성코트 시공이 완료된 세탁실 및 베란다 벽면 일반 참고 사진',
      imageNote: '탄성코트 마감 결과 참고 사진',
    },
  ],
  note: '위 사진은 서로 다른 현장 및 시점에 촬영된 독립 작업 참고 이미지이며, 단일 현장의 시공 전·중·후 연속 사례가 아닙니다.',
};

const SHARED_ESTIMATE_RECOATING: Omit<EstimateGuideSectionData, 'id'> = {
  type: 'estimate_guide',
  heading: '탄성코트 재시공, 견적은 어떻게 달라질까요?',
  paragraphs: [
    '기존 탄성코트의 손상 범위와 필요한 제거 및 보수 작업에 따라 재시공 견적은 달라집니다.',
    '올케어는 다음과 같은 부분을 확인하고 필요한 작업 범위를 안내해 드립니다.',
  ],
  items: [
    {
      id: 'tpl-rec-est-range',
      icon: 'area',
      title: '손상된 벽면의 범위',
      description: '들뜨거나 벗겨진 탄성코트가 어느 정도 범위에 걸쳐 있는지 확인합니다.',
    },
    {
      id: 'tpl-rec-est-state',
      icon: 'wall_state',
      title: '기존 탄성코트의 상태',
      description: '기존 마감의 접착 상태와 손상 정도를 살펴봅니다.',
    },
    {
      id: 'tpl-rec-est-remove',
      icon: 'prep_tool',
      title: '기존 마감 제거 범위',
      description: '손상된 부분을 중심으로 필요한 제거 작업의 범위를 확인합니다.',
    },
    {
      id: 'tpl-rec-est-repair',
      icon: 'wall_repair',
      title: '바탕면 보수 범위',
      description: '균열과 패인 부분 등 재시공 전에 필요한 벽면 보수를 확인합니다.',
    },
    {
      id: 'tpl-rec-est-space',
      icon: 'space',
      title: '시공할 공간과 면적',
      description: '베란다, 세탁실, 보일러실 등 재시공이 필요한 공간과 면적을 확인합니다.',
    },
    {
      id: 'tpl-rec-est-env',
      icon: 'appliance',
      title: '가전제품과 거주 환경',
      description: '가전제품과 생활용품의 배치, 거주 여부에 따라 필요한 작업 준비 사항을 확인합니다.',
    },
  ],
  preparation: SHARED_CONSULTATION_PREP,
};

function resolveSameRegionServiceHref(params: {
  regionId: string | null | undefined;
  serviceId: 'balcony' | 'recoating';
  allPages: readonly PageDocument[];
  includeUnpublished: boolean;
}): string {
  const { regionId, serviceId, allPages, includeUnpublished } = params;
  if (regionId) {
    const sameRegionTarget = allPages.find(
      (p) =>
        p.pageType === 'SERVICE_AREA' &&
        p.regionId === regionId &&
        p.serviceIds?.[0] === serviceId &&
        isPageAccessible(p, includeUnpublished)
    );
    if (sameRegionTarget) return sameRegionTarget.path;
  }
  const commonService = allPages.find(
    (p) =>
      p.pageType === 'SERVICE' &&
      p.serviceIds?.[0] === serviceId &&
      isPageAccessible(p, includeUnpublished)
  );
  if (commonService) return commonService.path;
  return `/services/${serviceId}`;
}

/**
 * Resolves the final rendered sections for a page.
 * - Non-template pages pass through untouched via resolveSharedSection().
 * - Opt-in regionalTemplate pages (A / B / C) strictly lock Hero (0) + regional_intro (1),
 *   preserve existing regional FAQ, contextual region_links (placed after FAQ & before CTA),
 *   and existing CTA verbatim, while injecting reusable work-type visual modules.
 */
const METRO_DISPLAY_MAP: Readonly<Record<'seoul' | 'gyeonggi' | 'incheon', string>> = {
  seoul: '서울특별시',
  gyeonggi: '경기도',
  incheon: '인천광역시',
};

function buildMetroCoverageMapSection(params: {
  prefix: string;
  activeRegionId: 'seoul' | 'gyeonggi' | 'incheon';
  workType: 'elastic' | 'balcony' | 'recoating';
  allPages: readonly PageDocument[];
  includeUnpublished: boolean;
}): ServiceCoverageMapSectionData {
  const { prefix, activeRegionId, workType, allPages, includeUnpublished } = params;

  const resolveMetroHref = (sidoId: 'seoul' | 'gyeonggi' | 'incheon'): string | undefined => {
    if (sidoId === activeRegionId) return undefined;
    const match = allPages.find((p) => {
      if (!isPageAccessible(p, includeUnpublished) || p.regionId !== sidoId) return false;
      if (workType === 'elastic') return p.pageType === 'AREA';
      return p.pageType === 'SERVICE_AREA' && p.serviceIds?.[0] === workType;
    });
    return match?.path;
  };

  return {
    id: `${prefix}-coverage-map`,
    type: 'service_coverage_map',
    eyebrow: 'SERVICE AREAS',
    heading: '서울부터 경기·인천까지,\n가까운 곳에서 만나는 올케어.',
    paragraphs: [
      '서울 전 지역과 경기도 주요 신도시, 인천까지.',
      '아파트 입주 전 베란다 시공부터 기존 탄성코트 재시공까지, 수도권 곳곳에서 올케어의 시공을 만나보실 수 있습니다.',
    ],
    imageId: 'capital-service-coverage-map',
    imageAlt: '서울특별시, 경기도, 인천광역시를 색상별로 구분한 올케어 수도권 시공 상담 권역 지도',
    caption: '서울특별시 · 경기도 · 인천광역시 수도권 시공 상담 권역 안내 (경계 데이터: geoBoundaries / Natural Earth, Public Domain)',
    activeRegionId,
    regions: [
      {
        regionId: 'seoul',
        label: '서울특별시',
        swatchColor: '#3F4A38',
        summary: '전 지역 시공 가능',
        href: resolveMetroHref('seoul'),
      },
      {
        regionId: 'gyeonggi',
        label: '경기도',
        swatchColor: '#B7C4A8',
        summary: '주요 신도시 및 전역 시공',
        href: resolveMetroHref('gyeonggi'),
      },
      {
        regionId: 'incheon',
        label: '인천광역시',
        swatchColor: '#8EA6B5',
        summary: '주요 주거 단지 시공',
        href: resolveMetroHref('incheon'),
      },
    ],
  };
}

function buildCompactMetroDirectorySection(params: {
  prefix: string;
  regionId: 'seoul' | 'gyeonggi' | 'incheon';
  workLabel: string;
}): RegionLinksSectionData {
  const { prefix, regionId, workLabel } = params;
  const metroName = METRO_DISPLAY_MAP[regionId];
  return {
    id: `${prefix}-compact-directory`,
    type: 'region_links',
    variant: 'compact_directory',
    heading: `${metroName} 지역별 ${workLabel} 안내`,
    subtitle: '거주하시는 지역의 상세 시공 안내를 확인해 보세요.',
  };
}

export function resolveRegionalTemplateSections(
  page: PageDocument,
  allPages: readonly PageDocument[],
  includeUnpublished: boolean
): readonly ContentSection[] {
  if (!page.regionalTemplate) {
    return page.sections.map((s) => resolveSharedSection(s));
  }

  const prefix = page.regionId || page.pageId;
  const heroSec = page.sections.find((s) => s.type === 'hero');
  const introSec = page.sections.find((s) => s.type === 'regional_intro');
  const faqSec = page.sections.find((s) => s.type === 'faq');
  const regionLinksSec = page.sections.find((s) => s.type === 'region_links');
  const ctaSec = page.sections.find((s) => s.type === 'cta');
  const existingBeforeAfter = page.sections.find((s) => s.type === 'before_after');

  const topTwo: ContentSection[] = [];
  if (heroSec) topTwo.push(heroSec);
  if (introSec) topTwo.push(introSec);

  const tailSections: ContentSection[] = [];
  if (faqSec) tailSections.push(faqSec);
  if (regionLinksSec) tailSections.push(regionLinksSec);
  if (ctaSec) tailSections.push(ctaSec);

  const balconyHref = resolveSameRegionServiceHref({
    regionId: page.regionId,
    serviceId: 'balcony',
    allPages,
    includeUnpublished,
  });
  const recoatingHref = resolveSameRegionServiceHref({
    regionId: page.regionId,
    serviceId: 'recoating',
    allPages,
    includeUnpublished,
  });

  const existingBaDisclaimer =
    existingBeforeAfter && existingBeforeAfter.type === 'before_after'
      ? [
          existingBeforeAfter.disclaimer,
          existingBeforeAfter.subtitle &&
          existingBeforeAfter.subtitle.includes('특정 현장 사진') &&
          !(existingBeforeAfter.disclaimer || '').includes('특정 현장 사진')
            ? existingBeforeAfter.subtitle.split('.').map((s) => s.trim()).find((s) => s.includes('특정 현장 사진'))
            : null,
        ]
          .filter(Boolean)
          .join(' ')
      : '';

  if (
    page.regionalTemplate === 'METRO_HUB_A' ||
    page.regionalTemplate === 'METRO_HUB_B' ||
    page.regionalTemplate === 'METRO_HUB_C'
  ) {
    const activeSido = (
      page.regionId === 'seoul' || page.regionId === 'gyeonggi' || page.regionId === 'incheon'
        ? page.regionId
        : 'seoul'
    ) as 'seoul' | 'gyeonggi' | 'incheon';
    const workType =
      page.regionalTemplate === 'METRO_HUB_A'
        ? 'elastic'
        : page.regionalTemplate === 'METRO_HUB_B'
          ? 'balcony'
          : 'recoating';
    const workLabel =
      workType === 'elastic'
        ? '탄성코트'
        : workType === 'balcony'
          ? '베란다 탄성코트'
          : '탄성코트 재시공';

    const coverageMap = buildMetroCoverageMapSection({
      prefix,
      activeRegionId: activeSido,
      workType,
      allPages,
      includeUnpublished,
    });
    const compactDirectory = buildCompactMetroDirectorySection({
      prefix,
      regionId: activeSido,
      workLabel,
    });
    const metroTail: ContentSection[] = [];
    if (ctaSec) metroTail.push(ctaSec);

    if (page.regionalTemplate === 'METRO_HUB_A') {
      const beforeAfter: BeforeAfterSectionData = {
        id: `${prefix}-metro-before-after`,
        type: 'before_after',
        variant: 'showcase',
        heading: '탄성코트로 달라진 우리 집',
        subtitle:
          '오래되고 지저분했던 벽면이 어떻게 달라지는지, 올케어의 실제 시공 전후 사진으로 확인해 보세요.',
        items: SHARED_BEFORE_AFTER_ITEMS,
        disclaimer:
          existingBaDisclaimer ||
          '위 사진은 지역이 특정되지 않은 일반 주거공간 시공 참고 사진이며, 특정 지역의 시공실적이 아닙니다.',
      };
      const wallSelector: ComparisonSectionData = {
        id: `${prefix}-metro-wall-selector`,
        type: 'comparison',
        variant: 'wall_condition_selector',
        heading: '우리 집 벽면은 어떤 상태인가요?',
        subtitle:
          '처음 탄성코트를 시공하는 공간과 기존 탄성코트가 손상된 공간은 시공 방법이 다릅니다. 현재 우리 집의 벽면 상태를 확인해 보세요.',
        items: [
          {
            num: 'SERVICE 01',
            title: '새롭게 탄성코트를 시공하고 싶다면',
            imageId: 'ba-02-before',
            imageAlt: '탄성코트 시공 전 오염과 변색이 있는 공실 베란다 기존 벽면 일반 참고 사진',
            icon: 'new_wall',
            checklist: [
              '신축 아파트 입주를 앞두고 있는 경우',
              '기존 벽면이 일반 페인트로 마감된 경우',
              '오래된 페인트 벽면의 오염과 변색',
              '베란다와 세탁실을 깔끔하게 정돈하고 싶은 경우',
            ],
            ctaLabel: '베란다 탄성코트 보기 →',
            ctaHref: balconyHref,
          },
          {
            num: 'SERVICE 02',
            title: '기존 탄성코트가 손상됐다면',
            imageId: 'content-final-cta',
            imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
            icon: 'damaged_wall',
            checklist: [
              '기존 탄성코트가 들뜨거나 부풀어 오른 경우',
              '벽면 마감이 껍질처럼 벗겨지는 경우',
              '기존 탄성코트에 균열과 손상이 생긴 경우',
              '오래된 탄성코트를 다시 정리하고 싶은 경우',
            ],
            ctaLabel: '탄성코트 재시공 보기 →',
            ctaHref: recoatingHref,
          },
        ],
        bottomGuide: {
          title: '어떤 시공이 필요한지 잘 모르시겠다면?',
          description:
            '현재 벽면의 상태를 사진으로 보내주세요. 올케어가 우리 집에 필요한 시공 방법을 안내해 드립니다.',
        },
      };

      return [
        ...topTwo,
        coverageMap,
        beforeAfter,
        wallSelector,
        compactDirectory,
        ...metroTail,
      ];
    }

    if (page.regionalTemplate === 'METRO_HUB_B') {
      const commonBalconyPage = allPages.find(
        (p) =>
          p.pageType === 'SERVICE' &&
          p.serviceIds?.[0] === 'balcony' &&
          isPageAccessible(p, includeUnpublished)
      );
      const beforeAfter: BeforeAfterSectionData = {
        id: `${prefix}-balcony-metro-before-after`,
        type: 'before_after',
        variant: 'showcase',
        heading: '탄성코트로 달라진 우리 집',
        subtitle:
          '오래되고 지저분했던 벽면이 어떻게 달라지는지, 올케어의 실제 시공 전후 사진으로 확인해 보세요.',
        items: SHARED_BEFORE_AFTER_ITEMS,
        disclaimer:
          existingBaDisclaimer ||
          '위 사진은 지역이 특정되지 않은 일반 주거공간 참고 사진이며, 특정 지역의 시공실적이 아닙니다.',
      };
      const wallSelector: ComparisonSectionData = {
        id: `${prefix}-balcony-metro-wall-selector`,
        type: 'comparison',
        variant: 'wall_condition_selector',
        heading: '우리 집 벽면은 어떤 상태인가요?',
        subtitle:
          '처음 탄성코트를 시공하는 공간과 기존 탄성코트가 손상된 공간은 시공 방법이 다릅니다. 현재 우리 집의 벽면 상태를 확인해 보세요.',
        items: [
          {
            num: 'SERVICE 01',
            title: '새롭게 탄성코트를 시공하고 싶다면',
            imageId: 'ba-02-before',
            imageAlt: '탄성코트 시공 전 오염과 변색이 있는 공실 베란다 기존 벽면 일반 참고 사진',
            icon: 'new_wall',
            checklist: [
              '신축 아파트 입주를 앞두고 있는 경우',
              '기존 벽면이 일반 페인트로 마감된 경우',
              '오래된 페인트 벽면의 오염과 변색',
              '베란다와 세탁실을 깔끔하게 정돈하고 싶은 경우',
            ],
            ctaLabel: '베란다 탄성코트 자세히 보기 →',
            ctaHref: commonBalconyPage?.path || '/services/balcony',
          },
          {
            num: 'SERVICE 02',
            title: '기존 탄성코트가 손상됐다면',
            imageId: 'content-final-cta',
            imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
            icon: 'damaged_wall',
            checklist: [
              '기존 탄성코트가 들뜨거나 부풀어 오른 경우',
              '벽면 마감이 껍질처럼 벗겨지는 경우',
              '기존 탄성코트에 균열과 손상이 생긴 경우',
              '오래된 탄성코트를 다시 정리하고 싶은 경우',
            ],
            ctaLabel: '탄성코트 재시공 보기 →',
            ctaHref: recoatingHref,
          },
        ],
        bottomGuide: {
          title: '어떤 시공이 필요한지 잘 모르시겠다면?',
          description:
            '현재 벽면의 상태를 사진으로 보내주세요. 올케어가 우리 집에 필요한 시공 방법을 안내해 드립니다.',
        },
      };

      return [
        ...topTwo,
        coverageMap,
        beforeAfter,
        wallSelector,
        compactDirectory,
        ...metroTail,
      ];
    }

    // METRO_HUB_C
    const scopeGuide: ComparisonSectionData = {
      id: `${prefix}-recoating-metro-scope`,
      type: 'comparison',
      variant: 'wall_condition_selector',
      heading: '모든 벽면을 무조건 제거할 필요는 없습니다.',
      subtitle:
        '기존 탄성코트의 손상 정도와 벽면의 접착 상태에 따라 필요한 작업 범위는 달라집니다. 올케어는 벽면 상태를 확인하고 그에 맞는 재시공 방법을 선택합니다.',
      items: [
        {
          title: '일부 벽면만 손상된 경우',
          description:
            '손상된 범위가 제한적이라면 들뜨거나 벗겨진 부분을 중심으로 정리하고 주변 벽면의 상태를 함께 확인합니다.',
          imageId: 'service-recoating-card',
          imageAlt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
          icon: 'new_wall',
          checklist: [
            '일부 벽면의 들뜸과 벗겨짐',
            '국소적인 균열과 마감 손상',
            '손상 부위와 주변 접착 상태 확인',
            '필요한 부분을 정리하고 보수',
          ],
        },
        {
          title: '손상이 넓게 퍼진 경우',
          description:
            '기존 탄성코트의 들뜸과 벗겨짐이 넓게 나타난다면 전체 벽면의 상태를 살펴보고 필요한 제거 및 보수 범위를 결정합니다.',
          imageId: 'content-final-cta',
          imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
          icon: 'damaged_wall',
          checklist: [
            '여러 곳에서 발생한 들뜸과 벗겨짐',
            '기존 마감의 광범위한 손상',
            '전체 벽면의 접착 상태 확인',
            '손상 정도에 맞는 제거 및 보수',
          ],
        },
      ],
      bottomGuide: {
        title: '기존 벽면이 일반 페인트라면?',
        description:
          '기존 탄성코트가 아닌 일반 페인트 벽면에 새롭게 시공하고 싶으시다면 베란다 탄성코트 시공 안내를 확인해 보세요.',
        ctaLabel: '베란다 탄성코트 보기 →',
        ctaHref: balconyHref,
      },
    };

    return [
      ...topTwo,
      coverageMap,
      { id: `${prefix}-recoating-metro-damage`, ...SHARED_DAMAGE_PORTFOLIO_REGIONAL },
      { id: `${prefix}-recoating-metro-wall-diagram`, ...SHARED_WALL_DIAGRAM },
      scopeGuide,
      compactDirectory,
      ...metroTail,
    ];
  }

  if (page.regionalTemplate === 'REGIONAL_TEMPLATE_A') {
    const beforeAfter: BeforeAfterSectionData = {
      id: `${prefix}-tpl-before-after`,
      type: 'before_after',
      variant: 'showcase',
      heading: '탄성코트로 달라진 우리 집',
      subtitle:
        '오래되고 지저분했던 벽면이 어떻게 달라지는지, 올케어의 실제 시공 전후 사진으로 확인해 보세요.',
      items: SHARED_BEFORE_AFTER_ITEMS,
      disclaimer:
        existingBaDisclaimer ||
        '위 사진은 지역이 특정되지 않은 일반 주거공간 시공 참고 사진이며, 특정 지역의 시공실적이 아닙니다.',
    };
    const wallSelector: ComparisonSectionData = {
      id: `${prefix}-tpl-wall-selector`,
      type: 'comparison',
      variant: 'wall_condition_selector',
      heading: '우리 집 벽면은 어떤 상태인가요?',
      subtitle:
        '처음 탄성코트를 시공하는 공간과 기존 탄성코트가 손상된 공간은 시공 방법이 다릅니다. 현재 우리 집의 벽면 상태를 확인해 보세요.',
      items: [
        {
          num: 'SERVICE 01',
          title: '새롭게 탄성코트를 시공하고 싶다면',
          imageId: 'ba-02-before',
          imageAlt: '탄성코트 시공 전 오염과 변색이 있는 공실 베란다 기존 벽면 일반 참고 사진',
          icon: 'new_wall',
          checklist: [
            '신축 아파트 입주를 앞두고 있는 경우',
            '기존 벽면이 일반 페인트로 마감된 경우',
            '오래된 페인트 벽면의 오염과 변색',
            '베란다와 세탁실을 깔끔하게 정돈하고 싶은 경우',
          ],
          ctaLabel: '베란다 탄성코트 보기 →',
          ctaHref: balconyHref,
        },
        {
          num: 'SERVICE 02',
          title: '기존 탄성코트가 손상됐다면',
          imageId: 'content-final-cta',
          imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
          icon: 'damaged_wall',
          checklist: [
            '기존 탄성코트가 들뜨거나 부풀어 오른 경우',
            '벽면 마감이 껍질처럼 벗겨지는 경우',
            '기존 탄성코트에 균열과 손상이 생긴 경우',
            '오래된 탄성코트를 다시 정리하고 싶은 경우',
          ],
          ctaLabel: '탄성코트 재시공 보기 →',
          ctaHref: recoatingHref,
        },
      ],
      bottomGuide: {
        title: '어떤 시공이 필요한지 잘 모르시겠다면?',
        description:
          '현재 벽면의 상태를 사진으로 보내주세요. 올케어가 우리 집에 필요한 시공 방법을 안내해 드립니다.',
      },
    };
    const estimateGuide: EstimateGuideSectionData = {
      id: `${prefix}-tpl-estimate`,
      type: 'estimate_guide',
      heading: '탄성코트, 견적이 궁금하신가요?',
      paragraphs: [
        '같은 아파트라도 시공할 공간과 기존 벽면의 상태에 따라 필요한 작업이 달라집니다.',
        '정확한 시공 견적을 위해 올케어는 다음과 같은 부분을 확인합니다.',
      ],
      items: SHARED_ESTIMATE_ITEMS_GENERAL,
      preparation: SHARED_CONSULTATION_PREP,
    };

    return [
      ...topTwo,
      beforeAfter,
      { id: `${prefix}-tpl-spaces`, ...SHARED_SPACE_PORTFOLIO },
      wallSelector,
      { id: `${prefix}-tpl-wall-diagram`, ...SHARED_WALL_DIAGRAM },
      { id: `${prefix}-tpl-process`, ...SHARED_PROCESS_ELASTIC_BALCONY },
      estimateGuide,
      ...tailSections,
    ];
  }

  if (page.regionalTemplate === 'REGIONAL_TEMPLATE_B') {
    const processId = `${prefix}-balcony-tpl-process`;
    const beforeAfter: BeforeAfterSectionData = {
      id: `${prefix}-balcony-tpl-before-after`,
      type: 'before_after',
      variant: 'showcase',
      heading: '탄성코트로 달라진 우리 집',
      subtitle:
        '오래되고 지저분했던 벽면이 어떻게 달라지는지, 올케어의 실제 시공 전후 사진으로 확인해 보세요.',
      items: SHARED_BEFORE_AFTER_ITEMS,
      disclaimer:
        existingBaDisclaimer ||
        '위 사진은 지역이 특정되지 않은 일반 주거공간 참고 사진이며, 특정 지역의 시공실적이 아닙니다.',
    };
    const wallSelector: ComparisonSectionData = {
      id: `${prefix}-balcony-tpl-wall-selector`,
      type: 'comparison',
      variant: 'wall_condition_selector',
      heading: '우리 집 벽면은 어떤 상태인가요?',
      subtitle:
        '처음 탄성코트를 시공하는 공간과 기존 탄성코트가 손상된 공간은 시공 방법이 다릅니다. 현재 우리 집의 벽면 상태를 확인해 보세요.',
      items: [
        {
          num: 'SERVICE 01',
          title: '새롭게 탄성코트를 시공하고 싶다면',
          imageId: 'ba-02-before',
          imageAlt: '탄성코트 시공 전 오염과 변색이 있는 공실 베란다 기존 벽면 일반 참고 사진',
          icon: 'new_wall',
          checklist: [
            '신축 아파트 입주를 앞두고 있는 경우',
            '기존 벽면이 일반 페인트로 마감된 경우',
            '오래된 페인트 벽면의 오염과 변색',
            '베란다와 세탁실을 깔끔하게 정돈하고 싶은 경우',
          ],
          ctaLabel: '베란다 시공 과정 보기 →',
          ctaHref: `#${processId}`,
        },
        {
          num: 'SERVICE 02',
          title: '기존 탄성코트가 손상됐다면',
          imageId: 'content-final-cta',
          imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
          icon: 'damaged_wall',
          checklist: [
            '기존 탄성코트가 들뜨거나 부풀어 오른 경우',
            '벽면 마감이 껍질처럼 벗겨지는 경우',
            '기존 탄성코트에 균열과 손상이 생긴 경우',
            '오래된 탄성코트를 다시 정리하고 싶은 경우',
          ],
          ctaLabel: '탄성코트 재시공 보기 →',
          ctaHref: recoatingHref,
        },
      ],
      bottomGuide: {
        title: '어떤 시공이 필요한지 잘 모르시겠다면?',
        description:
          '현재 벽면의 상태를 사진으로 보내주세요. 올케어가 우리 집에 필요한 시공 방법을 안내해 드립니다.',
      },
    };
    const estimateGuide: EstimateGuideSectionData = {
      id: `${prefix}-balcony-tpl-estimate`,
      type: 'estimate_guide',
      heading: '베란다 탄성코트, 견적이 궁금하신가요?',
      paragraphs: [
        '같은 아파트라도 시공할 공간과 기존 벽면의 상태에 따라 필요한 작업이 달라집니다.',
        '정확한 시공 견적을 위해 올케어는 다음과 같은 부분을 확인합니다.',
      ],
      items: SHARED_ESTIMATE_ITEMS_GENERAL,
      preparation: SHARED_CONSULTATION_PREP,
    };

    return [
      ...topTwo,
      beforeAfter,
      { id: `${prefix}-balcony-tpl-spaces`, ...SHARED_SPACE_PORTFOLIO },
      wallSelector,
      { id: processId, ...SHARED_PROCESS_ELASTIC_BALCONY },
      estimateGuide,
      ...tailSections,
    ];
  }

  // REGIONAL_TEMPLATE_C
  const scopeGuide: ComparisonSectionData = {
    id: `${prefix}-recoating-tpl-scope`,
    type: 'comparison',
    variant: 'wall_condition_selector',
    heading: '모든 벽면을 무조건 제거할 필요는 없습니다.',
    subtitle:
      '기존 탄성코트의 손상 정도와 벽면의 접착 상태에 따라 필요한 작업 범위는 달라집니다. 올케어는 벽면 상태를 확인하고 그에 맞는 재시공 방법을 선택합니다.',
    items: [
      {
        title: '일부 벽면만 손상된 경우',
        description:
          '손상된 범위가 제한적이라면 들뜨거나 벗겨진 부분을 중심으로 정리하고 주변 벽면의 상태를 함께 확인합니다.',
        imageId: 'service-recoating-card',
        imageAlt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
        icon: 'new_wall',
        checklist: [
          '일부 벽면의 들뜸과 벗겨짐',
          '국소적인 균열과 마감 손상',
          '손상 부위와 주변 접착 상태 확인',
          '필요한 부분을 정리하고 보수',
        ],
      },
      {
        title: '손상이 넓게 퍼진 경우',
        description:
          '기존 탄성코트의 들뜸과 벗겨짐이 넓게 나타난다면 전체 벽면의 상태를 살펴보고 필요한 제거 및 보수 범위를 결정합니다.',
        imageId: 'content-final-cta',
        imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
        icon: 'damaged_wall',
        checklist: [
          '여러 곳에서 발생한 들뜸과 벗겨짐',
          '기존 마감의 광범위한 손상',
          '전체 벽면의 접착 상태 확인',
          '손상 정도에 맞는 제거 및 보수',
        ],
      },
    ],
    bottomGuide: {
      title: '기존 벽면이 일반 페인트라면?',
      description:
        '기존 탄성코트가 아닌 일반 페인트 벽면에 새롭게 시공하고 싶으시다면 베란다 탄성코트 시공 안내를 확인해 보세요.',
      ctaLabel: '베란다 탄성코트 보기 →',
      ctaHref: balconyHref,
    },
  };

  return [
    ...topTwo,
    { id: `${prefix}-recoating-tpl-damage`, ...SHARED_DAMAGE_PORTFOLIO_REGIONAL },
    { id: `${prefix}-recoating-tpl-wall-diagram`, ...SHARED_WALL_DIAGRAM },
    scopeGuide,
    { id: `${prefix}-recoating-tpl-process`, ...SHARED_PROCESS_RECOATING_REGIONAL },
    { id: `${prefix}-recoating-tpl-estimate`, ...SHARED_ESTIMATE_RECOATING },
    ...tailSections,
  ];
}

/**
 * Read-only classifier for dry-run rollout readiness across all 244 regional detail pages.
 */
export function classifyRegionalTemplateCandidates(pages: readonly PageDocument[]): {
  readonly templateACandidates: number;
  readonly templateBCandidates: number;
  readonly templateCCandidates: number;
  readonly totalDetailCandidates: number;
  readonly activeTemplatePages: readonly { pageId: string; path: string; template: RegionalTemplateId }[];
  readonly pendingDetailPages: number;
  readonly holdEditorialPages: number;
} {
  const SIDO_IDS = new Set(['seoul', 'incheon', 'gyeonggi']);
  const HOLD_REGIONS = new Set([
    'seoul-gangseogu-gwahaedong',
    'seoul-gangseogu-ogokdong',
    'seoul-gangseogu-osoedong',
  ]);

  let templateACandidates = 0;
  let templateBCandidates = 0;
  let templateCCandidates = 0;
  let holdEditorialPages = 0;
  const activeTemplatePages: { pageId: string; path: string; template: RegionalTemplateId }[] = [];

  for (const p of pages) {
    if (!p.regionId || SIDO_IDS.has(p.regionId)) continue;
    if (p.pageType !== 'AREA' && p.pageType !== 'SERVICE_AREA') continue;

    if (p.pageType === 'AREA') templateACandidates++;
    else if (p.serviceIds?.[0] === 'balcony') templateBCandidates++;
    else if (p.serviceIds?.[0] === 'recoating') templateCCandidates++;

    if (HOLD_REGIONS.has(p.regionId)) holdEditorialPages++;
    if (p.regionalTemplate) {
      activeTemplatePages.push({ pageId: p.pageId, path: p.path, template: p.regionalTemplate });
    }
  }

  const totalDetailCandidates = templateACandidates + templateBCandidates + templateCCandidates;
  return {
    templateACandidates,
    templateBCandidates,
    templateCCandidates,
    totalDetailCandidates,
    activeTemplatePages,
    pendingDetailPages: totalDetailCandidates - activeTemplatePages.length,
    holdEditorialPages,
  };
}
