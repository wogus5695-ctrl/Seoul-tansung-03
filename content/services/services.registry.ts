import { ServiceDefinition } from '../../lib/types/v2';

/**
 * Service Registry (Classification Only — Separate from Page Body Content)
 * Only core verified elastic coating services are registered.
 * Final service lineup, copy, and cover images will be confirmed in STEP 08-04-02+.
 */
export const SERVICE_REGISTRY: readonly ServiceDefinition[] = [
  {
    serviceId: 'elastic-coating',
    slug: 'elastic-coating',
    name: '탄성코트',
    shortDescription: '베란다·세탁실·다용도실 일반 시공부터 기존 도막 들뜸·박리 재시공까지 공간 상태에 맞춰 안내하는 탄성코트 종합 서비스입니다.',
    coverImageId: 'service-balcony-card',
    cardOrder: 0,
    active: true,
  },
  {
    serviceId: 'balcony',
    slug: 'balcony',
    name: '베란다 탄성코트',
    shortDescription: '베란다·세탁실 벽면 상태를 확인하고 필요한 작업 범위 중심으로 진행하는 탄성코트 시공 안내입니다.',
    coverImageId: 'service-balcony-card',
    cardOrder: 1,
    active: true,
  },
  {
    serviceId: 'recoating',
    slug: 'recoating',
    name: '탄성코트 재시공',
    shortDescription: '기존 도막 들뜸·박리·균열이 발생한 구축 베란다의 바탕면 정리 및 재시공 안내입니다.',
    coverImageId: 'service-recoating-card',
    cardOrder: 2,
    active: true,
  },
];
