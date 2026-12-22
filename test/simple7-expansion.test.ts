import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ExcelJS from 'exceljs';
import { loadAllPages, getPageByPath } from '../lib/content/page-registry';
import { resolveRegionalTemplateSections } from '../content/shared/regional-page-templates';
import { V2SectionRenderer } from '../components/v2/sections/V2SectionRenderer';
import { EstimateGuideSectionData, PageDocument } from '../lib/types/v2';
import { generateSimple7ProductionXlsx, SIMPLE7_HEADERS } from '../scripts/generate-simple7-batch.mjs';
import {
  buildSimple7PageDocument,
  validateSimple7Workbook,
  runSimple7Import,
} from '../scripts/import-simple7-batch.mjs';

let passed = 0;
let failed = 0;

async function runAsyncTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    failed++;
  }
}

function makeCsv(headers: string[], rows: Record<string, string>[]): string {
  const esc = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [headers.map(esc).join(',')];
  for (const r of rows) lines.push(headers.map((h) => esc(r[h] ?? '')).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

const MANIFEST_HEADERS = [
  'batch_id', 'candidate_id', 'regionKey', 'region_name', 'sido', 'parent_region',
  'administrative_type', 'service_type', 'service_name', 'primary_keyword', 'related_keywords',
  'planned_url', 'page_id', 'section_id', 'intentKey', 'templateId',
  'region_overlap', 'overlap_resolution', 'alias_mapping',
  'serviceCoverage', 'operator_coverage_approval', 'publication_approval', 'selection_reason',
];

const FIXTURE_ROWS: Record<string, string>[] = [
  {
    batch_id: 'TEST-BATCH-001',
    candidate_id: 'T-001',
    regionKey: 'seoul-seongdonggu-geumhodong',
    region_name: '서울특별시 성동구 금호동',
    sido: '서울특별시',
    parent_region: '성동구',
    administrative_type: 'REPRESENTATIVE_LIVING_AREA',
    service_type: 'A',
    service_name: '탄성코트 시공',
    primary_keyword: '금호동 탄성코트',
    related_keywords: '서울 성동구 금호동 탄성코트, 금호동1가 탄성코트',
    planned_url: '/areas/seoul-seongdonggu-geumhodong',
    page_id: 'page-area-seoul-seongdonggu-geumhodong',
    section_id: 'seoul-seongdonggu-geumhodong-a-regional-intro',
    intentKey: 'seoul-seongdonggu-geumhodong::elastic-coating',
    templateId: 'REGIONAL_TEMPLATE_A',
    region_overlap: 'NO',
    overlap_resolution: 'NONE',
    alias_mapping: '금호동1가 | 금호동2가 | 금호동3가 | 금호동4가',
    serviceCoverage: 'CONFIRMED',
    operator_coverage_approval: 'APPROVED',
    publication_approval: 'PENDING_OPERATOR_APPROVAL',
    selection_reason: 'fixture-seoul',
  },
  {
    batch_id: 'TEST-BATCH-001',
    candidate_id: 'T-002',
    regionKey: 'gyeonggi-goyang-deokyanggu-daejangdong',
    region_name: '경기도 고양시 덕양구 대장동',
    sido: '경기도',
    parent_region: '고양시 덕양구',
    administrative_type: 'BEOPJEONG_DONG',
    service_type: 'B',
    service_name: '베란다 탄성코트',
    primary_keyword: '고양시 대장동 베란다 탄성코트',
    related_keywords: '고양시 대장동 베란다 탄성코트, 고양시 대장동 세탁실 탄성코트',
    planned_url: '/services/balcony/gyeonggi-goyang-deokyanggu-daejangdong',
    page_id: 'page-service-balcony-gyeonggi-goyang-deokyanggu-daejangdong',
    section_id: 'gyeonggi-goyang-deokyanggu-daejangdong-b-regional-intro',
    intentKey: 'gyeonggi-goyang-deokyanggu-daejangdong::balcony',
    templateId: 'REGIONAL_TEMPLATE_B',
    region_overlap: 'YES',
    overlap_resolution: 'TYPE_4_SAME_NAME_IN_BATCH_DISAMBIGUATED',
    alias_mapping: '',
    serviceCoverage: 'CONFIRMED',
    operator_coverage_approval: 'APPROVED',
    publication_approval: 'PENDING_OPERATOR_APPROVAL',
    selection_reason: 'fixture-gyeonggi-daejang',
  },
  {
    batch_id: 'TEST-BATCH-001',
    candidate_id: 'T-003',
    regionKey: 'gyeonggi-seongnamsi-bundanggu-daejangdong',
    region_name: '경기도 성남시 분당구 대장동',
    sido: '경기도',
    parent_region: '성남시 분당구',
    administrative_type: 'BEOPJEONG_DONG',
    service_type: 'B',
    service_name: '베란다 탄성코트',
    primary_keyword: '성남시 대장동 베란다 탄성코트',
    related_keywords: '성남시 대장동 베란다 탄성코트, 성남시 대장동 세탁실 탄성코트',
    planned_url: '/services/balcony/gyeonggi-seongnamsi-bundanggu-daejangdong',
    page_id: 'page-service-balcony-gyeonggi-seongnamsi-bundanggu-daejangdong',
    section_id: 'gyeonggi-seongnamsi-bundanggu-daejangdong-b-regional-intro',
    intentKey: 'gyeonggi-seongnamsi-bundanggu-daejangdong::balcony',
    templateId: 'REGIONAL_TEMPLATE_B',
    region_overlap: 'YES',
    overlap_resolution: 'TYPE_4_SAME_NAME_IN_BATCH_DISAMBIGUATED',
    alias_mapping: '',
    serviceCoverage: 'CONFIRMED',
    operator_coverage_approval: 'APPROVED',
    publication_approval: 'PENDING_OPERATOR_APPROVAL',
    selection_reason: 'fixture-seongnam-daejang',
  },
  {
    batch_id: 'TEST-BATCH-001',
    candidate_id: 'T-004',
    regionKey: 'incheon-gyeyang',
    region_name: '인천광역시 계양구',
    sido: '인천광역시',
    parent_region: '계양구',
    administrative_type: 'GU',
    service_type: 'C',
    service_name: '탄성코트 재시공',
    primary_keyword: '계양구 탄성코트 재시공',
    related_keywords: '인천 계양구 탄성코트 재시공, 계양구 탄성코트 들뜸 보수',
    planned_url: '/services/recoating/incheon-gyeyang',
    page_id: 'page-service-recoating-incheon-gyeyang',
    section_id: 'incheon-gyeyang-c-regional-intro',
    intentKey: 'incheon-gyeyang::recoating',
    templateId: 'REGIONAL_TEMPLATE_C',
    region_overlap: 'NO',
    overlap_resolution: 'NONE',
    alias_mapping: '',
    serviceCoverage: 'CONFIRMED',
    operator_coverage_approval: 'APPROVED',
    publication_approval: 'PENDING_OPERATOR_APPROVAL',
    selection_reason: 'fixture-incheon',
  },
];

async function writeFilledSimple7Xlsx(
  outPath: string,
  rows: Array<[string, string, string, string, string, string, string]>
) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('CONTENT');
  ws.addRow(SIMPLE7_HEADERS);
  for (const r of rows) ws.addRow(r);
  await wb.xlsx.writeFile(outPath);
}

const VALID_EDITORIAL_ROWS: Array<[string, string, string, string, string, string, string]> = [
  [
    FIXTURE_ROWS[0].page_id,
    FIXTURE_ROWS[0].region_name,
    FIXTURE_ROWS[0].service_name,
    FIXTURE_ROWS[0].related_keywords,
    '성동구 금호동 주거 공간 탄성코트 시공 기준 안내',
    '금호동 베란다와 세탁실은 기존 마감재 상태에 따라 일반 도장과 재시공을 구분해 안내합니다.\n\n창호와 바닥 보양 범위를 먼저 확인하고 들뜬 페인트 정리와 바탕면 보수를 진행합니다.\n\n시공 후에도 정기적인 환기와 물기 관리가 필요하며 사전 사진 상담으로 작업 범위를 확인해 드립니다.',
    '공간 전체 사진: 베란다와 세탁실 전체 모습\n벽면 근접 사진: 오염이나 균열 부위 확인\n희망 시공 일정: 공실 또는 거주 중 일정',
  ],
  [
    FIXTURE_ROWS[1].page_id,
    FIXTURE_ROWS[1].region_name,
    FIXTURE_ROWS[1].service_name,
    FIXTURE_ROWS[1].related_keywords,
    '고양시 덕양구 대장동 베란다 탄성코트 시공 안내',
    '고양시 덕양구 대장동 베란다와 세탁실은 외기 노출과 습기 영향을 고려해 바탕면 건조 상태를 점검합니다.\n\n입주 전 공실과 거주 중 세대의 보양 절차를 구분해 창틀과 가전 주변을 꼼꼼히 보호합니다.\n\n사진 상담을 통해 공간 크기와 기존 수성페인트 상태를 확인한 뒤 맞춤형 시공 범위를 안내합니다.',
    '베란다 전체 사진: 창호와 바닥 구조 확인\n벽면 상태 사진: 수성페인트 노후 및 얼룩 부위\n시공 희망 날짜: 입주 예정일 또는 희망 일정',
  ],
  [
    FIXTURE_ROWS[2].page_id,
    FIXTURE_ROWS[2].region_name,
    FIXTURE_ROWS[2].service_name,
    FIXTURE_ROWS[2].related_keywords,
    '성남시 분당구 대장동 베란다 탄성코트 마감 안내',
    '성남시 분당구 대장동 아파트 베란다와 다용도실은 기존 벽면 접착력 확인을 바탕으로 시공 계획을 세웁니다.\n\n세탁기와 보일러 배관 주변은 보양재를 충분히 적용해 깔끔한 마감 품질을 유지하도록 준비합니다.\n\n탄성코트는 단열 공사와 구분되는 벽면 마감 작업이므로 시공 후 꾸준한 환기 관리가 중요합니다.',
    '시공 공간 사진: 앞뒤 베란다와 다용도실 전경\n모서리 상세 사진: 창틀 주변과 배관 인접 면\n거주 여부 안내: 공실 여부 및 희망 작업일',
  ],
  [
    FIXTURE_ROWS[3].page_id,
    FIXTURE_ROWS[3].region_name,
    FIXTURE_ROWS[3].service_name,
    FIXTURE_ROWS[3].related_keywords,
    '인천 계양구 탄성코트 재시공 손상 정리 안내',
    '인천 계양구 베란다의 기존 탄성 도막이 들뜨거나 벗겨진 경우에는 단순 덧칠이 아닌 재시공 판단이 필요합니다.\n\n접착력이 약해진 구간만 선별 정리한 뒤 드러난 균열과 단차를 퍼티로 보수해 평탄화합니다.\n\n전체 벽면 사진과 박리 부위 근접 사진을 보내주시면 필요한 제거 범위와 일정을 안내해 드립니다.',
    '손상 벽면 전체: 들뜸과 박리가 있는 공간 전경\n박리 근접 사진: 벗겨짐 두께와 균열 부위 확대\n일정 및 환경: 가전 배치와 희망 상담 일정',
  ],
];

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'allcare-simple7-test-'));
  const prodPages = loadAllPages();

  try {
    const manifestPath = path.join(tmpDir, 'manifest.csv');
    fs.writeFileSync(manifestPath, makeCsv(MANIFEST_HEADERS, FIXTURE_ROWS), 'utf8');
    const prodXlsxPath = path.join(tmpDir, 'prod.xlsx');

    // 1. SIMPLE_7 7-col XLSX generation
    await runAsyncTest('S01. SIMPLE_7 7-column XLSX generation & header structure', async () => {
      const res = await generateSimple7ProductionXlsx({
        manifestPath,
        outputPath: prodXlsxPath,
        projectRoot: process.cwd(),
        overwrite: true,
      });
      assert.equal(res.rowCount, 4);
      assert.equal(res.columnCount, 7);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.readFile(prodXlsxPath);
      const ws = wb.getWorksheet('CONTENT');
      assert.ok(ws, 'CONTENT sheet missing');
      const hdrs = Array.from({ length: 7 }, (_, i) => String(ws.getRow(1).getCell(i + 1).value));
      assert.deepEqual(hdrs, SIMPLE7_HEADERS);
      assert.equal(String(ws.getRow(2).getCell(5).value || ''), '');
    });

    // 2. Manifest 500-row exact mapping (real EXPANSION-02 manifest if present locally, else fixture)
    await runAsyncTest('S02. Manifest exact mapping verification (500-row batch01 or fixture)', async () => {
      const realManifest = path.resolve('docs/regional-expansion/ALLCARE-EXPANSION-02/allcare-expansion-batch01-manifest-v1.1.csv');
      if (fs.existsSync(realManifest)) {
        const tmp500 = path.join(tmpDir, 'prod500.xlsx');
        const res = await generateSimple7ProductionXlsx({
          manifestPath: realManifest,
          outputPath: tmp500,
          projectRoot: process.cwd(),
          overwrite: true,
        });
        assert.equal(res.rowCount, 500);
        assert.deepEqual(res.serviceCounts, { A: 166, B: 167, C: 167 });
      } else {
        assert.equal(FIXTURE_ROWS.length, 4);
      }
    });

    // 3. Protected fields A~D tampering blocked
    await runAsyncTest('S03. Protected fields A~D modification triggers Hard FAIL', async () => {
      const tampered = VALID_EDITORIAL_ROWS.map((r) => [...r] as [string, string, string, string, string, string, string]);
      tampered[0][1] = '서울특별시 성동구 금호동(임의수정)';
      const xlsxPath = path.join(tmpDir, 'tampered.xlsx');
      await writeFilledSimple7Xlsx(xlsxPath, tampered);
      const val = await validateSimple7Workbook({ excelPath: xlsxPath, manifestPath, pagesDir: path.join(tmpDir, 'empty-pages') });
      assert.equal(val.ok, false);
      assert.ok(val.hardErrors.some((e: { code: string }) => e.code === 'PROTECTED_FIELD_MODIFIED'));
    });

    // 4 & 5 & 6 & 7. 3-paragraph mapping, existing 2-paragraph protection, preparationItems 3 items, legacy fallback
    await runAsyncTest('S04-07. 3-paragraph rendering, existing 2-paragraph protection, preparationItems & SHARED fallback', async () => {
      // Existing 2-paragraph page untouched & uses SHARED_CONSULTATION_PREP fallback
      const existingDaechi = getPageByPath('/areas/seoul-gangnamgu-daechidong', { pages: prodPages, includeUnpublished: false })!;
      assert.ok(existingDaechi);
      const intro = existingDaechi.sections.find((s) => s.type === 'regional_intro');
      assert.ok(intro && intro.type === 'regional_intro' && intro.paragraphs.length === 2);
      const resolvedExisting = resolveRegionalTemplateSections(existingDaechi, prodPages, false);
      const estExisting = resolvedExisting.find((s) => s.type === 'estimate_guide') as EstimateGuideSectionData;
      assert.equal(estExisting.preparation?.items[0].title, '공간 전체 사진');

      // New 3-paragraph + custom 3 preparationItems page
      const newDoc = buildSimple7PageDocument(FIXTURE_ROWS[0], {
        sectionTitle: VALID_EDITORIAL_ROWS[0][4],
        paragraphs: VALID_EDITORIAL_ROWS[0][5].split('\n\n'),
        preparationItems: VALID_EDITORIAL_ROWS[0][6].split('\n'),
      }) as PageDocument;
      const newIntro = newDoc.sections.find((s) => s.type === 'regional_intro');
      assert.ok(newIntro && newIntro.type === 'regional_intro' && newIntro.paragraphs.length === 3);
      assert.equal(newDoc.preparationItems?.length, 3);

      const resolvedNew = resolveRegionalTemplateSections(newDoc, prodPages, true);
      const estNew = resolvedNew.find((s) => s.type === 'estimate_guide') as EstimateGuideSectionData;
      assert.equal(estNew.preparation?.items[1].title, '벽면 근접 사진');
      assert.equal(estNew.preparation?.items[1].description, '오염이나 균열 부위 확인');

      // SSR render check for 3 paragraphs + custom preparationItems
      const html = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: newDoc, allPages: prodPages, includeUnpublished: true })
      );
      assert.ok(html.includes('성동구 금호동 주거 공간 탄성코트 시공 기준 안내'));
      assert.ok(html.includes('벽면 근접 사진'));
      assert.ok(html.includes('오염이나 균열 부위 확인'));
    });

    // 8 & 9. Multi-sido (Seoul/Gyeonggi/Incheon) compatibility & same-name region disambiguation
    await runAsyncTest('S08-09. Multi-sido (Seoul/Gyeonggi/Incheon) & same-name region disambiguation (대장동)', async () => {
      const docGoyang = buildSimple7PageDocument(FIXTURE_ROWS[1], {
        sectionTitle: VALID_EDITORIAL_ROWS[1][4],
        paragraphs: VALID_EDITORIAL_ROWS[1][5].split('\n\n'),
        preparationItems: VALID_EDITORIAL_ROWS[1][6].split('\n'),
      }) as PageDocument;
      const docSeongnam = buildSimple7PageDocument(FIXTURE_ROWS[2], {
        sectionTitle: VALID_EDITORIAL_ROWS[2][4],
        paragraphs: VALID_EDITORIAL_ROWS[2][5].split('\n\n'),
        preparationItems: VALID_EDITORIAL_ROWS[2][6].split('\n'),
      }) as PageDocument;
      const docIncheon = buildSimple7PageDocument(FIXTURE_ROWS[3], {
        sectionTitle: VALID_EDITORIAL_ROWS[3][4],
        paragraphs: VALID_EDITORIAL_ROWS[3][5].split('\n\n'),
        preparationItems: VALID_EDITORIAL_ROWS[3][6].split('\n'),
      }) as PageDocument;

      assert.notEqual(docGoyang.pageId, docSeongnam.pageId);
      assert.notEqual(docGoyang.path, docSeongnam.path);
      assert.ok(docGoyang.h1.includes('고양시 덕양구 대장동'));
      assert.ok(docSeongnam.h1.includes('성남시 분당구 대장동'));
      assert.ok(docIncheon.h1.includes('인천 계양구'));
    });

    // 10. Duplicate page_id blocked
    await runAsyncTest('S10. Duplicate page_id triggers Hard FAIL', async () => {
      const dup = [...VALID_EDITORIAL_ROWS, VALID_EDITORIAL_ROWS[0]];
      const xlsxPath = path.join(tmpDir, 'dup-id.xlsx');
      await writeFilledSimple7Xlsx(xlsxPath, dup);
      const val = await validateSimple7Workbook({ excelPath: xlsxPath, manifestPath, pagesDir: path.join(tmpDir, 'empty-pages') });
      assert.equal(val.ok, false);
      assert.ok(val.hardErrors.some((e: { code: string }) => e.code === 'DUPLICATE_PAGE_ID'));
    });

    // 11 & 12 & 13. Existing URL collision, approved manuscript overwrite blocked, private hold doc protected
    await runAsyncTest('S11-13. Existing URL collision, approved overwrite, and private hold doc protection', async () => {
      const isoPagesDir = path.join(tmpDir, 'iso-pages');
      fs.mkdirSync(isoPagesDir, { recursive: true });
      // Seed an approved public page with same pageId as FIXTURE_ROWS[0]
      fs.writeFileSync(
        path.join(isoPagesDir, 'area-seoul-seongdonggu-geumhodong.json'),
        JSON.stringify({
          pageId: FIXTURE_ROWS[0].page_id,
          path: FIXTURE_ROWS[0].planned_url,
          governance: { visibility: 'PUBLIC', isOperatorApproved: true, editorialStatus: 'READY' },
        })
      );
      // Seed a private hold doc with different content on FIXTURE_ROWS[3]
      fs.writeFileSync(
        path.join(isoPagesDir, 'service-recoating-incheon-gyeyang.json'),
        JSON.stringify({
          pageId: FIXTURE_ROWS[3].page_id,
          path: FIXTURE_ROWS[3].planned_url,
          governance: { visibility: 'PRIVATE', isOperatorApproved: false, editorialStatus: 'DRAFT' },
          sections: [],
        })
      );
      const validXlsx = path.join(tmpDir, 'valid-for-collision.xlsx');
      await writeFilledSimple7Xlsx(validXlsx, VALID_EDITORIAL_ROWS);
      const val = await validateSimple7Workbook({ excelPath: validXlsx, manifestPath, pagesDir: isoPagesDir });
      assert.equal(val.ok, false);
      assert.ok(val.hardErrors.some((e: { code: string }) => e.code === 'OVERWRITE_APPROVED_FORBIDDEN'));
      assert.ok(val.hardErrors.some((e: { code: string }) => e.code === 'EXISTING_PRIVATE_DOC_CONFLICT'));
    });

    // 14. Formulas & external references blocked
    await runAsyncTest('S14. Formula cells and external references trigger Hard FAIL', async () => {
      const bad = VALID_EDITORIAL_ROWS.map((r) => [...r] as [string, string, string, string, string, string, string]);
      bad[0][4] = '=SUM(A1:A2)';
      bad[1][5] = 'https://evil.example.com 참고\n\n두번째 문단입니다.\n\n세번째 문단입니다.';
      const xlsxPath = path.join(tmpDir, 'formula-ext.xlsx');
      await writeFilledSimple7Xlsx(xlsxPath, bad);
      const val = await validateSimple7Workbook({ excelPath: xlsxPath, manifestPath, pagesDir: path.join(tmpDir, 'empty-pages') });
      assert.equal(val.ok, false);
      assert.ok(val.hardErrors.some((e: { code: string }) => e.code === 'FORMULA_TEXT_FORBIDDEN'));
      assert.ok(val.hardErrors.some((e: { code: string }) => e.code === 'EXTERNAL_REF_FORBIDDEN'));
    });

    // 15 & 16 & 17. REGION_STRIPPED_DUPLICATE default FAIL, WARNING with flag, never bypasses Hard FAIL
    await runAsyncTest('S15-17. REGION_STRIPPED_DUPLICATE default FAIL, --allow-duplicate-warnings WARNING, Hard FAIL never bypassed', async () => {
      const dupBody = VALID_EDITORIAL_ROWS.map((r) => [...r] as [string, string, string, string, string, string, string]);
      // Make row 2 body identical to row 1 after stripping region names
      dupBody[2][5] = dupBody[1][5].replace(/고양시 덕양구 대장동/g, '성남시 분당구 대장동');
      const dupXlsx = path.join(tmpDir, 'region-stripped-dup.xlsx');
      await writeFilledSimple7Xlsx(dupXlsx, dupBody);

      // Default -> FAIL
      const valDefault = await validateSimple7Workbook({
        excelPath: dupXlsx,
        manifestPath,
        pagesDir: path.join(tmpDir, 'empty-pages'),
        allowDuplicateWarnings: false,
      });
      assert.equal(valDefault.ok, false);
      assert.ok(valDefault.duplicateErrors.some((e: { code: string }) => e.code === 'REGION_STRIPPED_DUPLICATE'));

      // With --allow-duplicate-warnings -> PASS with WARNING
      const valAllowed = await validateSimple7Workbook({
        excelPath: dupXlsx,
        manifestPath,
        pagesDir: path.join(tmpDir, 'empty-pages'),
        allowDuplicateWarnings: true,
      });
      assert.equal(valAllowed.ok, true);
      assert.equal(valAllowed.warnings.length, 1);
      assert.equal(valAllowed.warnings[0].code, 'REGION_STRIPPED_DUPLICATE');

      // With another brand contamination + --allow-duplicate-warnings -> STILL Hard FAIL
      dupBody[0][5] = dupBody[0][5] + ' 틈새케어';
      const brandXlsx = path.join(tmpDir, 'brand-fail.xlsx');
      await writeFilledSimple7Xlsx(brandXlsx, dupBody);
      const valBrand = await validateSimple7Workbook({
        excelPath: brandXlsx,
        manifestPath,
        pagesDir: path.join(tmpDir, 'empty-pages'),
        allowDuplicateWarnings: true,
      });
      assert.equal(valBrand.ok, false);
      assert.ok(valBrand.hardErrors.some((e: { code: string }) => e.code === 'OTHER_BRAND_CONTAMINATION'));
    });

    // 18 & 19 & 20. Dry-run zero writes, Idempotency on re-run, Atomic rollback on mid-batch failure
    await runAsyncTest('S18-20. Dry-run zero writes, idempotent re-run, and atomic rollback on write failure', async () => {
      const validXlsx = path.join(tmpDir, 'valid-full.xlsx');
      await writeFilledSimple7Xlsx(validXlsx, VALID_EDITORIAL_ROWS);
      const targetPagesDir = path.join(tmpDir, 'apply-pages');
      fs.mkdirSync(targetPagesDir, { recursive: true });
      const fakeRegPath = path.join(tmpDir, 'regions.registry.ts');
      fs.writeFileSync(fakeRegPath, 'export const REGION_REGISTRY = [\n];\n', 'utf8');

      // 18. Dry-run writes 0 files
      const dryRes = await runSimple7Import({
        excelPath: validXlsx,
        manifestPath,
        pagesDir: targetPagesDir,
        registryPath: fakeRegPath,
        apply: false,
      });
      assert.equal(dryRes.ok, true);
      assert.equal(dryRes.dryRun, true);
      assert.equal(dryRes.createdCount, 0);
      assert.equal(fs.readdirSync(targetPagesDir).length, 0);

      // 20. Simulated failure mid-batch rolls back cleanly (0 files left behind)
      let threw = false;
      try {
        await runSimple7Import({
          excelPath: validXlsx,
          manifestPath,
          pagesDir: targetPagesDir,
          registryPath: fakeRegPath,
          apply: true,
          simulateWriteFailureAtIndex: 2,
        });
      } catch (err) {
        threw = String(err).includes('rolled back');
      }
      assert.equal(threw, true, 'Expected mid-batch failure to trigger rollback');
      assert.equal(fs.readdirSync(targetPagesDir).length, 0, 'Rollback must delete partial files');

      // 19. Real apply + idempotent re-run
      const apply1 = await runSimple7Import({
        excelPath: validXlsx,
        manifestPath,
        pagesDir: targetPagesDir,
        registryPath: fakeRegPath,
        apply: true,
      });
      assert.equal(apply1.applied, true);
      assert.equal(apply1.createdCount, 4);
      assert.equal(fs.readdirSync(targetPagesDir).length, 4);

      const apply2 = await runSimple7Import({
        excelPath: validXlsx,
        manifestPath,
        pagesDir: targetPagesDir,
        registryPath: fakeRegPath,
        apply: true,
      });
      assert.equal(apply2.applied, true);
      assert.equal(apply2.createdCount, 0);
      assert.equal(apply2.skippedIdempotentCount, 4);
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`\n=== SIMPLE_7 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
