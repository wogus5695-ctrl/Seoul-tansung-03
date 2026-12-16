import { CaseRecord } from '../../lib/types/v2';

/**
 * Case Registry (M04 — Single Source of Truth for Real Site Records)
 *
 * GOVERNANCE RULES:
 * - All 3 initial blog-derived records are strictly DRAFT / PRIVATE / NOINDEX / isOperatorApproved=false.
 * - confirmedRegionId remains strictly null (UNVERIFIED) until operator confirms actual site district.
 * - coverImageId / beforeImageIds / duringImageIds / afterImageIds remain empty until operator approves
 *   homepage image reuse (blog publication does NOT equal homepage reuse approval; hotlinking forbidden).
 * - In production mode, unapproved cases are strictly excluded from listings, service pages, and Sitemap.
 */
export const CASE_REGISTRY: readonly CaseRecord[] = [
  {
    caseId: 'case-0001',
    pageId: 'page-case-0001',
    title: '기존 탄성층이 들뜬 보일러 베란다 재시공 사례',
    summary:
      '거주 중인 보일러 베란다에서 노후된 기존 탄성코트의 들뜸·균열과 곰팡이 흔적을 확인하고, 보양 및 노후 도막 제거 후 재시공한 작업 기록 초안입니다.',
    sourcePostId: '224513497388',
    sourceUrl: 'https://blog.naver.com/allcareservice-/224513497388',
    sourcePublishedAt: '2026-12-12',
    actualWorkDate: null,
    regionCandidateLabel: '금천구 (독산동·시흥동 검색 타깃 표기 — 실제 시공 지역 운영자 확인 필요)',
    regionVerificationStatus: 'UNVERIFIED',
    confirmedRegionId: null,
    confirmedRegionLabel: null,
    serviceIds: ['recoating', 'balcony'],
    buildingType: '아파트',
    spaceType: '보일러 설치 베란다',
    occupancyStatus: '거주 중',
    preWorkCondition: '기존 탄성코트 노후화, 도막 들뜸 및 갈라짐, 곰팡이 흔적 확인',
    workAssessment: '단순 덧칠 시 안쪽 습기 잔존 및 재박리 우려로 노후 탄성층 제거 및 표면 처리 후 재시공 판단',
    workProcess: [
      '보일러 및 배관·주변 시설물 보양',
      '노후되고 들뜬 기존 탄성코트 도막 제거',
      '표면 처리 및 건조 상태 확인',
      '신규 탄성코트 재시공 및 마감 확인',
    ],
    verifiedOutcome: '노후 도막 및 오염 흔적 정리 후 정돈된 외관으로 마감 (원본 게시물 서술 기준)',
    scopeAndLimits:
      '외관 및 표면 도막 정리 작업이며, 외벽 결로·보일러실 온도차 등 환경적 요인 관리는 지속적인 환기가 필요합니다.',
    coverImageId: null,
    beforeImageIds: [],
    duringImageIds: [],
    afterImageIds: [],
    contentVerificationStatus: 'OBSERVED',
    imageApprovalStatus: 'PENDING_OPERATOR_APPROVAL',
    contentVerified: false,
    imagesApproved: false,
    publication: {
      editorialStatus: 'DRAFT',
      visibility: 'PRIVATE',
      indexPolicy: 'NOINDEX',
      isOperatorApproved: false,
      contentUpdatedAt: '2026-12-16',
    },
  },
  {
    caseId: 'case-0002',
    pageId: 'page-case-0002',
    title: '입주 전 노후 수성페인트 벽면을 정리한 베란다 탄성코트 사례',
    summary:
      '입주 전 공실 아파트 베란다에서 기존 수성페인트의 균열·도막 탈락과 생활 오염을 정리하고 탄성코트로 마감한 작업 기록 초안입니다.',
    sourcePostId: '224511464935',
    sourceUrl: 'https://blog.naver.com/allcareservice-/224511464935',
    sourcePublishedAt: '2026-12-10',
    actualWorkDate: null,
    regionCandidateLabel: '의정부시 (민락동·송산동 검색 타깃 표기 — 실제 시공 지역 운영자 확인 필요)',
    regionVerificationStatus: 'UNVERIFIED',
    confirmedRegionId: null,
    confirmedRegionLabel: null,
    serviceIds: ['balcony'],
    buildingType: '아파트',
    spaceType: '베란다',
    occupancyStatus: '입주 전 공실',
    preWorkCondition: '기존 수성페인트 노후화, 벽면 균열 및 도막 탈락 흔적, 이전 거주자 생활 오염(이염)',
    workAssessment: '기존 수성페인트 위 약해진 도막 정리 및 균열 보수 선행 후 탄성코트 신규 마감 판단',
    workProcess: [
      '창호 및 주변 시설물 보양',
      '약해진 기존 수성페인트 도막 정리',
      '벽면 균열 보수 및 바탕면 정리',
      '탄성코트 시공 및 마감 확인',
    ],
    verifiedOutcome: '균열과 생활 오염 흔적이 정리된 깔끔한 베란다 벽면 마감 (원본 게시물 서술 기준)',
    scopeAndLimits:
      '기존 수성페인트 벽면의 바탕면 정리 및 탄성코트 마감 사례로, 기존 탄성층 재시공이나 곰팡이 제거 사례와 구분됩니다.',
    coverImageId: null,
    beforeImageIds: [],
    duringImageIds: [],
    afterImageIds: [],
    contentVerificationStatus: 'OBSERVED',
    imageApprovalStatus: 'PENDING_OPERATOR_APPROVAL',
    contentVerified: false,
    imagesApproved: false,
    publication: {
      editorialStatus: 'DRAFT',
      visibility: 'PRIVATE',
      indexPolicy: 'NOINDEX',
      isOperatorApproved: false,
      contentUpdatedAt: '2026-12-16',
    },
  },
  {
    caseId: 'case-0003',
    pageId: 'page-case-0003',
    title: '셀프 페인트 흔적과 노후면을 정리한 공조기 베란다 탄성코트 사례',
    summary:
      '퇴실 후 공실 베란다에서 기존 수성페인트 노후화, 셀프 페인트 이염, 공조기 주변 습기·곰팡이 흔적을 정리하고 탄성코트로 마감한 작업 기록 초안입니다.',
    sourcePostId: '224512083867',
    sourceUrl: 'https://blog.naver.com/allcareservice-/224512083867',
    sourcePublishedAt: '2026-12-11',
    actualWorkDate: null,
    regionCandidateLabel: '양주시 (옥정동·덕계동 검색 타깃 표기 — 실제 시공 지역 운영자 확인 필요)',
    regionVerificationStatus: 'UNVERIFIED',
    confirmedRegionId: null,
    confirmedRegionLabel: null,
    serviceIds: ['balcony'],
    buildingType: '아파트',
    spaceType: '공조기 설치 베란다',
    occupancyStatus: '퇴실 후 공실',
    preWorkCondition: '기존 수성페인트 노후화, 이전 세입자 셀프 페인트 덧칠 얼룩·이염, 공조기 주변 곰팡이 흔적',
    workAssessment: '공조기 주변 보양 및 불안정한 기존 수성·셀프 페인트 정리, 표면 처리 및 건조 후 탄성코트 마감 판단',
    workProcess: [
      '공조기 및 창호·바닥 주변 보양',
      '기존 노후 수성페인트 및 셀프 페인트 흔적 정리',
      '표면 처리 및 건조 상태 확인',
      '탄성코트 시공 및 마감 확인',
    ],
    verifiedOutcome: '얼룩과 노후 도막 흔적이 정돈된 베란다 마감 (원본 게시물 서술 기준)',
    scopeAndLimits:
      '공조기 주변은 실내외 온도차로 결로가 생기기 쉬운 환경이므로 시공 후에도 환기 관리가 필요합니다.',
    coverImageId: null,
    beforeImageIds: [],
    duringImageIds: [],
    afterImageIds: [],
    contentVerificationStatus: 'OBSERVED',
    imageApprovalStatus: 'PENDING_OPERATOR_APPROVAL',
    contentVerified: false,
    imagesApproved: false,
    publication: {
      editorialStatus: 'DRAFT',
      visibility: 'PRIVATE',
      indexPolicy: 'NOINDEX',
      isOperatorApproved: false,
      contentUpdatedAt: '2026-12-16',
    },
  },
];
