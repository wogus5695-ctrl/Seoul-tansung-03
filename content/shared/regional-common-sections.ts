import {
  BeforeAfterSectionData,
  BentoGridSectionData,
  ComparisonSectionData,
  ContentSection,
  GallerySectionData,
  ProcessSectionData,
} from '../../lib/types/v2';

/**
 * Shared Common Regional Technical Content Catalog (STEP 08-04-07-E2 / E3-B)
 *
 * Separates reusable service-level technical guidance (A. 공통 서비스 콘텐츠)
 * across all 3 confirmed work keywords:
 * - TYPE A: 탄성코트 (종합 탐색)
 * - TYPE B: 베란다 탄성코트 (공간·마감 중심)
 * - TYPE C: 탄성코트 재시공 (기존 도막 손상·제거·보수 판단 중심)
 *
 * All images strictly use GLOBAL / GENERAL_REFERENCE assets (zero SERVICES_ONLY assets).
 */

export type SharedSectionTemplate =
  | Omit<BeforeAfterSectionData, 'id'>
  | Omit<BentoGridSectionData, 'id'>
  | Omit<ProcessSectionData, 'id'>
  | Omit<GallerySectionData, 'id'>
  | Omit<ComparisonSectionData, 'id'>;

export const GLOBAL_BEFORE_AFTER_ITEMS = [
  {
    id: 'ba-02',
    label: '01',
    spaceTitle: '한층 밝고 깔끔해진 베란다',
    summary: '노후 페인트와 생활 오염을 정리하고 밝은 백색 질감으로 정돈한 베란다 시공 전후',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-02-before',
    beforeAlt: '탄성코트 시공 전 노후된 아파트 베란다 벽면 상태',
    afterImageId: 'ba-02-after',
    afterAlt: '탄성코트 시공 후 밝고 균일하게 마감된 아파트 베란다 벽면',
  },
  {
    id: 'ba-01',
    label: '02',
    spaceTitle: '보일러와 배관 주변까지 깔끔하게',
    summary: '보일러와 가스 배관 주변의 심한 오염 벽면을 보양·정리 후 마감한 시공 전후',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-01-before',
    beforeAlt: '시공 전 보일러 및 배관 주변 벽면의 어두운 오염 상태',
    afterImageId: 'ba-01-after',
    afterAlt: '시공 후 깨끗하게 마감된 보일러 및 배관 주변 벽면',
  },
  {
    id: 'ba-03',
    label: '03',
    spaceTitle: '창호 상단·모서리 습기 오염 벽면 마감',
    summary:
      '창틀 상단 모서리의 오염과 노후 도막을 정리해 마감한 다용도 공간 시공 전후 (촬영 각도에 차이가 있는 시공 전후 사진입니다.)',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-03-before',
    beforeAlt: '시공 전 창호 상단 모서리 벽면의 오염 상태',
    afterImageId: 'ba-03-after',
    afterAlt: '시공 후 정돈된 창호 상단 및 배관 주변 벽면',
  },
  {
    id: 'ba-04',
    label: '04',
    spaceTitle: '배관 주변 벽면까지 깔끔하게',
    summary:
      '가스 계량기와 수직 배관 주변 오염 벽면을 정리한 뒤 균일하게 마감한 시공 전후 (촬영 각도에 차이가 있는 시공 전후 사진입니다.)',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-04-before',
    beforeAlt: '탄성코트 시공 전 가스 계량기와 수직 배관 주변 오염된 벽면 상태 일반 참고 사진',
    afterImageId: 'ba-04-after',
    afterAlt: '탄성코트 시공 후 가스 계량기와 배관 주변까지 균일하게 마감된 벽면 일반 참고 사진',
  },
  {
    id: 'ba-05',
    label: '05',
    spaceTitle: '손상된 베란다 천장 마감 개선',
    summary:
      '기존 도막이 들뜨고 벗겨진 베란다 천장을 정리하고 균일하게 마감한 시공 전후 (촬영 각도에 차이가 있는 시공 전후 사진입니다.)',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-05-before',
    beforeAlt: '탄성코트 시공 전 도막이 들뜨고 벗겨진 베란다 천장 정리 작업 모습 일반 참고 사진',
    afterImageId: 'ba-05-after',
    afterAlt: '탄성코트 시공 후 조명과 창틀 주변까지 균일하게 마감된 베란다 천장 일반 참고 사진',
  },
  {
    id: 'ba-06',
    label: '06',
    spaceTitle: '한층 깔끔해진 베란다 벽면',
    summary: '창틀 하단과 모서리 주변 오염 벽면을 정리하고 밝고 균일한 질감으로 정돈한 베란다 시공 전후',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-06-before',
    beforeAlt: '탄성코트 시공 전 창틀 하단과 모서리에 오염 흔적이 있는 베란다 벽면 일반 참고 사진',
    afterImageId: 'ba-06-after',
    afterAlt: '탄성코트 시공 후 창틀 하단과 모서리까지 밝고 깔끔하게 마감된 베란다 벽면 일반 참고 사진',
  },
  {
    id: 'ba-07',
    label: '07',
    spaceTitle: '오염된 벽면의 시공 전후',
    summary: '창호 인접 벽면의 어두운 오염을 정리하고 탄성코트로 정돈한 시공 전후',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-07-before',
    beforeAlt: '탄성코트 시공 전 창호 인접 면에 어두운 오염이 넓게 분포한 벽면 일반 참고 사진',
    afterImageId: 'ba-07-after',
    afterAlt: '탄성코트 시공 후 선반과 창호 옆 벽면이 균일한 질감으로 정돈된 모습 일반 참고 사진',
  },
  {
    id: 'ba-08',
    label: '08',
    spaceTitle: '다용도 공간의 깔끔한 벽면 마감',
    summary:
      '세탁 수전과 다용도실 벽면의 노후 흔적을 정리하고 밝게 마감한 시공 전후 (촬영 각도에 차이가 있는 시공 전후 사진입니다.)',
    comparisonMode: 'slider' as const,
    beforeImageId: 'ba-08-before',
    beforeAlt: '탄성코트 시공 전 세탁 수전과 벽면에 생활 오염 및 노후 흔적이 남은 다용도실 일반 참고 사진',
    afterImageId: 'ba-08-after',
    afterAlt: '탄성코트 시공 후 벽면과 수전 주변까지 깔끔하게 마감된 다용도실 일반 참고 사진',
  },
] as const;

export const SHARED_REGIONAL_SECTIONS: Readonly<Record<string, SharedSectionTemplate>> = {
  'global-before-after-showcase': {
    type: 'before_after',
    variant: 'showcase',
    heading: '탄성코트로 달라진 우리 집',
    subtitle:
      '오래되고 지저분했던 벽면이 어떻게 달라지는지, 올케어의 실제 시공 전후 사진으로 확인해 보세요.',
    items: GLOBAL_BEFORE_AFTER_ITEMS,
    disclaimer: '지역이 특정되지 않은 올케어 일반 주거공간 참고 사진입니다.',
  },

  'regional-spaces-asymmetric': {
    type: 'gallery',
    variant: 'asymmetric',
    heading: '베란다부터 세탁실까지, 공간에 맞는 탄성코트 안내',
    subtitle:
      '앞·뒤 베란다, 세탁실, 보일러실, 다용도실처럼 외부 공기와 실내 습기가 함께 닿는 공간의 벽면 마감을 중심으로 상담이 이루어집니다.',
    items: [
      {
        id: 'shared-space-balcony',
        phase: 'AFTER',
        title: '베란다',
        imageId: 'hero-01',
        alt: '탄성코트 시공이 완료된 일반 주거공간 베란다 벽면 참고 사진',
        caption:
          '외벽과 창호가 맞닿아 온도차와 습기 영향을 자주 받는 공간입니다. 기존 수성페인트 노후나 창틀 주변 오염 상태를 확인해 바탕면 정리 후 시공합니다. (일반 참고 사진)',
      },
      {
        id: 'shared-space-laundry',
        phase: 'AFTER',
        title: '세탁실·보일러실',
        imageId: 'ba-01-after',
        alt: '보일러와 배관 주변 벽면까지 정돈된 일반 주거공간 보일러실 탄성코트 참고 사진',
        caption:
          '보일러·세탁기와 배관 주변에 물기와 습기가 머물기 쉬운 공간입니다. 시설물과 가전 보양 범위를 먼저 확인해 작업합니다. (일반 참고 사진)',
      },
      {
        id: 'shared-space-utility',
        phase: 'AFTER',
        title: '다용도 공간',
        imageId: 'ba-03-after',
        alt: '탄성코트 시공 후 정돈된 일반 주거공간 다용도실 벽면 참고 사진',
        caption:
          '짐 뒤편이나 모서리처럼 통풍이 부족한 구간의 기존 도막 상태를 점검하고, 균일한 탄성코트 마감으로 정돈합니다. (일반 참고 사진)',
      },
    ],
  },

  'regional-before-after-reference': {
    type: 'before_after',
    variant: 'showcase',
    heading: '탄성코트로 달라진 우리 집',
    subtitle:
      '오래되고 지저분했던 벽면이 어떻게 달라지는지, 올케어의 실제 시공 전후 사진으로 확인해 보세요.',
    items: GLOBAL_BEFORE_AFTER_ITEMS,
    disclaimer:
      '위 사진은 지역이 특정되지 않은 일반 주거공간 시공 참고 사진이며, 특정 지역의 시공실적이 아닙니다.',
  },

  'regional-wall-judgment-bento': {
    type: 'bento_grid',
    heading: '벽면 상태에 따라 필요한 작업이 달라집니다.',
    subtitle:
      '겉면 오염만 덮는 방식이 아니라 기존 마감재 종류(일반 수성페인트 vs 기존 탄성코트)와 도막 접착 상태를 기준으로 일반 시공과 재시공을 구분합니다.',
    items: [
      {
        id: 'shared-wj-01',
        kind: 'photo',
        span: 'wide',
        label: '판단 01 · 기존 도막 박리 및 창호 하단 오염',
        title: '들뜬 도막 위 단순 덧칠은 재박리 원인이 됩니다',
        description:
          '창틀 주변 습기와 기존 도막 박리가 확인되는 벽면은 접착력이 약해진 구간을 먼저 정리해야 합니다. (일반 참고 사진)',
        imageId: 'content-final-cta',
        imageAlt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
      },
      {
        id: 'shared-wj-02',
        kind: 'stone',
        span: 'narrow',
        label: '판단 02 · 일반 수성페인트 노후',
        title: '가루 날림·얼룩이 남은 수성페인트 벽면',
        description:
          '오래된 수성페인트가 손에 묻어나거나 얼룩이 남은 경우 들뜬 구간을 정리하고 바탕면 보수 후 신규 베란다 탄성코트를 적용합니다. 일반 페인트와 기존 탄성층은 구분해 판단합니다.',
      },
      {
        id: 'shared-wj-03',
        kind: 'dark',
        span: 'narrow',
        label: '판단 03 · 기존 탄성코트 들뜸·박리',
        title: '부풀어 오르거나 껍질처럼 벗겨진 탄성층',
        description:
          '이전에 시공된 탄성 도막이 들뜨거나 박리된 상태에서는 손상 구간 제거 범위를 판단한 뒤 탄성코트 재시공 방식으로 접근합니다.',
      },
      {
        id: 'shared-wj-04',
        kind: 'photo',
        span: 'wide',
        label: '판단 04 · 벽면 균열 및 바탕면 보수',
        title: '실금과 패임 부위 퍼티 보수 후 도포',
        description:
          '창호 하단이나 벽면 이음부의 실금(크랙)과 기존 도막 탈락 자국은 퍼티 보수와 평탄화를 거친 뒤 도포합니다. (일반 참고 사진)',
        imageId: 'service-recoating-card',
        imageAlt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
      },
      {
        id: 'shared-wj-05',
        kind: 'olive',
        span: 'medium',
        label: '판단 05 · 창호 주변 습기 및 오염 흔적',
        title: '통풍 부족 모서리는 건조 상태부터 확인',
        description:
          '창틀 주변이나 짐 뒤편 벽면의 습기·오염 흔적은 표면 오염 정리와 벽면 건조 상태를 확인한 뒤 필요한 작업 범위를 안내합니다.',
      },
      {
        id: 'shared-wj-06',
        kind: 'stone',
        span: 'medium',
        label: '시공 한계 및 관리 안내',
        title: '단열·방수 공사와 구분되는 벽면 마감',
        description:
          '탄성코트는 단열 공사나 누수 방수 공사가 아니므로 외벽 결로나 구조적 누수의 근본 원인을 표면 도장만으로 해결할 수 없습니다. 시공 후에도 정기적인 환기와 물기 관리가 필요합니다.',
      },
    ],
  },

  'regional-process-standard': {
    type: 'process',
    eyebrow: '작업 안내',
    heading: '보양부터 마감까지, 필요한 작업을 준비합니다.',
    subtitle: '현장별 벽면 상태와 시설물 배치에 따라 실제 적용 공정과 작업 범위는 달라질 수 있습니다.',
    steps: [
      {
        step: '01',
        title: '현장 상태 및 작업 범위 확인',
        description:
          '기존 마감재 종류, 도막 들뜸·균열 범위, 세탁기·보일러 등 시설물 배치를 사전에 확인합니다.',
      },
      {
        step: '02',
        title: '창호·바닥 등 작업 공간 보양',
        description:
          '창틀, 유리, 바닥 타일, 세탁기 및 보일러·배관 주변에 분진이나 도료가 묻지 않도록 보양합니다.',
      },
      {
        step: '03',
        title: '필요한 도막 제거 및 바탕면 정리',
        description:
          '접착력이 약해진 도막을 정리하고 필요한 균열·패임 보수 및 표면 건조 상태를 점검합니다.',
      },
      {
        step: '04',
        title: '탄성코트 마감 및 상태 확인',
        description:
          '정비된 바탕면 위에 탄성코트를 균일하게 도포하고 보양 제거 후 마감 외관과 환기 주의사항을 안내합니다.',
      },
    ],
    note: '모든 현장에 동일한 공정이 일괄 적용되지 않으며, 기존 벽면 상태와 거주 여부에 따라 작업 순서와 보양·밑작업 범위가 조정됩니다.',
  },

  // TYPE B (베란다 탄성코트) 전용 공통 섹션
  'regional-balcony-wall-check': {
    type: 'comparison',
    variant: 'two_col_guide',
    heading: '베란다·세탁실 시공 전 벽면 상태 확인',
    subtitle:
      '입주 전 신축·공실 베란다와 거주 중 기존 수성페인트 벽면은 필요한 보양 범위와 밑작업 순서가 다릅니다.',
    items: [
      {
        num: 'CHECK 01',
        title: '입주 전 공실 · 신축 베란다',
        symptom:
          '가전과 짐이 없는 상태이지만, 창틀 주변 콘크리트 이음부·실금(크랙)과 바탕면 분진을 먼저 정리해야 균일한 질감이 나옵니다.',
        checkPoint: '창호·바닥 타일 보양 및 바탕면 정리 후 베란다·세탁실·대피공간 일괄 마감',
      },
      {
        num: 'CHECK 02',
        title: '기존 수성페인트 노후 · 생활 오염 벽면',
        symptom:
          '물기나 습기에 노출된 기존 수성페인트가 가루처럼 묻어나거나 창가·짐 뒤편에 얼룩이 번진 상태입니다.',
        checkPoint: '들뜬 페인트 구간 정리, 건조 상태 확인, 가전·배관 보양 범위 확인 후 신규 탄성코트 시공',
      },
    ],
    cautionNote:
      '이전에 탄성코트가 시공되어 도막이 들뜨거나 껍질처럼 벗겨진 상태라면 일반 베란다 시공이 아닌 탄성코트 재시공 판단이 필요합니다.',
  },

  // TYPE C (탄성코트 재시공) 전용 공통 섹션
  'regional-recoating-damage-gallery': {
    type: 'gallery',
    variant: 'asymmetric',
    heading: '재시공이 필요한 기존 도막 손상 상태',
    subtitle:
      '들뜸, 박리, 창호 하단 습기 오염 등 손상 유형과 접착력 저하 범위에 따라 부분 정리와 재시공 범위가 달라집니다. (일반 참고 사진)',
    items: [
      {
        id: 'shared-recoat-dmg-01',
        phase: 'BEFORE',
        title: '창호 하단 박리 및 습기·오염 흔적',
        imageId: 'content-final-cta',
        alt: '기존 도막 박리와 창호 하단 습기 및 오염 흔적이 나타난 벽면 일반 참고 사진',
        caption:
          '창틀 아래나 외벽 인접 구간에 습기가 반복되면 기존 도막이 부풀거나 떨어지며 오염 흔적이 남습니다. 접착력이 약해진 범위를 먼저 확인합니다. (일반 참고 사진)',
      },
      {
        id: 'shared-recoat-dmg-02',
        phase: 'DURING',
        title: '기존 도막 정리 후 균열·패임 바탕면 보수',
        imageId: 'service-recoating-card',
        alt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
        caption:
          '들뜬 도막을 정리한 뒤 드러난 바탕면의 실금과 단차는 퍼티 보수와 평탄화를 거쳐야 재도포 후 마감이 안정적입니다. (일반 참고 사진)',
      },
      {
        id: 'shared-recoat-dmg-03',
        phase: 'BEFORE',
        title: '배관·보일러 주변 기존 벽면 노후',
        imageId: 'ba-01-before',
        alt: '시공 전 보일러 및 배관 주변 노후 벽면 상태 일반 참고 사진',
        caption:
          '배관과 보일러 뒤편처럼 환기가 부족한 구간은 기존 도막의 들뜸·얼룩 범위를 확인해 필요한 밑작업과 보양 범위를 산정합니다. (일반 참고 사진)',
      },
    ],
  },

  'regional-recoating-overcoat-vs-recoat': {
    type: 'comparison',
    variant: 'two_col_guide',
    heading: '단순 덧칠과 탄성코트 재시공의 차이',
    subtitle:
      '기존 도막의 접착 상태가 살아있는 구간과 이미 들뜬 구간은 처리 방식이 다릅니다. 모든 재시공에 전체 완전 제거가 일괄적으로 필요한 것은 아니며, 현장 상태에 따라 제거·보수 범위를 판단합니다.',
    items: [
      {
        num: 'CASE 01',
        title: '부분 정리 후 재도포 검토',
        symptom:
          '전체 도막의 접착력은 유지되나 일부 모서리나 창호 주변에만 국소적인 오염·미세 들뜸이 발생한 상태입니다.',
        checkPoint: '손상 구간만 선별 제거·보수하고 기존 도막과 단차를 정리한 뒤 재시공 범위 결정',
      },
      {
        num: 'CASE 02',
        title: '광범위 박리·들뜸 제거 후 재시공',
        symptom:
          '기존 탄성층이 넓게 부풀어 오르거나 껍질처럼 벗겨져 단순 덧칠 시 새 도료까지 함께 탈락할 우려가 큰 상태입니다.',
        checkPoint: '들뜬 기존 도막 제거, 바탕면 균열·패임 보수, 건조 상태 확인 후 신규 탄성코트 도포',
      },
    ],
    cautionNote:
      '재시공 역시 단열 공사나 방수 공사가 아니므로 외벽 누수·구조적 결로의 근본 원인을 표면 도장만으로 해결할 수 없습니다.',
  },

  'regional-recoating-process-standard': {
    type: 'process',
    eyebrow: '재시공 작업 흐름',
    heading: '손상 진단부터 필요한 제거·보수, 재도포까지',
    subtitle: '기존 도막의 접착력과 손상 범위에 따라 실제 제거량과 보수 공정이 현장별로 조정됩니다.',
    steps: [
      {
        step: '01',
        title: '기존 도막 손상 범위 진단',
        description:
          '들뜸·박리·균열이 발생한 구간과 접착력이 남아있는 구간을 구분해 필요한 제거 범위를 판단합니다.',
      },
      {
        step: '02',
        title: '창호·바닥·가전 분진 보양',
        description:
          '도막 정리 과정에서 발생하는 분진과 잔해가 창틀·유리·바닥·가전에 닿지 않도록 작업 공간을 보양합니다.',
      },
      {
        step: '03',
        title: '필요한 들뜬 도막 정리 및 바탕면 보수',
        description:
          '접착력이 약해진 도막을 정리하고 노출된 바탕면의 균열·단차를 퍼티 보수 및 평탄화합니다.',
      },
      {
        step: '04',
        title: '탄성코트 재도포 및 마감 확인',
        description:
          '건조 및 바탕 상태를 확인한 뒤 탄성코트를 균일하게 재도포하고 보양 제거 후 환기 관리 안내를 마칩니다.',
      },
    ],
    note: '기존 도막의 전면 제거 여부는 현장 접착력 확인 결과에 따라 달라지며, 불필요한 과잉 작업이나 무리한 단순 덧칠을 모두 지양합니다.',
  },
};

/**
 * Merges a page section with its referenced shared template (if `sharedRefId` is set).
 * Explicit fields defined on the page section always take precedence over shared defaults.
 */
export function resolveSharedSection(section: ContentSection): ContentSection {
  if (
    section.type !== 'before_after' &&
    section.type !== 'bento_grid' &&
    section.type !== 'process' &&
    section.type !== 'gallery' &&
    section.type !== 'comparison'
  ) {
    return section;
  }
  if (!section.sharedRefId) return section;

  const template = SHARED_REGIONAL_SECTIONS[section.sharedRefId];
  if (!template || template.type !== section.type) return section;

  if (section.type === 'before_after' && template.type === 'before_after') {
    return {
      ...template,
      ...section,
      heading: section.heading || template.heading,
      subtitle: section.subtitle ?? template.subtitle,
      disclaimer: section.disclaimer ?? template.disclaimer,
      items: section.items && section.items.length > 0 ? section.items : template.items,
    };
  }

  if (section.type === 'bento_grid' && template.type === 'bento_grid') {
    return {
      ...template,
      ...section,
      heading: section.heading || template.heading,
      subtitle: section.subtitle ?? template.subtitle,
      cautionNote: section.cautionNote ?? template.cautionNote,
      items: section.items && section.items.length > 0 ? section.items : template.items,
    };
  }

  if (section.type === 'process' && template.type === 'process') {
    return {
      ...template,
      ...section,
      heading: section.heading || template.heading,
      subtitle: section.subtitle ?? template.subtitle,
      note: section.note ?? template.note,
      steps: section.steps && section.steps.length > 0 ? section.steps : template.steps,
    };
  }

  if (section.type === 'gallery' && template.type === 'gallery') {
    return {
      ...template,
      ...section,
      heading: section.heading || template.heading,
      subtitle: section.subtitle ?? template.subtitle,
      disclaimer: section.disclaimer ?? template.disclaimer,
      items: section.items && section.items.length > 0 ? section.items : template.items,
    };
  }

  if (section.type === 'comparison' && template.type === 'comparison') {
    return {
      ...template,
      ...section,
      heading: section.heading || template.heading,
      subtitle: section.subtitle ?? template.subtitle,
      cautionNote: section.cautionNote ?? template.cautionNote,
      items: section.items && section.items.length > 0 ? section.items : template.items,
    };
  }

  return section;
}
