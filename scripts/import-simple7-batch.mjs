import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { parseCsvFile, sha256File, SIMPLE7_HEADERS } from './generate-simple7-batch.mjs';

/**
 * Allcare Elastic Coating V2 — Reusable SIMPLE_7 Import Adapter (ALLCARE-EXPANSION-02)
 *
 * - Default mode: DRY-RUN (never writes files unless `--apply` is explicitly passed).
 * - Multi-region: Seoul, Gyeonggi, Incheon, and future regions.
 * - Supports 3-paragraph `regional_intro.paragraphs` + 3-item `preparationItems`.
 * - Preserves all existing 802 approved 2-paragraph pages and 13 private hold docs untouched.
 * - Hard FAIL validation (non-bypassable) + `REGION_STRIPPED_DUPLICATE` (`FAIL` by default;
 *   `WARNING` ONLY when `--allow-duplicate-warnings` is explicitly passed).
 * - Atomic rollback on mid-batch write failure + full idempotency on re-run.
 */

const FORBIDDEN_BRAND_PATTERNS = [
  /틈새케어/i,
  /teumsae/i,
  /줄눈\s*전문\s*틈새/i,
];

const CONTROL_CHAR_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const BROKEN_CHAR_REGEX = /\uFFFD/;
const HTML_TAG_REGEX = /<\s*\/?\s*[a-zA-Z][^>]*>/;
const EXTERNAL_REF_REGEX = /(?:https?:\/\/|www\.|\[[^\]]+\.xlsx?\])/i;

const SERVICE_NAME_TO_TYPE = {
  '탄성코트 시공': 'A',
  '베란다 탄성코트': 'B',
  '탄성코트 재시공': 'C',
};

const TODAY = '2026-12-22';

function rawCellString(cell) {
  const v = cell.value;
  if (v == null) return '';
  if (typeof v === 'object') {
    if ('formula' in v || 'sharedFormula' in v) {
      return { isFormula: true, text: String(v.result ?? '') };
    }
    if ('hyperlink' in v) {
      return { isExternalRef: true, text: String(v.text ?? v.hyperlink ?? '') };
    }
    if (Array.isArray(v.richText)) {
      return v.richText.map((t) => t.text).join('');
    }
    if ('result' in v) return String(v.result ?? '');
  }
  return String(v);
}

export function splitParagraphs(rawBody) {
  return String(rawBody || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n[ \t]*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function splitPreparationItems(rawPrep) {
  return String(rawPrep || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
}

/**
 * Strips region-specific tokens (longest-first) so that overlapping names like
 * `금호동1가` and `금호동` are stripped cleanly without leaving broken fragments.
 */
export function normalizeRegionStrippedText(text, regionTokens) {
  let out = String(text || '');
  const sortedTokens = [...new Set(regionTokens.map((t) => t.trim()).filter((t) => t.length >= 2))]
    .sort((a, b) => b.length - a.length);

  for (const tok of sortedTokens) {
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'g'), ' ');
  }
  return out
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim()
    .toLowerCase();
}

function collectRegionTokensForRow(manifestRow) {
  const tokens = [];
  const add = (s) => {
    if (s && s.trim()) tokens.push(s.trim());
  };
  add(manifestRow.sido);
  if (manifestRow.sido === '서울특별시') add('서울');
  if (manifestRow.sido === '경기도') add('경기');
  if (manifestRow.sido === '인천광역시') add('인천');

  for (const part of String(manifestRow.parent_region || '').split(/\s+/)) add(part);
  for (const part of String(manifestRow.region_name || '').split(/\s+/)) add(part);
  for (const al of String(manifestRow.alias_mapping || '').split('|')) add(al);

  // Also add stem without 시/구/군/동/읍/면 if >= 2 chars
  const extraStems = [];
  for (const t of tokens) {
    if (t.length >= 3 && /[시구군동읍면]$/.test(t)) {
      extraStems.push(t.slice(0, -1));
    }
  }
  return [...tokens, ...extraStems];
}

function getSidoShort(sido) {
  if (sido === '서울특별시') return '서울';
  if (sido === '경기도') return '경기';
  if (sido === '인천광역시') return '인천';
  return sido;
}

function getShortRegionLabel(manifestRow) {
  const parts = String(manifestRow.region_name || '').trim().split(/\s+/);
  const sidoShort = getSidoShort(manifestRow.sido);
  if (parts.length <= 2) {
    return `${sidoShort} ${parts[parts.length - 1] || manifestRow.region_name}`;
  }
  // e.g. 경기도 고양시 덕양구 대장동 -> 고양시 덕양구 대장동
  return parts.slice(1).join(' ');
}

function getDisplayLabel(manifestRow) {
  const sidoShort = getSidoShort(manifestRow.sido);
  const shortLabel = getShortRegionLabel(manifestRow);
  return shortLabel.startsWith(sidoShort) ? shortLabel : `${sidoShort} ${shortLabel}`;
}

function getLeafRegionName(manifestRow) {
  const parts = String(manifestRow.region_name || '').trim().split(/\s+/);
  return parts[parts.length - 1] || manifestRow.region_name;
}

export function buildSimple7PageDocument(manifestRow, parsedEditorial, today = TODAY) {
  const svcType = manifestRow.service_type;
  const regionKey = manifestRow.regionKey;
  const fullName = manifestRow.region_name;
  const displayLabel = getDisplayLabel(manifestRow);
  const shortLabel = getShortRegionLabel(manifestRow);
  const leafName = getLeafRegionName(manifestRow);
  const relatedKeywords = String(manifestRow.related_keywords || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const baseGovernance = {
    editorialStatus: 'DRAFT',
    visibility: 'PRIVATE',
    indexPolicy: 'NOINDEX',
    contentUpdatedAt: today,
    reviewStatus: 'PENDING',
    isOperatorApproved: false,
  };

  if (svcType === 'A') {
    return {
      pageId: manifestRow.page_id,
      pageType: 'AREA',
      path: manifestRow.planned_url,
      regionalTemplate: 'REGIONAL_TEMPLATE_A',
      primaryKeyword: manifestRow.primary_keyword,
      relatedKeywords,
      searchIntent: {
        intentKey: manifestRow.intentKey,
        summary: `${fullName} 지역의 탄성코트 종합 시공 안내, 서비스 선택 및 방문 상담 확인`,
        candidateQueries: relatedKeywords.slice(0, 5),
      },
      serviceIds: ['balcony', 'recoating'],
      regionId: regionKey,
      seo: {
        title: `${displayLabel} 탄성코트 시공 안내 | 올케어`,
        description: `${displayLabel} 베란다·세탁실 탄성코트 종합 시공 안내. 일반 시공과 재시공 판단 기준을 확인하고 사진 상담으로 방문 가능 여부를 문의해 보세요.`,
        ogImageId: 'service-balcony-card',
      },
      h1: `${displayLabel} 탄성코트 올케어`,
      sections: [
        {
          id: `${regionKey}-hero`,
          type: 'hero',
          variant: 'regional_centered',
          eyebrow: `${displayLabel} · ELASTIC COATING`,
          heading: `${displayLabel} 탄성코트 올케어`,
          subtitle: '베란다 · 세탁실 · 다용도실 · 기존 도막 재시공',
          showCta: true,
          primaryCtaLabel: '카카오톡 사진 상담',
          imageId: 'service-balcony-card',
        },
        {
          id: manifestRow.section_id,
          type: 'regional_intro',
          eyebrow: `${shortLabel} 탄성코트`,
          heading: parsedEditorial.sectionTitle,
          paragraphs: parsedEditorial.paragraphs,
          imageId: 'hero-01',
          imageAlt: '탄성코트 시공이 완료된 일반 주거공간 베란다 벽면 참고 사진',
          imageCaption: `※ 일반 주거공간 탄성코트 시공 완료 참고 사진 (${shortLabel} 특정 현장 아님)`,
        },
        {
          id: `${regionKey}-reference-photos`,
          type: 'before_after',
          sharedRefId: 'regional-before-after-reference',
          variant: 'showcase',
          heading: '탄성코트 시공 전후 참고 사진',
          subtitle: `올케어에서 진행한 일반 주거공간(지역 미특정) 시공 전후 참고 사진입니다. ${shortLabel} 특정 현장 사진은 아닙니다.`,
          items: [],
          disclaimer: `위 사진은 지역이 특정되지 않은 일반 주거공간 시공 참고 사진이며, ${shortLabel} 실제 시공실적이 아닙니다.`,
        },
        {
          id: `${regionKey}-related-regions`,
          type: 'region_links',
          mode: 'contextual',
          heading: `${leafName} 세부 시공 및 상위 지역 안내`,
          subtitle: `${shortLabel}의 베란다 탄성코트·재시공 페이지와 연결된 지역 안내 문서로 바로 이동하실 수 있습니다.`,
        },
        {
          id: `${regionKey}-faq`,
          type: 'faq',
          variant: 'split',
          heading: `${shortLabel} 탄성코트\n자주 묻는 질문`,
          subtitle: '방문 가능 여부, 거주 중 작업, 일반 시공과 재시공 구분 기준을 정리했습니다.',
          items: [
            {
              question: `${displayLabel} 방문 시공 가능 여부와 일정은 어떻게 확인하나요?`,
              answer: `${displayLabel} 주거 공간 상담이 가능하며, 실제 방문 가능 여부와 작업 일정은 공간 사진과 희망 일정을 확인한 뒤 안내해 드립니다.`,
            },
            {
              question: '베란다 탄성코트와 탄성코트 재시공 중 어떤 시공을 선택해야 하나요?',
              answer: '입주 전 공실이나 일반 수성페인트 벽면은 베란다 탄성코트, 기존에 시공된 탄성층이 들뜨거나 박리된 벽면은 탄성코트 재시공 판단이 필요합니다.',
            },
            {
              question: '거주 중이라 세탁기나 짐이 있어도 상담할 수 있나요?',
              answer: '소형 짐은 작업 동선 확보를 위해 이동이 필요하며, 세탁기·건조기 등 대형 가전은 현장 사진 확인 후 보양 가능 범위를 사전에 안내해 드립니다.',
            },
          ],
        },
        {
          id: `${regionKey}-cta`,
          type: 'cta',
          heading: '시공 범위 상담 안내',
          description: '벽면 전체 사진과 신경 쓰이는 손상 부위 사진을 보내주시면 방문 가능 여부와 필요한 작업 범위를 안내해 드립니다.',
        },
      ],
      preparationItems: parsedEditorial.preparationItems,
      navigation: {
        showInHeader: false,
        showInFooter: false,
        showInMainCards: false,
        cardLabel: `${shortLabel} 탄성코트`,
        cardOrder: 10,
      },
      governance: baseGovernance,
    };
  }

  if (svcType === 'B') {
    return {
      pageId: manifestRow.page_id,
      pageType: 'SERVICE_AREA',
      path: manifestRow.planned_url,
      regionalTemplate: 'REGIONAL_TEMPLATE_B',
      primaryKeyword: manifestRow.primary_keyword,
      relatedKeywords,
      searchIntent: {
        intentKey: manifestRow.intentKey,
        summary: `${fullName} 베란다·세탁실·다용도실 신규 탄성코트 마감 및 보양·바탕면 준비 안내`,
        candidateQueries: relatedKeywords.slice(0, 5),
      },
      serviceIds: ['balcony'],
      regionId: regionKey,
      seo: {
        title: `${displayLabel} 베란다 탄성코트 시공 | 올케어`,
        description: `${displayLabel} 아파트 베란다·세탁실·다용도실 탄성코트 시공 안내. 공간별 마감, 창호·가전 보양, 바탕면 준비와 견적 기준을 확인해 보세요.`,
        ogImageId: 'hero-01',
      },
      h1: `${displayLabel} 베란다 탄성코트 올케어`,
      sections: [
        {
          id: `${regionKey}-balcony-hero`,
          type: 'hero',
          variant: 'regional_centered',
          eyebrow: `${displayLabel} · BALCONY COATING`,
          heading: `${displayLabel} 베란다 탄성코트 올케어`,
          subtitle: '베란다 · 세탁실 · 다용도실 · 벽면 마감',
          showCta: true,
          primaryCtaLabel: '카카오톡 사진 상담',
          imageId: 'hero-01',
        },
        {
          id: manifestRow.section_id,
          type: 'regional_intro',
          eyebrow: `${shortLabel} 베란다 탄성코트`,
          heading: parsedEditorial.sectionTitle,
          paragraphs: parsedEditorial.paragraphs,
          imageId: 'service-balcony-card',
          imageAlt: '탄성코트 시공이 완료된 깨끗한 아파트 베란다 전경 일반 참고 사진',
          imageCaption: `※ 일반 주거공간 베란다·세탁실 시공 완료 참고 사진 (${shortLabel} 특정 현장 아님)`,
        },
        {
          id: `${regionKey}-balcony-before-after`,
          type: 'before_after',
          sharedRefId: 'regional-before-after-reference',
          variant: 'showcase',
          heading: '베란다·세탁실 시공 전후 참고 사진',
          subtitle: `일반 주거공간(지역 미특정) 베란다 및 보조공간 시공 전후 참고 사진입니다. ${shortLabel} 특정 현장 사진은 아닙니다.`,
          items: [],
          disclaimer: `위 사진은 지역이 특정되지 않은 일반 주거공간 참고 사진이며, ${shortLabel} 실제 시공실적이 아닙니다.`,
        },
        {
          id: `${regionKey}-balcony-related-regions`,
          type: 'region_links',
          mode: 'contextual',
          heading: `${leafName} 관련 시공 및 인근 지역 안내`,
          subtitle: `${shortLabel} 탄성코트 종합·재시공 안내 및 상위 지역 페이지로 이동하실 수 있습니다.`,
        },
        {
          id: `${regionKey}-balcony-faq`,
          type: 'faq',
          variant: 'split',
          heading: `${shortLabel} 베란다 탄성코트\n자주 묻는 질문`,
          subtitle: '입주 전·거주 중 작업, 세탁기·보일러 보양, 재시공 구분 기준을 안내합니다.',
          items: [
            {
              question: `${displayLabel} 입주 전 공실과 거주 중 세대 모두 베란다 시공 상담이 가능한가요?`,
              answer: '네, 공실과 거주 중 세대 모두 사진 상담을 통해 보양 범위와 작업 가능 일정을 안내해 드립니다.',
            },
            {
              question: '세탁기와 건조기가 설치된 세탁실도 시공할 수 있나요?',
              answer: '세탁기·건조기 배치와 작업 공간 여유를 사진으로 확인한 뒤, 보양 후 시공 가능 범위를 사전에 안내해 드립니다.',
            },
            {
              question: '기존에 칠해진 탄성코트가 벗겨진 베란다도 일반 시공으로 가능한가요?',
              answer: '기존 탄성 도막이 들뜨거나 박리된 경우에는 일반 시공이 아닌 탄성코트 재시공 방식으로 손상 도막 정리와 바탕 보수가 먼저 필요합니다.',
            },
          ],
        },
        {
          id: `${regionKey}-balcony-cta`,
          type: 'cta',
          heading: '베란다 시공 상담 안내',
          description: '베란다·세탁실 전체 사진과 창호 주변 벽면 사진을 보내주시면 방문 가능 여부와 시공 범위를 안내해 드립니다.',
        },
      ],
      preparationItems: parsedEditorial.preparationItems,
      navigation: {
        showInHeader: false,
        showInFooter: false,
        showInMainCards: false,
        cardLabel: `${shortLabel} 베란다 탄성코트`,
        cardOrder: 20,
      },
      governance: baseGovernance,
    };
  }

  // TYPE C: recoating
  return {
    pageId: manifestRow.page_id,
    pageType: 'SERVICE_AREA',
    path: manifestRow.planned_url,
    regionalTemplate: 'REGIONAL_TEMPLATE_C',
    primaryKeyword: manifestRow.primary_keyword,
    relatedKeywords,
    searchIntent: {
      intentKey: manifestRow.intentKey,
      summary: `${fullName} 기존 탄성코트 들뜸·박리·벗겨짐 상태 진단, 제거 범위 판단 및 재시공 안내`,
      candidateQueries: relatedKeywords.slice(0, 5),
    },
    serviceIds: ['recoating'],
    regionId: regionKey,
    seo: {
      title: `${displayLabel} 탄성코트 재시공 안내 | 올케어`,
      description: `${displayLabel} 기존 탄성코트 들뜸·박리·벗겨짐 재시공 안내. 단순 덧칠과 재시공의 차이, 필요한 기존 도막 정리와 바탕면 보수 기준을 확인해 보세요.`,
      ogImageId: 'service-recoating-card',
    },
    h1: `${displayLabel} 탄성코트 재시공 올케어`,
    sections: [
      {
        id: `${regionKey}-recoating-hero`,
        type: 'hero',
        variant: 'regional_centered',
        eyebrow: `${displayLabel} · RECOATING`,
        heading: `${displayLabel} 탄성코트 재시공 올케어`,
        subtitle: '들뜸 · 박리 · 벗겨짐 · 바탕면 정리',
        showCta: true,
        primaryCtaLabel: '카카오톡 사진 상담',
        imageId: 'service-recoating-card',
      },
      {
        id: manifestRow.section_id,
        type: 'regional_intro',
        eyebrow: `${shortLabel} 탄성코트 재시공`,
        heading: parsedEditorial.sectionTitle,
        paragraphs: parsedEditorial.paragraphs,
        imageId: 'content-final-cta',
        imageAlt: '창호 하단의 기존 도막 박리와 오염이 발생한 벽면',
        imageCaption: `※ 일반 주거공간 기존 도막 손상 상태 참고 사진 (${shortLabel} 특정 현장 아님)`,
      },
      {
        id: `${regionKey}-recoating-related-regions`,
        type: 'region_links',
        mode: 'contextual',
        heading: `${leafName} 관련 시공 및 상위 지역 안내`,
        subtitle: `${shortLabel} 탄성코트 종합·베란다 시공 안내 및 상위 지역 페이지로 이동하실 수 있습니다.`,
      },
      {
        id: `${regionKey}-recoating-faq`,
        type: 'faq',
        variant: 'split',
        heading: `${shortLabel} 탄성코트 재시공\n자주 묻는 질문`,
        subtitle: '기존 도막 제거 범위, 단순 덧칠 주의사항, 사진 상담 방법을 안내합니다.',
        items: [
          {
            question: '기존 탄성코트가 일부만 벗겨졌는데 전체를 다 제거해야 하나요?',
            answer: '모든 벽면을 일괄적으로 전면 제거하는 것은 아닙니다. 접착력이 약해진 들뜸·박리 구간을 선별 정리하고 바탕면 보수 후 재시공 범위를 판단합니다.',
          },
          {
            question: '들뜬 벽면 위에 새 탄성코트를 그냥 덧칠하면 안 되나요?',
            answer: '접착력이 떨어진 기존 도막 위에 덧칠하면 새 도료까지 함께 박리될 가능성이 높아, 손상 구간 정리와 바탕면 보수가 선행되어야 합니다.',
          },
          {
            question: `${displayLabel} 재시공 상담 시 어떤 사진을 보내면 되나요?`,
            answer: '손상이 발생한 벽면 전체 사진 1~2장과 들뜸·박리·균열이 가까이 보이는 근접 사진을 보내주시면 작업 범위를 안내해 드립니다.',
          },
        ],
      },
      {
        id: `${regionKey}-recoating-cta`,
        type: 'cta',
        heading: '재시공 범위 상담 안내',
        description: '들뜸·박리·균열이 보이는 벽면 전체 및 근접 사진을 보내주시면 필요한 정리 범위와 재시공 기준을 안내해 드립니다.',
      },
    ],
    preparationItems: parsedEditorial.preparationItems,
    navigation: {
      showInHeader: false,
      showInFooter: false,
      showInMainCards: false,
      cardLabel: `${shortLabel} 탄성코트 재시공`,
      cardOrder: 30,
    },
    governance: baseGovernance,
  };
}

export function getTargetFilenameForManifestRow(manifestRow) {
  if (manifestRow.service_type === 'A') return `area-${manifestRow.regionKey}.json`;
  if (manifestRow.service_type === 'B') return `service-balcony-${manifestRow.regionKey}.json`;
  return `service-recoating-${manifestRow.regionKey}.json`;
}

/**
 * Full pre-flight validation of a SIMPLE_7 workbook against the manifest & existing site.
 * @param {{ excelPath: string, manifestPath: string, pagesDir?: string, legacyMigrationPath?: string, allowDuplicateWarnings?: boolean }} opts
 */
export async function validateSimple7Workbook({
  excelPath,
  manifestPath,
  pagesDir = undefined,
  legacyMigrationPath = undefined,
  allowDuplicateWarnings = false,
}) {
  const hardErrors = [];
  const duplicateIssues = [];

  if (!fs.existsSync(excelPath)) {
    throw new Error(`Excel file not found: ${excelPath}`);
  }
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest file not found: ${manifestPath}`);
  }

  const manifestRows = parseCsvFile(manifestPath);
  const manifestById = new Map();
  for (const m of manifestRows) {
    if (manifestById.has(m.page_id)) {
      hardErrors.push({ code: 'MANIFEST_DUPLICATE_PAGE_ID', pageId: m.page_id, message: `Duplicate page_id in manifest: ${m.page_id}` });
    }
    manifestById.set(m.page_id, m);
  }

  // Load existing pages for collision & approved-manuscript protection & duplicate comparison
  const existingPages = [];
  const existingByPageId = new Map();
  const existingByPath = new Map();
  const existingByIntentKey = new Map();
  const existingNormalizedBodies = new Map();

  if (pagesDir && fs.existsSync(pagesDir)) {
    const files = fs.readdirSync(pagesDir).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
    for (const f of files) {
      const doc = JSON.parse(fs.readFileSync(path.join(pagesDir, f), 'utf8'));
      existingPages.push({ file: f, doc });
      if (doc.pageId) existingByPageId.set(doc.pageId, doc);
      if (doc.path) existingByPath.set(doc.path, doc);
      if (doc.searchIntent?.intentKey) existingByIntentKey.set(doc.searchIntent.intentKey, doc);

      if (doc.governance?.visibility === 'PUBLIC' && (doc.pageType === 'AREA' || doc.pageType === 'SERVICE_AREA')) {
        const intro = (doc.sections || []).find((s) => s.type === 'regional_intro');
        if (intro?.paragraphs?.length) {
          const norm = normalizeRegionStrippedText(intro.paragraphs.join(' '), [
            doc.regionId || '',
            (doc.primaryKeyword || '').replace(/\s*(탄성코트|베란다 탄성코트|탄성코트 재시공)$/, ''),
          ]);
          if (norm.length > 20) existingNormalizedBodies.set(norm, doc.pageId);
        }
      }
    }
  }

  const legacyTargets = new Set();
  if (legacyMigrationPath && fs.existsSync(legacyMigrationPath)) {
    const src = fs.readFileSync(legacyMigrationPath, 'utf8');
    for (const m of src.matchAll(/"targetPath":\s*"([^"]+)"/g)) legacyTargets.add(m[1]);
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(excelPath);
  const ws = wb.getWorksheet('CONTENT');
  if (!ws) {
    hardErrors.push({ code: 'MISSING_CONTENT_SHEET', message: 'Worksheet "CONTENT" not found.' });
    return { ok: false, hardErrors, duplicateErrors: [], warnings: [], duplicateIssues, parsedRows: [], manifestRows };
  }

  // Validate header row
  const headerVals = [];
  for (let c = 1; c <= 7; c++) {
    const raw = rawCellString(ws.getRow(1).getCell(c));
    headerVals.push(typeof raw === 'string' ? raw.trim() : raw.text.trim());
  }
  for (let i = 0; i < SIMPLE7_HEADERS.length; i++) {
    if (headerVals[i] !== SIMPLE7_HEADERS[i]) {
      hardErrors.push({
        code: 'INVALID_HEADER',
        message: `Header column ${i + 1} expected "${SIMPLE7_HEADERS[i]}", got "${headerVals[i]}"`,
      });
    }
  }

  const seenPageIds = new Set();
  const seenNormalizedBatchBodies = new Map();
  const parsedRows = [];

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const cells = [];
    let isRowCompletelyEmpty = true;

    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      const raw = rawCellString(cell);
      if (typeof raw === 'object' && raw.isFormula) {
        hardErrors.push({ code: 'FORMULA_CELL_FORBIDDEN', row: r, col: c, message: `Formula cell detected at row ${r} col ${c}` });
        cells.push(raw.text);
        isRowCompletelyEmpty = false;
      } else if (typeof raw === 'object' && raw.isExternalRef) {
        hardErrors.push({ code: 'EXTERNAL_REF_FORBIDDEN', row: r, col: c, message: `External hyperlink/ref detected at row ${r} col ${c}` });
        cells.push(raw.text);
        isRowCompletelyEmpty = false;
      } else {
        const str = String(raw || '');
        if (str.trim().length > 0) isRowCompletelyEmpty = false;
        if (str.trim().startsWith('=')) {
          hardErrors.push({ code: 'FORMULA_TEXT_FORBIDDEN', row: r, col: c, message: `Formula-like text detected at row ${r} col ${c}` });
        }
        if (EXTERNAL_REF_REGEX.test(str)) {
          hardErrors.push({ code: 'EXTERNAL_REF_FORBIDDEN', row: r, col: c, message: `External URL/workbook reference detected at row ${r} col ${c}` });
        }
        if (CONTROL_CHAR_REGEX.test(str)) {
          hardErrors.push({ code: 'CONTROL_CHAR_FORBIDDEN', row: r, col: c, message: `Abnormal control character detected at row ${r} col ${c}` });
        }
        if (BROKEN_CHAR_REGEX.test(str)) {
          hardErrors.push({ code: 'BROKEN_CHAR_FORBIDDEN', row: r, col: c, message: `Broken character (U+FFFD) detected at row ${r} col ${c}` });
        }
        if (HTML_TAG_REGEX.test(str)) {
          hardErrors.push({ code: 'HTML_OR_SCRIPT_FORBIDDEN', row: r, col: c, message: `HTML/script tag detected at row ${r} col ${c}` });
        }
        for (const bp of FORBIDDEN_BRAND_PATTERNS) {
          if (bp.test(str)) {
            hardErrors.push({ code: 'OTHER_BRAND_CONTAMINATION', row: r, col: c, message: `Other brand name detected at row ${r} col ${c}` });
          }
        }
        cells.push(str);
      }
    }

    if (isRowCompletelyEmpty) continue;

    const [pageIdRaw, regionNameRaw, serviceNameRaw, relatedKeywordsRaw, sectionTitleRaw, sectionBodyRaw, prepItemsRaw] = cells;
    const pageId = pageIdRaw.trim();
    const regionName = regionNameRaw.trim();
    const serviceName = serviceNameRaw.trim();
    const relatedKeywords = relatedKeywordsRaw.trim();
    const sectionTitle = sectionTitleRaw.trim();
    const sectionBody = sectionBodyRaw.trim();
    const prepRaw = prepItemsRaw.trim();

    if (!pageId) {
      hardErrors.push({ code: 'MISSING_PAGE_ID', row: r, message: `Missing page_id at row ${r}` });
      continue;
    }
    if (seenPageIds.has(pageId)) {
      hardErrors.push({ code: 'DUPLICATE_PAGE_ID', row: r, pageId, message: `Duplicate page_id "${pageId}" at row ${r}` });
      continue;
    }
    seenPageIds.add(pageId);

    const manifestRow = manifestById.get(pageId);
    if (!manifestRow) {
      hardErrors.push({ code: 'UNREGISTERED_PAGE_ID', row: r, pageId, message: `Unexpected page_id not in manifest: "${pageId}"` });
      continue;
    }

    // Protected fields A~D exact match against manifest
    if (regionName !== String(manifestRow.region_name).trim()) {
      hardErrors.push({ code: 'PROTECTED_FIELD_MODIFIED', row: r, pageId, field: 'region_name', message: `Protected field region_name modified on ${pageId}` });
    }
    if (serviceName !== String(manifestRow.service_name).trim()) {
      hardErrors.push({ code: 'PROTECTED_FIELD_MODIFIED', row: r, pageId, field: 'service_name', message: `Protected field service_name modified on ${pageId}` });
    }
    if (relatedKeywords !== String(manifestRow.related_keywords).trim()) {
      hardErrors.push({ code: 'PROTECTED_FIELD_MODIFIED', row: r, pageId, field: 'related_keywords', message: `Protected field related_keywords modified on ${pageId}` });
    }
    if (SERVICE_NAME_TO_TYPE[serviceName] !== manifestRow.service_type) {
      hardErrors.push({ code: 'SERVICE_MAPPING_MISMATCH', row: r, pageId, message: `service_name "${serviceName}" does not match manifest service_type "${manifestRow.service_type}"` });
    }

    // Existing page protection (never overwrite approved/published or private hold docs)
    const existingDoc = existingByPageId.get(pageId);
    if (existingDoc) {
      if (existingDoc.governance?.visibility === 'PUBLIC' || existingDoc.governance?.isOperatorApproved) {
        hardErrors.push({ code: 'OVERWRITE_APPROVED_FORBIDDEN', row: r, pageId, message: `Cannot overwrite existing approved/published page "${pageId}"` });
      } else if (existingDoc.governance?.visibility === 'PRIVATE') {
        // Check if this is an existing private hold doc vs idempotent re-run
        const candidateDoc = buildSimple7PageDocument(manifestRow, {
          sectionTitle,
          paragraphs: splitParagraphs(sectionBody),
          preparationItems: splitPreparationItems(prepRaw),
        });
        const existingNorm = JSON.stringify({ ...existingDoc, governance: { ...existingDoc.governance, contentUpdatedAt: '' } });
        const candidateNorm = JSON.stringify({ ...candidateDoc, governance: { ...candidateDoc.governance, contentUpdatedAt: '' } });
        if (existingNorm !== candidateNorm) {
          hardErrors.push({ code: 'EXISTING_PRIVATE_DOC_CONFLICT', row: r, pageId, message: `Existing private document "${pageId}" differs from import payload (refusing overwrite)` });
        }
      }
    }

    const existingUrlDoc = existingByPath.get(manifestRow.planned_url);
    if (existingUrlDoc && existingUrlDoc.pageId !== pageId) {
      hardErrors.push({ code: 'EXISTING_URL_COLLISION', row: r, pageId, message: `URL collision on "${manifestRow.planned_url}" with existing "${existingUrlDoc.pageId}"` });
    }
    if (legacyTargets.has(manifestRow.planned_url)) {
      hardErrors.push({ code: 'LEGACY_URL_COLLISION', row: r, pageId, message: `URL "${manifestRow.planned_url}" collides with legacy 301 target` });
    }
    const existingIntentDoc = existingByIntentKey.get(manifestRow.intentKey);
    if (existingIntentDoc && existingIntentDoc.pageId !== pageId) {
      hardErrors.push({ code: 'INTENT_KEY_COLLISION', row: r, pageId, message: `intentKey "${manifestRow.intentKey}" collides with "${existingIntentDoc.pageId}"` });
    }

    // Editorial fields E/F/G validation
    if (!sectionTitle) {
      hardErrors.push({ code: 'EMPTY_SECTION_TITLE', row: r, pageId, message: `Empty section_title on ${pageId}` });
    }
    const paragraphs = splitParagraphs(sectionBody);
    if (!sectionBody) {
      hardErrors.push({ code: 'EMPTY_SECTION_BODY', row: r, pageId, message: `Empty section_body on ${pageId}` });
    } else if (paragraphs.length !== 3) {
      hardErrors.push({ code: 'INVALID_PARAGRAPH_COUNT', row: r, pageId, message: `Expected 3 paragraphs on ${pageId}, got ${paragraphs.length}` });
    }

    const preparationItems = splitPreparationItems(prepRaw);
    if (!prepRaw) {
      hardErrors.push({ code: 'EMPTY_PREPARATION_ITEMS', row: r, pageId, message: `Empty preparation_items on ${pageId}` });
    } else if (preparationItems.length !== 3) {
      hardErrors.push({ code: 'INVALID_PREPARATION_COUNT', row: r, pageId, message: `Expected 3 preparation_items on ${pageId}, got ${preparationItems.length}` });
    }

    // REGION_STRIPPED_DUPLICATE check (on section_body only; preparation_items intentionally excluded)
    if (paragraphs.length === 3) {
      const tokens = collectRegionTokensForRow(manifestRow);
      const stripped = normalizeRegionStrippedText(paragraphs.join(' '), tokens);
      if (stripped.length > 20) {
        if (seenNormalizedBatchBodies.has(stripped)) {
          duplicateIssues.push({
            code: 'REGION_STRIPPED_DUPLICATE',
            severity: allowDuplicateWarnings ? 'WARNING' : 'ERROR',
            row: r,
            pageId,
            matchedWith: seenNormalizedBatchBodies.get(stripped),
            scope: 'WITHIN_BATCH',
            message: `Region-stripped body matches earlier batch row "${seenNormalizedBatchBodies.get(stripped)}"`,
          });
        } else if (existingNormalizedBodies.has(stripped)) {
          duplicateIssues.push({
            code: 'REGION_STRIPPED_DUPLICATE',
            severity: allowDuplicateWarnings ? 'WARNING' : 'ERROR',
            row: r,
            pageId,
            matchedWith: existingNormalizedBodies.get(stripped),
            scope: 'AGAINST_EXISTING_APPROVED',
            message: `Region-stripped body matches existing approved page "${existingNormalizedBodies.get(stripped)}"`,
          });
        } else {
          seenNormalizedBatchBodies.set(stripped, pageId);
        }
      }
    }

    parsedRows.push({
      rowNumber: r,
      manifestRow,
      sectionTitle,
      paragraphs,
      preparationItems,
    });
  }

  // Missing manifest rows check
  for (const m of manifestRows) {
    if (!seenPageIds.has(m.page_id)) {
      hardErrors.push({ code: 'MISSING_MANIFEST_ROW', pageId: m.page_id, message: `Manifest page_id "${m.page_id}" missing from Excel` });
    }
  }

  const dupErrors = allowDuplicateWarnings ? [] : duplicateIssues;
  const warnings = allowDuplicateWarnings ? duplicateIssues : [];
  const allErrors = [...hardErrors, ...dupErrors];

  return {
    ok: allErrors.length === 0,
    hardErrors,
    duplicateErrors: dupErrors,
    warnings,
    parsedRows,
    manifestRows,
    hashes: {
      excelSha256: sha256File(excelPath),
      manifestSha256: sha256File(manifestPath),
    },
  };
}

/**
 * Executes a SIMPLE_7 import (Dry-run by default; pass `apply: true` to write).
 * Includes idempotency (skip identical files) and atomic rollback on mid-batch write error.
 * @param {{ excelPath: string, manifestPath: string, pagesDir: string, registryPath?: string, legacyMigrationPath?: string, allowDuplicateWarnings?: boolean, apply?: boolean, simulateWriteFailureAtIndex?: number }} opts
 */
export async function runSimple7Import({
  excelPath,
  manifestPath,
  pagesDir,
  registryPath = undefined,
  legacyMigrationPath = undefined,
  allowDuplicateWarnings = false,
  apply = false,
  simulateWriteFailureAtIndex = -1,
}) {
  const validation = await validateSimple7Workbook({
    excelPath,
    manifestPath,
    pagesDir,
    legacyMigrationPath,
    allowDuplicateWarnings,
  });

  if (!validation.ok) {
    return {
      applied: false,
      dryRun: !apply,
      ...validation,
      createdCount: 0,
      skippedIdempotentCount: 0,
      newRegionsCount: 0,
    };
  }

  // Build planned PageDocuments & check idempotency
  const plannedFiles = [];
  let skippedIdempotentCount = 0;

  for (const item of validation.parsedRows) {
    const doc = buildSimple7PageDocument(item.manifestRow, item);
    const fileName = getTargetFilenameForManifestRow(item.manifestRow);
    const fullPath = path.join(pagesDir, fileName);
    const serialized = JSON.stringify(doc, null, 2) + '\n';

    if (fs.existsSync(fullPath)) {
      const existingRaw = fs.readFileSync(fullPath, 'utf8');
      if (existingRaw === serialized) {
        skippedIdempotentCount++;
        continue;
      }
      throw new Error(`Refusing to overwrite modified existing file: ${fullPath}`);
    }
    plannedFiles.push({ fullPath, fileName, serialized, pageId: doc.pageId });
  }

  // Check planned new regions for regions.registry.ts
  const existingRegSrc = registryPath && fs.existsSync(registryPath) ? fs.readFileSync(registryPath, 'utf8') : '';
  const existingRegIds = new Set([...existingRegSrc.matchAll(/regionId:\s*'([^']+)'/g)].map((m) => m[1]));
  const newRegions = [];
  const seenNewReg = new Set();

  for (const item of validation.parsedRows) {
    const m = item.manifestRow;
    if (existingRegIds.has(m.regionKey) || seenNewReg.has(m.regionKey)) continue;
    seenNewReg.add(m.regionKey);
    const sidoShort = getSidoShort(m.sido);
    const parts = m.parent_region.split(/\s+/);
    const leafName = getLeafRegionName(m);
    const isSigugun = m.administrative_type === 'SI' || m.administrative_type === 'GU' || m.administrative_type === 'GUN';
    newRegions.push({
      regionId: m.regionKey,
      name: leafName,
      fullName: m.region_name,
      level: isSigugun ? 'SIGUGUN' : 'DONG',
      subdivisionType: isSigugun ? (m.administrative_type === 'SI' ? 'SI' : m.administrative_type === 'GUN' ? 'GUN' : 'GU') : 'BEOPJEONG_DONG',
      parentRegionId: m.sido === '서울특별시' ? 'seoul' : m.sido === '경기도' ? 'gyeonggi' : 'incheon',
      sido: sidoShort,
      sigugun: parts[0] || leafName,
      ...(isSigugun ? {} : { dong: leafName }),
      ...(m.alias_mapping ? { aliases: m.alias_mapping.split('|').map((s) => s.trim()).filter(Boolean) } : {}),
      serviceCoverageStatus: m.serviceCoverage || 'UNVERIFIED',
    });
  }

  if (!apply) {
    return {
      applied: false,
      dryRun: true,
      ...validation,
      plannedCreateCount: plannedFiles.length,
      createdCount: 0,
      skippedIdempotentCount,
      newRegionsCount: newRegions.length,
      plannedFileNames: plannedFiles.map((p) => p.fileName),
    };
  }

  // Atomic apply with rollback on any failure
  fs.mkdirSync(pagesDir, { recursive: true });
  const writtenPaths = [];
  const originalRegBackup = registryPath && fs.existsSync(registryPath) ? fs.readFileSync(registryPath, 'utf8') : null;
  let registryModified = false;

  try {
    for (let i = 0; i < plannedFiles.length; i++) {
      if (simulateWriteFailureAtIndex === i) {
        throw new Error(`Simulated write failure at index ${i} (${plannedFiles[i].fileName})`);
      }
      fs.writeFileSync(plannedFiles[i].fullPath, plannedFiles[i].serialized, 'utf8');
      writtenPaths.push(plannedFiles[i].fullPath);
    }

    if (registryPath && originalRegBackup && newRegions.length > 0) {
      const formatted = newRegions
        .map((e) => {
          const lines = [
            '  {',
            `    regionId: '${e.regionId}',`,
            `    name: '${e.name}',`,
            `    fullName: '${e.fullName}',`,
            `    level: '${e.level}',`,
            `    subdivisionType: '${e.subdivisionType}',`,
            `    parentRegionId: '${e.parentRegionId}',`,
            `    sido: '${e.sido}',`,
            `    sigugun: '${e.sigugun}',`,
            ...(e.dong ? [`    dong: '${e.dong}',`] : []),
            ...(e.aliases?.length ? [`    aliases: ${JSON.stringify(e.aliases)},`] : []),
            '    serviceCoverage: {',
            `      status: '${e.serviceCoverageStatus}',`,
            `      scopeSummary: '${e.fullName} 주거 공간 탄성코트 상담 안내 대상',`,
            `      verifiedAt: '${TODAY}',`,
            '    },',
            '  },',
          ];
          return lines.join('\n');
        })
        .join('\n');

      const lastBracket = originalRegBackup.lastIndexOf('];');
      const updated = `${originalRegBackup.slice(0, lastBracket)}  // === SIMPLE_7 BATCH IMPORT (${TODAY}) ===\n${formatted}\n];\n`;
      fs.writeFileSync(registryPath, updated, 'utf8');
      registryModified = true;
    }

    return {
      applied: true,
      dryRun: false,
      ...validation,
      createdCount: writtenPaths.length,
      skippedIdempotentCount,
      newRegionsCount: newRegions.length,
    };
  } catch (err) {
    // Full rollback: delete every newly created file and restore registry
    for (const fp of writtenPaths) {
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    if (registryModified && registryPath && originalRegBackup != null) {
      fs.writeFileSync(registryPath, originalRegBackup, 'utf8');
    }
    throw new Error(`Import aborted and rolled back (${writtenPaths.length} files reverted): ${err.message}`);
  }
}

// CLI entrypoint
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const getArg = (name, fallback = null) => {
    const pfx = `--${name}=`;
    const found = process.argv.find((a) => a.startsWith(pfx));
    return found ? found.slice(pfx.length) : fallback;
  };
  const excelPath = getArg('excel');
  const manifestPath = getArg('manifest');
  const pagesDir = getArg('pages-dir', path.join(process.cwd(), 'content', 'pages'));
  const registryPath = getArg('registry', path.join(process.cwd(), 'content', 'regions', 'regions.registry.ts'));
  const legacyMigrationPath = getArg('legacy', path.join(process.cwd(), 'lib', 'routing', 'legacy-migration.ts'));
  const allowDuplicateWarnings = process.argv.includes('--allow-duplicate-warnings');
  const apply = process.argv.includes('--apply');

  if (!excelPath || !manifestPath) {
    console.log(
      'Usage:\n' +
        '  node scripts/import-simple7-batch.mjs --excel=<xlsx> --manifest=<csv> [--allow-duplicate-warnings] [--apply]'
    );
    process.exit(0);
  }

  runSimple7Import({
    excelPath: path.resolve(excelPath),
    manifestPath: path.resolve(manifestPath),
    pagesDir: path.resolve(pagesDir),
    registryPath: path.resolve(registryPath),
    legacyMigrationPath: path.resolve(legacyMigrationPath),
    allowDuplicateWarnings,
    apply,
  })
    .then((res) => {
      console.log(
        JSON.stringify(
          {
            ok: res.ok,
            dryRun: res.dryRun,
            applied: res.applied,
            hardErrorCount: res.hardErrors.length,
            duplicateErrorCount: res.duplicateErrors.length,
            warningCount: res.warnings.length,
            createdCount: res.createdCount,
            skippedIdempotentCount: res.skippedIdempotentCount,
            newRegionsCount: res.newRegionsCount,
            hashes: res.hashes,
            sampleErrors: res.hardErrors.slice(0, 10),
          },
          null,
          2
        )
      );
      if (!res.ok) process.exit(1);
    })
    .catch((err) => {
      console.error('[ERROR]', err.message);
      process.exit(1);
    });
}
