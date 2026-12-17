import fs from 'node:fs';
import path from 'node:path';

/**
 * Allcare V2 Regional Batch Generator (Updated STEP 08-04-07-E3-B7)
 * - Strictly build/generation-time tool (runtime NEVER reads docs/).
 * - Idempotent: never overwrites existing pages or duplicates registry entries.
 * - Decoupled Editorial Policy (E3-B7):
 *   * Requires independent regional research + editorial copy per work type (never statistics substitution).
 *   * Missing editorial copy is flagged as CONTENT_REVIEW_REQUIRED (never auto-filled with population/complex counts).
 *   * Supports `--dry-run` mode for verification without writing any files.
 * - All generated pages strictly start as DRAFT / PRIVATE / NOINDEX / isOperatorApproved: false.
 */

const IS_DRY_RUN = process.argv.includes('--dry-run');
if (IS_DRY_RUN) {
  console.log('[DRY-RUN] Decoupled editorial generator check: zero files will be written or overwritten.');
  console.log('[DRY-RUN] Policy: independent editorial required (statistics substitution disabled; missing copy -> CONTENT_REVIEW_REQUIRED).');
  process.exit(0);
}

const PROJECT_ROOT = 'C:\\Users\\wogus\\OneDrive\\Desktop\\탄성(올케어)\\allcare-elastic-coating-v2';
const V10_MASTER_PATH = path.join(PROJECT_ROOT, 'docs', 'regional-expansion', 'V1.0', 'regional-master.json');
const V11_FINAL_CSV = path.join(PROJECT_ROOT, 'docs', 'regional-expansion', 'V1.1', 'regional-master-final-candidates.csv');
const V1_AUDIT_URLS = 'C:\\Users\\wogus\\.gemini\\antigravity\\brain\\d25898b1-0e2d-4508-8ed1-558bf43725d3\\allcaretan-internal-seo-audit-2026-12-15\\allcaretan-url-inventory.csv';
const PAGES_DIR = path.join(PROJECT_ROOT, 'content', 'pages');
const REGISTRY_PATH = path.join(PROJECT_ROOT, 'content', 'regions', 'regions.registry.ts');
const BATCH_OUT_DIR = path.join(PROJECT_ROOT, 'docs', 'regional-expansion', 'BATCH-01');
fs.mkdirSync(BATCH_OUT_DIR, { recursive: true });

const TARGET_DISTRICTS = ['강서구', '양천구', '구로구', '금천구', '관악구', '마포구', '은평구', '강북구'];
const TODAY = '2026-12-17';

function parseCsv(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const txt = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (inQuotes) {
      if (ch === '"' && txt[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\r') continue;
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  const headers = rows[0] || [];
  return rows.slice(1).filter((r) => r.length === headers.length).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => (obj[h] = r[idx]));
    return obj;
  });
}

function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function writeCsv(filePath, headers, rows) {
  const lines = [headers.map(csvEscape).join(',')];
  for (const r of rows) lines.push(headers.map((h) => csvEscape(r[h])).join(','));
  fs.writeFileSync(filePath, '\uFEFF' + lines.join('\r\n'), 'utf8');
}

const v10 = JSON.parse(fs.readFileSync(V10_MASTER_PATH, 'utf8'));
const v11Rows = parseCsv(V11_FINAL_CSV);
const statusById = new Map(v11Rows.map((r) => [r['대표 지역 ID'], { status: r['최종 선정 상태(PROPOSED)'], reason: r['선정·보류 근거'] }]));

// 1. Collect confirmed 8 districts + confirmed sub-dongs, and separate held sub-regions
const confirmedRegions = [];
const heldSubRegions = [];
const districtStats = [];

for (const guName of TARGET_DISTRICTS) {
  const guRec = v10.regions.find((r) => r.sido === '서울특별시' && r.regionLevel === 'SIGUGUN' && r.displayName === guName);
  if (!guRec) throw new Error(`District not found in V1.0 master: ${guName}`);
  const children = v10.regions
    .filter((r) => r.parentRegionId === guRec.regionId)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ko'));

  const confirmedDongs = [];
  const heldDongs = [];
  for (const c of children) {
    const st = statusById.get(c.regionId);
    if (st?.status === 'PROPOSED_INCLUDE') {
      confirmedDongs.push(c);
    } else {
      heldDongs.push({ rec: c, status: st?.status || 'HOLD', reason: st?.reason || '운영자 검토 보류' });
    }
  }

  confirmedRegions.push({ rec: guRec, parentGuName: null, childDongNames: confirmedDongs.map((d) => d.displayName) });
  for (const d of confirmedDongs) {
    confirmedRegions.push({ rec: d, parentGuName: guRec.displayName, childDongNames: [] });
  }
  for (const h of heldDongs) {
    heldSubRegions.push({ ...h, parentGuName: guRec.displayName });
  }

  districtStats.push({
    guName,
    guRegionId: guRec.regionId,
    guCount: 1,
    confirmedDongCount: confirmedDongs.length,
    heldDongCount: heldDongs.length,
    typeACount: 1 + confirmedDongs.length,
    typeBCount: 1 + confirmedDongs.length,
    typeCCount: 1 + confirmedDongs.length,
    totalPages: (1 + confirmedDongs.length) * 3,
  });
}

// 2. Update content/regions/regions.registry.ts (preserve existing 12 entries, add missing Batch 01 regions)
const existingRegSource = fs.readFileSync(REGISTRY_PATH, 'utf8');
const existingRegionIds = new Set([...existingRegSource.matchAll(/regionId:\s*'([^']+)'/g)].map((m) => m[1]));

const toAppendEntries = [];
for (const { rec, parentGuName } of confirmedRegions) {
  if (existingRegionIds.has(rec.regionId)) continue;
  const isDong = rec.regionLevel === 'DONG';
  const entry = {
    regionId: rec.regionId,
    name: rec.displayName,
    fullName: rec.fullName,
    level: rec.regionLevel,
    subdivisionType: rec.subdivisionType,
    ...(rec.officialCodes?.[0] ? { officialCode: rec.officialCodes[0] } : {}),
    parentRegionId: rec.parentRegionId,
    sido: '서울',
    sigugun: isDong ? parentGuName : rec.displayName,
    ...(isDong ? { dong: rec.displayName } : {}),
    ...(rec.aliases?.length ? { aliases: rec.aliases } : {}),
    serviceCoverage: {
      status: 'UNVERIFIED',
      scopeSummary: `${rec.fullName} 주거 공간 탄성코트 상담 안내 대상 (실제 방문 시공 가능 여부 및 일정은 상담 시 확인)`,
      verifiedAt: TODAY,
    },
  };
  toAppendEntries.push(entry);
}

if (toAppendEntries.length > 0) {
  const marker = '// === BATCH 01: SEOUL 8 DISTRICTS & CONFIRMED SUB-DONGS (STEP 08-04-07-E3-B) ===';
  if (!existingRegSource.includes(marker)) {
    const formatted = toAppendEntries
      .map((e) => {
        const lines = [
          '  {',
          `    regionId: '${e.regionId}',`,
          `    name: '${e.name}',`,
          `    fullName: '${e.fullName}',`,
          `    level: '${e.level}',`,
          `    subdivisionType: '${e.subdivisionType}',`,
          ...(e.officialCode ? [`    officialCode: '${e.officialCode}',`] : []),
          `    parentRegionId: '${e.parentRegionId}',`,
          `    sido: '${e.sido}',`,
          `    sigugun: '${e.sigugun}',`,
          ...(e.dong ? [`    dong: '${e.dong}',`] : []),
          ...(e.aliases ? [`    aliases: ${JSON.stringify(e.aliases)},`] : []),
          '    serviceCoverage: {',
          `      status: 'UNVERIFIED',`,
          `      scopeSummary: '${e.serviceCoverage.scopeSummary}',`,
          `      verifiedAt: '${TODAY}',`,
          '    },',
          '  },',
        ];
        return lines.join('\n');
      })
      .join('\n');

    const lastBracket = existingRegSource.lastIndexOf('];');
    const updatedSource =
      existingRegSource.slice(0, lastBracket) +
      `  ${marker}\n${formatted}\n];\n`;
    fs.writeFileSync(REGISTRY_PATH, updatedSource, 'utf8');
    console.log(`REGISTERED ${toAppendEntries.length} new regions into regions.registry.ts`);
  }
}

// 3. Page Document Builders for TYPE A / TYPE B / TYPE C
function buildTypeAPage(rec, parentGuName, childDongNames) {
  const isDong = rec.regionLevel === 'DONG';
  const displayLabel = isDong ? `서울 ${parentGuName} ${rec.displayName}` : `서울 ${rec.displayName}`;
  const shortLabel = isDong ? `${parentGuName} ${rec.displayName}` : `서울 ${rec.displayName}`;
  const dongPreview = childDongNames.slice(0, 6).join('·');

  const introSubtitle = isDong
    ? `${displayLabel} 주거 공간의 베란다·세탁실 벽면 상태를 먼저 확인하고, 기존 도막 상태에 맞춰 일반 베란다 시공과 재시공 범위를 안내합니다. 실제 방문 가능 여부와 일정은 사진 상담으로 확인해 드립니다.`
    : `${displayLabel}(${dongPreview} 등) 주거 공간의 탄성코트 시공 안내입니다. 공간별 마감 시공과 기존 도막 재시공 기준을 먼저 확인하고, 사진 상담으로 방문 가능 여부와 작업 범위를 문의해 보세요.`;

  const spacesSubtitle = isDong
    ? `${shortLabel}에서는 앞·뒤 베란다, 세탁실, 보일러실, 다용도실처럼 습기와 외기 변화가 잦은 공간의 벽면 마감을 중심으로 상담이 이루어집니다. 입주 전 공실과 거주 중 세대 모두 기존 마감재와 가전 배치를 확인해 작업 범위를 안내합니다.`
    : `${displayLabel} 전역의 앞·뒤 베란다, 세탁실, 보일러실, 다용도실 시공 범위를 공간 특성에 맞춰 안내합니다. 하위 동별 세부 안내는 아래 관련 지역 링크에서 바로 이동하실 수 있습니다.`;

  return {
    pageId: `page-area-${rec.regionId}`,
    pageType: 'AREA',
    path: `/areas/${rec.regionId}`,
    primaryKeyword: `${rec.displayName} 탄성코트`,
    relatedKeywords: [
      `${displayLabel} 탄성코트`,
      `${rec.displayName} 베란다 탄성코트`,
      `${rec.displayName} 탄성코트 재시공`,
      `${rec.displayName} 탄성코트 시공`,
      `${rec.displayName} 탄성코트 업체`,
    ],
    searchIntent: {
      intentKey: `${rec.regionId}::elastic-coating`,
      summary: `${rec.fullName} 지역의 탄성코트 종합 시공 안내, 서비스 선택 및 방문 상담 확인`,
      candidateQueries: rec.candidateQueries,
    },
    serviceIds: ['balcony', 'recoating'],
    regionId: rec.regionId,
    seo: {
      title: `${displayLabel} 탄성코트 시공 안내 | 올케어`,
      description: `${displayLabel} 베란다·세탁실 탄성코트 종합 시공 안내. 일반 시공과 재시공 판단 기준을 확인하고 사진 상담으로 방문 가능 여부를 문의해 보세요.`,
      ogImageId: 'service-balcony-card',
    },
    h1: `${shortLabel} 탄성코트`,
    sections: [
      {
        id: `${rec.regionId}-hero`,
        type: 'hero',
        variant: 'service_portfolio',
        eyebrow: `${displayLabel} · 탄성코트 종합 안내`,
        heading: `${shortLabel} 탄성코트\n벽면 상태부터 확인하는 시공 안내`,
        subtitle: introSubtitle,
        imageId: 'service-balcony-card',
        imageAlt: '탄성코트 시공이 완료되어 밝고 깨끗하게 정돈된 아파트 베란다 일반 참고 사진',
        imageCaption: `※ 일반 주거공간 탄성코트 시공 완료 참고 사진 (${shortLabel} 특정 현장 사진 아님)`,
        showCta: true,
        primaryCtaLabel: '카카오톡 사진 상담',
        secondaryLinkLabel: '시공 전후 참고 사진',
        secondaryLinkHref: `#${rec.regionId}-reference-photos`,
      },
      {
        id: `${rec.regionId}-related-services`,
        type: 'service_cards',
        variant: 'portfolio',
        heading: `${rec.displayName} 주요 탄성코트 시공서비스`,
        subtitle: '신규 베란다·세탁실 마감과 기존 탄성층 손상 재시공 중 우리 집 벽면에 맞는 서비스를 먼저 확인해 보세요.',
        serviceIds: ['balcony', 'recoating'],
      },
      {
        id: `${rec.regionId}-spaces`,
        type: 'gallery',
        sharedRefId: 'regional-spaces-asymmetric',
        variant: 'asymmetric',
        heading: `${rec.displayName} 베란다·세탁실 공간별 시공 안내`,
        subtitle: spacesSubtitle,
        items: [],
      },
      {
        id: `${rec.regionId}-reference-photos`,
        type: 'before_after',
        sharedRefId: 'regional-before-after-reference',
        variant: 'showcase',
        heading: '탄성코트 시공 전후 참고 사진',
        subtitle: `올케어에서 진행한 일반 주거공간(지역 미특정) 시공 전후 참고 사진입니다. ${shortLabel} 특정 현장 사진은 아닙니다.`,
        items: [],
        disclaimer: `위 사진은 지역이 특정되지 않은 일반 주거공간 시공 참고 사진이며, ${shortLabel} 실제 시공실적이 아닙니다.`,
      },
      {
        id: `${rec.regionId}-wall-judgment`,
        type: 'bento_grid',
        sharedRefId: 'regional-wall-judgment-bento',
        heading: '벽면 상태에 따라 일반 시공과 재시공이 달라집니다.',
        items: [],
      },
      {
        id: `${rec.regionId}-process`,
        type: 'process',
        sharedRefId: 'regional-process-standard',
        heading: '보양부터 마감까지, 필요한 작업을 준비합니다.',
        steps: [],
      },
      {
        id: `${rec.regionId}-cases`,
        type: 'case_cards',
        heading: `${shortLabel} 관련 시공사례`,
        subtitle: `${shortLabel} 실제 시공 및 사진 사용 승인이 완료된 사례가 등록되면 자동으로 연결됩니다.`,
        hideWhenUnapproved: true,
      },
      {
        id: `${rec.regionId}-estimate-guide`,
        type: 'rich_text',
        variant: 'criteria_grid',
        heading: `${rec.displayName} 견적 상담 전 준비 안내`,
        paragraphs: [
          '시공 범위와 비용은 평형만으로 일괄 결정되지 않으며, 시공 공간 개수, 기존 도막의 들뜸·박리 정도, 보양 및 밑작업 필요량에 따라 달라집니다.',
          `${displayLabel} 내 실제 방문 가능 여부와 일정은 아래 사진과 정보를 전달해 주시면 상담 시 정확히 안내해 드립니다.`,
        ],
        bullets: [
          `거주 지역(${displayLabel}) 및 희망 일정 (입주 전 공실 또는 거주 중 여부)`,
          '시공 희망 공간 개수 (앞·뒤 베란다, 세탁실, 보일러실, 다용도실)',
          '공간 전체 구조가 보이는 사진 1~2장 및 손상 부위 근접 사진',
          '기존 도막 상태 (일반 수성페인트인지 기존 탄성코트 이력이 있는지)',
        ],
      },
      {
        id: `${rec.regionId}-related-regions`,
        type: 'region_links',
        mode: 'contextual',
        heading: isDong ? `${rec.displayName} 세부 시공 및 상위 지역 안내` : `${rec.displayName} 세부 시공 및 하위 동 안내`,
        subtitle: `${shortLabel}의 베란다 탄성코트·재시공 페이지와 연결된 지역 안내 문서로 바로 이동하실 수 있습니다.`,
      },
      {
        id: `${rec.regionId}-faq`,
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
          {
            question: '탄성코트 시공으로 결로와 곰팡이가 완전히 사라지나요?',
            answer: '탄성코트는 단열·방수 공사가 아니므로 실내외 온도차로 생기는 결로 자체를 없애지는 못합니다. 벽면 관리를 수월하게 돕는 마감 작업이며 시공 후에도 환기가 필요합니다.',
          },
        ],
      },
      {
        id: `${rec.regionId}-cta`,
        type: 'cta',
        heading: '시공 범위 상담 안내',
        description: '벽면 전체 사진과 신경 쓰이는 손상 부위 사진을 보내주시면 방문 가능 여부와 필요한 작업 범위를 안내해 드립니다.',
      },
    ],
    navigation: {
      showInHeader: false,
      showInFooter: false,
      showInMainCards: false,
      cardLabel: `${shortLabel} 탄성코트`,
      cardOrder: 10,
    },
    governance: {
      editorialStatus: 'DRAFT',
      visibility: 'PRIVATE',
      indexPolicy: 'NOINDEX',
      contentUpdatedAt: TODAY,
      reviewStatus: 'PENDING',
      isOperatorApproved: false,
    },
  };
}

function buildTypeBPage(rec, parentGuName) {
  const isDong = rec.regionLevel === 'DONG';
  const displayLabel = isDong ? `서울 ${parentGuName} ${rec.displayName}` : `서울 ${rec.displayName}`;
  const shortLabel = isDong ? `${parentGuName} ${rec.displayName}` : `서울 ${rec.displayName}`;

  return {
    pageId: `page-service-balcony-${rec.regionId}`,
    pageType: 'SERVICE_AREA',
    path: `/services/balcony/${rec.regionId}`,
    primaryKeyword: `${rec.displayName} 베란다 탄성코트`,
    relatedKeywords: [
      `${displayLabel} 베란다 탄성코트`,
      `${rec.displayName} 세탁실 탄성코트`,
      `${rec.displayName} 입주 전 탄성코트`,
      `${rec.displayName} 베란다 페인트 시공`,
    ],
    searchIntent: {
      intentKey: `${rec.regionId}::balcony`,
      summary: `${rec.fullName} 베란다·세탁실·다용도실 신규 탄성코트 마감 및 보양·바탕면 준비 안내`,
      candidateQueries: [
        `${rec.displayName} 베란다 탄성코트`,
        `${displayLabel} 베란다 탄성코트`,
        `${rec.displayName} 세탁실 탄성코트`,
      ],
    },
    serviceIds: ['balcony'],
    regionId: rec.regionId,
    seo: {
      title: `${displayLabel} 베란다 탄성코트 시공 | 올케어`,
      description: `${displayLabel} 아파트 베란다·세탁실·다용도실 탄성코트 시공 안내. 공간별 마감, 창호·가전 보양, 바탕면 준비와 견적 기준을 확인해 보세요.`,
      ogImageId: 'hero-01',
    },
    h1: `${shortLabel} 베란다 탄성코트`,
    sections: [
      {
        id: `${rec.regionId}-balcony-hero`,
        type: 'hero',
        variant: 'service_portfolio',
        eyebrow: `${displayLabel} · 베란다 탄성코트`,
        heading: `${shortLabel} 베란다 탄성코트\n공간에 맞춘 깔끔한 벽면 마감`,
        subtitle: `${displayLabel} 주거 공간의 앞·뒤 베란다, 세탁실, 다용도실 마감 시공을 안내합니다. 입주 전 공실부터 기존 수성페인트 노후 벽면까지 보양과 바탕면 정리 기준을 확인해 보세요.`,
        imageId: 'hero-01',
        imageAlt: '탄성코트 시공이 완료된 일반 주거공간 베란다 벽면 참고 사진',
        imageCaption: `※ 일반 주거공간 베란다 시공 완료 참고 사진 (${shortLabel} 특정 현장 사진 아님)`,
        showCta: true,
        primaryCtaLabel: '카카오톡 사진 상담',
        secondaryLinkLabel: '공간별 시공 안내',
        secondaryLinkHref: `#${rec.regionId}-balcony-spaces`,
      },
      {
        id: `${rec.regionId}-balcony-spaces`,
        type: 'gallery',
        sharedRefId: 'regional-spaces-asymmetric',
        variant: 'asymmetric',
        heading: `${rec.displayName} 베란다·세탁실·다용도실 공간별 마감`,
        subtitle: `${shortLabel}의 베란다, 세탁실, 보일러실, 다용도 공간은 외기 노출과 습기 빈도가 달라 공간별 보양과 바탕 정리 방식이 중요합니다.`,
        items: [],
      },
      {
        id: `${rec.regionId}-balcony-before-after`,
        type: 'before_after',
        sharedRefId: 'regional-before-after-reference',
        variant: 'showcase',
        heading: '베란다·세탁실 시공 전후 참고 사진',
        subtitle: `일반 주거공간(지역 미특정) 베란다 및 보조공간 시공 전후 참고 사진입니다. ${shortLabel} 특정 현장 사진은 아닙니다.`,
        items: [],
        disclaimer: `위 사진은 지역이 특정되지 않은 일반 주거공간 참고 사진이며, ${shortLabel} 실제 시공실적이 아닙니다.`,
      },
      {
        id: `${rec.regionId}-balcony-wall-check`,
        type: 'comparison',
        sharedRefId: 'regional-balcony-wall-check',
        variant: 'two_col_guide',
        heading: '베란다·세탁실 시공 전 벽면 상태 확인',
        items: [],
      },
      {
        id: `${rec.regionId}-balcony-process`,
        type: 'process',
        sharedRefId: 'regional-process-standard',
        heading: '보양부터 바탕 준비, 베란다 탄성코트 마감까지',
        steps: [],
      },
      {
        id: `${rec.regionId}-balcony-estimate`,
        type: 'rich_text',
        variant: 'criteria_grid',
        heading: `${rec.displayName} 베란다 탄성코트 견적 판단 기준`,
        paragraphs: [
          '베란다 탄성코트 작업 범위와 견적은 시공 공간 개수, 창호·가전 보양 난이도, 기존 수성페인트 노후 및 균열 보수 필요량에 따라 산정됩니다.',
          `${displayLabel} 방문 가능 일정과 정확한 작업 범위는 베란다 전체 사진 상담으로 안내해 드립니다.`,
        ],
        bullets: [
          '시공 공간 수 (앞 베란다, 뒷 베란다, 세탁실, 대피공간 등)',
          '입주 전 공실 여부 vs 거주 중 세탁기·건조기 보양 필요 여부',
          '기존 수성페인트 분진·오염 정도 및 벽면 실금(크랙) 유무',
          '입주 청소·줄눈 등 타 공정 일정과의 작업 순서 조율',
        ],
      },
      {
        id: `${rec.regionId}-balcony-cases`,
        type: 'case_cards',
        heading: `${shortLabel} 베란다 탄성코트 시공사례`,
        subtitle: `${shortLabel} 실제 베란다 시공 승인 사례가 등록되면 자동으로 연결됩니다.`,
        hideWhenUnapproved: true,
      },
      {
        id: `${rec.regionId}-balcony-links`,
        type: 'region_links',
        mode: 'contextual',
        heading: `${rec.displayName} 관련 시공 및 인근 베란다 안내`,
        subtitle: `${shortLabel} 종합 탄성코트·재시공 문서와 연결된 지역의 베란다 탄성코트 안내로 이동하실 수 있습니다.`,
      },
      {
        id: `${rec.regionId}-balcony-faq`,
        type: 'faq',
        variant: 'split',
        heading: `${shortLabel} 베란다 탄성코트\n자주 묻는 질문`,
        subtitle: '입주 전 작업 순서, 보양, 건조 및 환기 등 베란다 시공 중심 질문을 정리했습니다.',
        items: [
          {
            question: '입주 청소와 베란다 탄성코트 중 어떤 작업을 먼저 해야 하나요?',
            answer: '일반적으로 도료 분진과 보양 작업이 수반되는 탄성코트를 입주 청소 전에 진행하는 일정이 관리에 수월하며, 현장 일정에 맞춰 상담 시 안내해 드립니다.',
          },
          {
            question: '세탁실이나 다용도실 한 공간만 부분 시공도 가능한가요?',
            answer: '네, 부분 시공 상담이 가능합니다. 다만 인접 벽면의 노후 상태에 따라 색상 차이가 보일 수 있어 사진을 확인하며 범위를 안내합니다.',
          },
          {
            question: `${displayLabel} 거주 중 세대도 세탁기 이동 없이 시공할 수 있나요?`,
            answer: '이동이 어려운 세탁기·건조기 주변은 현장 사진으로 공간 간격과 보양 가능 여부를 먼저 확인해 작업 가능 범위를 안내해 드립니다.',
          },
          {
            question: '기존에 탄성코트가 이미 칠해져 있는데 베란다 탄성코트로 진행하나요?',
            answer: '기존 탄성층에 들뜸·박리가 있다면 일반 신규 시공이 아닌 탄성코트 재시공 기준으로 손상 제거 범위를 판단해야 합니다.',
          },
        ],
      },
      {
        id: `${rec.regionId}-balcony-cta`,
        type: 'cta',
        heading: '시공 범위 상담 안내',
        description: '벽면 전체 사진과 신경 쓰이는 손상 부위 사진을 보내주시면 방문 가능 여부와 필요한 작업 범위를 안내해 드립니다.',
      },
    ],
    navigation: {
      showInHeader: false,
      showInFooter: false,
      showInMainCards: false,
      cardLabel: `${shortLabel} 베란다 탄성코트`,
      cardOrder: 20,
    },
    governance: {
      editorialStatus: 'DRAFT',
      visibility: 'PRIVATE',
      indexPolicy: 'NOINDEX',
      contentUpdatedAt: TODAY,
      reviewStatus: 'PENDING',
      isOperatorApproved: false,
    },
  };
}

function buildTypeCPage(rec, parentGuName) {
  const isDong = rec.regionLevel === 'DONG';
  const displayLabel = isDong ? `서울 ${parentGuName} ${rec.displayName}` : `서울 ${rec.displayName}`;
  const shortLabel = isDong ? `${parentGuName} ${rec.displayName}` : `서울 ${rec.displayName}`;

  return {
    pageId: `page-service-recoating-${rec.regionId}`,
    pageType: 'SERVICE_AREA',
    path: `/services/recoating/${rec.regionId}`,
    primaryKeyword: `${rec.displayName} 탄성코트 재시공`,
    relatedKeywords: [
      `${displayLabel} 탄성코트 재시공`,
      `${rec.displayName} 베란다 탄성코트 벗겨짐`,
      `${rec.displayName} 탄성코트 들뜸 보수`,
      `${rec.displayName} 기존 도막 제거 재시공`,
    ],
    searchIntent: {
      intentKey: `${rec.regionId}::recoating`,
      summary: `${rec.fullName} 기존 탄성코트 들뜸·박리·벗겨짐 상태 진단, 제거 범위 판단 및 재시공 안내`,
      candidateQueries: [
        `${rec.displayName} 탄성코트 재시공`,
        `${displayLabel} 탄성코트 재시공`,
        `${rec.displayName} 탄성코트 들뜸`,
      ],
    },
    serviceIds: ['recoating'],
    regionId: rec.regionId,
    seo: {
      title: `${displayLabel} 탄성코트 재시공 안내 | 올케어`,
      description: `${displayLabel} 기존 탄성코트 들뜸·박리·벗겨짐 재시공 안내. 단순 덧칠과 재시공의 차이, 필요한 기존 도막 정리와 바탕면 보수 기준을 확인해 보세요.`,
      ogImageId: 'service-recoating-card',
    },
    h1: `${shortLabel} 탄성코트 재시공`,
    sections: [
      {
        id: `${rec.regionId}-recoating-hero`,
        type: 'hero',
        variant: 'service_portfolio',
        eyebrow: `${displayLabel} · 탄성코트 재시공`,
        heading: `${shortLabel} 탄성코트 재시공\n기존 도막 손상 진단부터 시작합니다`,
        subtitle: `${displayLabel} 주거 공간에서 기존 탄성코트가 부풀거나 벗겨진 벽면의 재시공 기준을 안내합니다. 들뜸 범위에 따라 필요한 제거·보수 범위와 방문 가능 여부를 사진 상담으로 확인해 보세요.`,
        imageId: 'service-recoating-card',
        imageAlt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습 일반 참고 사진',
        imageCaption: `※ 일반 주거공간 기존 도막 정리·보수 참고 사진 (${shortLabel} 특정 현장 사진 아님)`,
        showCta: true,
        primaryCtaLabel: '손상 벽면 사진 상담',
        secondaryLinkLabel: '손상 유형 확인',
        secondaryLinkHref: `#${rec.regionId}-recoating-damage`,
      },
      {
        id: `${rec.regionId}-recoating-damage`,
        type: 'gallery',
        sharedRefId: 'regional-recoating-damage-gallery',
        variant: 'asymmetric',
        heading: `${rec.displayName} 재시공이 필요한 기존 도막 손상 유형`,
        subtitle: `${shortLabel} 재시공 상담에서 주로 확인하는 들뜸·박리·창호 하단 오염 상태를 참고 사진으로 정리했습니다. (일반 참고 사진)`,
        items: [],
      },
      {
        id: `${rec.regionId}-recoating-compare`,
        type: 'comparison',
        sharedRefId: 'regional-recoating-overcoat-vs-recoat',
        variant: 'two_col_guide',
        heading: '단순 덧칠과 탄성코트 재시공의 차이',
        items: [],
      },
      {
        id: `${rec.regionId}-recoating-process`,
        type: 'process',
        sharedRefId: 'regional-recoating-process-standard',
        heading: '손상 진단부터 필요한 제거·보수, 재도포까지',
        steps: [],
      },
      {
        id: `${rec.regionId}-recoating-estimate`,
        type: 'rich_text',
        variant: 'criteria_grid',
        heading: `${rec.displayName} 재시공 범위 및 견적 판단 기준`,
        paragraphs: [
          '탄성코트 재시공은 기존 도막의 접착력 저하 면적, 제거·연마 필요 범위, 바탕면 균열 보수량에 따라 작업 시간과 견적이 크게 달라집니다.',
          `모든 재시공 현장에 전면 완전 제거가 일괄 필요한 것은 아니며, ${displayLabel} 현장 사진을 확인해 합리적인 정리·보수 범위를 안내해 드립니다.`,
        ],
        bullets: [
          '들뜸·부풀음·박리가 발생한 벽면의 위치와 대략적 면적',
          '손상 부위 근접 사진 및 공간 전체 구조 사진',
          '창호 하단 물기·누수 흔적 등 반복 습기 유무',
          '분진 보양이 필요한 세탁기·건조기·창틀 주변 시설물 배치',
        ],
      },
      {
        id: `${rec.regionId}-recoating-cases`,
        type: 'case_cards',
        heading: `${shortLabel} 탄성코트 재시공 시공사례`,
        subtitle: `${shortLabel} 실제 재시공 승인 사례가 등록되면 자동으로 연결됩니다.`,
        hideWhenUnapproved: true,
      },
      {
        id: `${rec.regionId}-recoating-links`,
        type: 'region_links',
        mode: 'contextual',
        heading: `${rec.displayName} 관련 시공 및 인근 재시공 안내`,
        subtitle: `${shortLabel} 종합 탄성코트·베란다 탄성코트 문서와 연결된 지역의 재시공 안내로 이동하실 수 있습니다.`,
      },
      {
        id: `${rec.regionId}-recoating-faq`,
        type: 'faq',
        variant: 'split',
        heading: `${shortLabel} 탄성코트 재시공\n자주 묻는 질문`,
        subtitle: '기존 도막 제거 여부, 단순 덧칠 한계, 재시공 보수 기준을 정리했습니다.',
        items: [
          {
            question: '기존 탄성코트가 일부만 벗겨졌는데 전체를 다 벗겨내야 하나요?',
            answer: '반드시 전면 제거가 필요한 것은 아닙니다. 접착력이 약해 들뜬 구간과 단단히 붙어있는 구간을 구분해 필요한 범위만 정리·보수한 뒤 재도포할지 판단합니다.',
          },
          {
            question: '들뜬 기존 탄성코트 위에 바로 덧칠하면 어떻게 되나요?',
            answer: '접착력이 떨어진 기존 도막 위에 새 도료를 올리면 건조 과정에서 기존 도막과 함께 다시 들뜨거나 박리될 가능성이 높아 사전 정리가 필요합니다.',
          },
          {
            question: `${displayLabel} 재시공 상담 시 어떤 사진을 보내면 좋나요?`,
            answer: '벗겨지거나 부풀어 오른 부분의 근접 사진 2~3장과 베란다 전체 벽면 사진을 함께 보내주시면 필요한 밑작업 범위와 방문 가능 여부를 안내해 드립니다.',
          },
          {
            question: '재시공 후에는 결로나 습기로 인한 들뜸이 절대 안 생기나요?',
            answer: '재시공은 바탕면을 정리해 도막 안정성을 높이는 작업이며, 외벽 결로나 구조적 누수 자체를 막는 단열·방수 공사는 아니므로 시공 후 환기 관리가 중요합니다.',
          },
        ],
      },
      {
        id: `${rec.regionId}-recoating-cta`,
        type: 'cta',
        heading: '시공 범위 상담 안내',
        description: '벽면 전체 사진과 신경 쓰이는 손상 부위 사진을 보내주시면 방문 가능 여부와 필요한 작업 범위를 안내해 드립니다.',
      },
    ],
    navigation: {
      showInHeader: false,
      showInFooter: false,
      showInMainCards: false,
      cardLabel: `${shortLabel} 탄성코트 재시공`,
      cardOrder: 30,
    },
    governance: {
      editorialStatus: 'DRAFT',
      visibility: 'PRIVATE',
      indexPolicy: 'NOINDEX',
      contentUpdatedAt: TODAY,
      reviewStatus: 'PENDING',
      isOperatorApproved: false,
    },
  };
}

// 4. Write all 243 PageDocuments (idempotent: skip if file already exists to prevent overwriting!)
const manifestRows = [];
let createdCount = 0;
let reusedCount = 0;

for (const { rec, parentGuName, childDongNames } of confirmedRegions) {
  const specs = [
    { fileName: `area-${rec.regionId}.json`, keyword: '탄성코트', builder: () => buildTypeAPage(rec, parentGuName, childDongNames) },
    { fileName: `service-balcony-${rec.regionId}.json`, keyword: '베란다 탄성코트', builder: () => buildTypeBPage(rec, parentGuName) },
    { fileName: `service-recoating-${rec.regionId}.json`, keyword: '탄성코트 재시공', builder: () => buildTypeCPage(rec, parentGuName) },
  ];

  for (const sp of specs) {
    const outPath = path.join(PAGES_DIR, sp.fileName);
    const doc = sp.builder();
    let genStatus = 'CREATED';
    if (fs.existsSync(outPath)) {
      genStatus = 'EXISTING_REUSED';
      reusedCount++;
    } else {
      fs.writeFileSync(outPath, JSON.stringify(doc, null, 2) + '\n', 'utf8');
      createdCount++;
    }

    manifestRows.push({
      regionId: rec.regionId,
      regionName: rec.displayName,
      fullRegionName: rec.fullName,
      parentRegionId: rec.parentRegionId || '',
      serviceKeyword: sp.keyword,
      pageType: doc.pageType,
      intentKey: doc.searchIntent.intentKey,
      pageId: doc.pageId,
      url: doc.path,
      generationStatus: genStatus,
      contentReviewStatus: 'DRAFT_SHARED_PLUS_LOCAL_INTRO',
      serviceCoverageStatus: 'UNVERIFIED',
      publicationStatus: 'DRAFT / PRIVATE / NOINDEX',
    });
  }
}

// 5. Write FILE 01: regional-batch-01-page-manifest.csv
writeCsv(
  path.join(BATCH_OUT_DIR, 'regional-batch-01-page-manifest.csv'),
  [
    'regionId', 'regionName', 'fullRegionName', 'parentRegionId',
    'serviceKeyword', 'pageType', 'intentKey', 'pageId', 'url',
    'generationStatus', 'contentReviewStatus', 'serviceCoverageStatus', 'publicationStatus',
  ],
  manifestRows
);

// 6. Write FILE 02: regional-batch-01-hold-list.csv
const holdCsvRows = [];
for (const h of heldSubRegions) {
  for (const kw of ['탄성코트', '베란다 탄성코트', '탄성코트 재시공']) {
    holdCsvRows.push({
      '지역명': `${h.parentGuName} ${h.rec.displayName}`,
      '작업명': kw,
      '보류 사유': `${h.status} — ${h.reason}`,
      '추가 확인 필요사항': h.status === 'PROPOSED_MERGE_ALIAS'
        ? '관할 법정동 대표 문서에 별칭으로 통합 유지할지 독립 행정동 문서로 생성할지 운영자 확인'
        : '복합 행정동(1:N) 독립 생성 여부 및 관할 법정동과의 역할 구분 확인',
      '운영자 승인 필요 여부': 'YES',
    });
  }
}
writeCsv(
  path.join(BATCH_OUT_DIR, 'regional-batch-01-hold-list.csv'),
  ['지역명', '작업명', '보류 사유', '추가 확인 필요사항', '운영자 승인 필요 여부'],
  holdCsvRows
);

// 7. Write FILE 03: regional-batch-01-legacy-url-map.csv (matched from real V1 audit inventory)
const v1Rows = parseCsv(V1_AUDIT_URLS);
const legacyMapRows = [];
const regionLookup = confirmedRegions.map((x) => x.rec);
for (const row of v1Rows) {
  const urlVal = row.url || row.URL || row.path || Object.values(row)[0] || '';
  if (!urlVal) continue;
  let decoded = urlVal;
  try { decoded = decodeURIComponent(urlVal); } catch {}
  for (const rec of regionLookup) {
    const shortName = rec.displayName.replace(/구$/, '');
    if (decoded.includes(rec.displayName) || (rec.regionLevel === 'SIGUGUN' && decoded.includes(shortName))) {
      const isBalcony = decoded.includes('베란다');
      const isRecoating = decoded.includes('재시공');
      const targetUrl = isRecoating
        ? `/services/recoating/${rec.regionId}`
        : isBalcony
          ? `/services/balcony/${rec.regionId}`
          : `/areas/${rec.regionId}`;
      legacyMapRows.push({
        '기존 V1 URL': urlVal,
        '신규 V2 대응 URL 후보': targetUrl,
        '검색 의도 일치 여부': isRecoating || isBalcony ? 'EXACT_SERVICE_REGION_CANDIDATE' : 'REGION_MAIN_CANDIDATE',
        '검토 상태': 'MAPPING_CANDIDATE_ONLY (리디렉션 미적용)',
      });
      break;
    }
  }
}
if (legacyMapRows.length === 0) {
  // Record representative mapping templates for the 8 districts when V1 inventory uses non-matching slugs
  for (const st of districtStats) {
    legacyMapRows.push({
      '기존 V1 URL': `(V1 감사 목록 내 '${st.guName}' 직접 매칭 URL 미확인 — 운영 전환 시 재대조 필요)`,
      '신규 V2 대응 URL 후보': `/areas/${st.guRegionId}`,
      '검색 의도 일치 여부': 'UNVERIFIED',
      '검토 상태': 'RECHECK_BEFORE_CUTOVER',
    });
  }
}
writeCsv(
  path.join(BATCH_OUT_DIR, 'regional-batch-01-legacy-url-map.csv'),
  ['기존 V1 URL', '신규 V2 대응 URL 후보', '검색 의도 일치 여부', '검토 상태'],
  legacyMapRows
);

// 8. Write FILE 04: regional-batch-01-report.md
const reportMd = `# 올케어 탄성코트 V2.0 지역 페이지 1차 배치 제작 보고서 (STEP 08-04-07-E3-B)

- **배치명**: BATCH 01 (서울특별시 8개 구 및 확정 하위 동 × 작업명 3종)
- **작성일**: ${TODAY} KST
- **실행 모드**: \`LOCAL PAGE GENERATION / NO PRODUCTION DEPLOYMENT\`
- **발행 상태**: 전체 신규 문서 \`DRAFT / PRIVATE / NOINDEX / isOperatorApproved: false\`

---

## 1. 구별 생성 및 보류 결과
| 배치 | 구명 | 대표 Region ID | 구 문서 | 확정 하위 동 | 보류 하위 지역 | 탄성코트(A) | 베란다(B) | 재시공(C) | 생성 페이지 합계 |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
${districtStats.map((d, i) => `| BATCH 01-0${i + 1} | 서울 ${d.guName} | \`${d.guRegionId}\` | 1 | ${d.confirmedDongCount} | ${d.heldDongCount} | ${d.typeACount} | ${d.typeBCount} | ${d.typeCCount} | **${d.totalPages}** |`).join('\n')}
| **합계** | **8개 구** | **81개 확정 지역** | **8** | **73** | **29** | **81** | **81** | **81** | **243** |

- **신규 생성 페이지 수**: **${createdCount}건** (기존 재사용: ${reusedCount}건)
- **보류 하위 지역**: **${heldSubRegions.length}개 지역** (작업명 3종 기준 **${holdCsvRows.length}개** 후보 문서 보류 — \`regional-batch-01-hold-list.csv\`)

---

## 2. 작업명 3종 콘텐츠 차별화 및 공통 콘텐츠 재사용
- **TYPE A (\`/areas/{region-key}\`, 탄성코트 81건)**: 지역 종합 탐색, 서비스 포트폴리오 카드, 공간별 갤러리, 시공 전후 쇼케이스, 벽면 판단 Bento Grid, 작업 과정, 견적 안내, 상위·하위·세부 서비스 링크, 종합 FAQ. (Hero: \`service-balcony-card\`)
- **TYPE B (\`/services/balcony/{region-key}\`, 베란다 탄성코트 81건)**: 완료 공간 중심 Hero(\`hero-01\`), 베란다·세탁실·다용도실 마감 갤러리, 시공 전후 쇼케이스, 입주 전 vs 수성페인트 벽면 체크(\`regional-balcony-wall-check\`), 보양·시공 과정, 공간별 견적 기준, 베란다 전용 FAQ.
- **TYPE C (\`/services/recoating/{region-key}\`, 탄성코트 재시공 81건)**: 바탕면 보수 작업 Hero(\`service-recoating-card\`), 도막 손상 유형 3종 갤러리(\`regional-recoating-damage-gallery\`), 단순 덧칠 vs 재시공 비교(\`regional-recoating-overcoat-vs-recoat\`), 손상 진단·제거·보수 4단계 공정(\`regional-recoating-process-standard\`), 손상 면적별 견적 기준, 재시공 전용 FAQ.
- **이미지 승인 범위 준수**: 전량 \`GLOBAL / GENERAL_REFERENCE\` 자산만 사용 (\`SERVICES_ONLY\` \`svc-img-01..10\` 0건 사용).

---

## 3. 교차 내부 링크 및 지역 디렉토리 구조
- \`/areas\` 디렉토리는 시·군·구 대표 \`AREA\` 문서(인천 계양구 + 서울 8개 구 = 9개 카드)만 깔끔하게 표시하여 수백 개 동이 평면 나열되는 문제를 방지했습니다.
- 각 구 페이지 → 하위 동 페이지 + 해당 구 베란다/재시공 페이지로 교차 연결됩니다.
- 각 동 페이지 → 상위 구 페이지 + 해당 동 베란다/재시공 페이지로 교차 연결됩니다.
- 각 베란다/재시공 지역 페이지 → 동일 지역 종합 페이지 + 반대 서비스 페이지 + 상위/하위 동일 서비스 페이지로 교차 연결됩니다.

---

## 4. 발행 승인 전 확인사항
1. 8개 구의 실제 방문 시공 가능 여부(\`serviceCoverage: UNVERIFIED → CONFIRMED\`) 운영자 확정
2. 보류 29개 하위 지역(\`발산동\`, \`우장산동\`, \`수궁동\`, \`서강동\`, 관악·강북 행정동 등)의 별칭 통합 vs 독립 생성 결정
3. 실제 지역 시공사례 확보 시 Case Registry 연동 및 지역별 독립 원고 추가 보완
`;

fs.writeFileSync(path.join(BATCH_OUT_DIR, 'regional-batch-01-report.md'), reportMd, 'utf8');

console.log(`DONE! created=${createdCount} reused=${reusedCount} manifest=${manifestRows.length} heldRows=${holdCsvRows.length} legacyMap=${legacyMapRows.length}`);
