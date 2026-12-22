import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';

/**
 * Allcare Elastic Coating V2 — Reusable SIMPLE_7 Batch XLSX Generator & Reference Exporter
 *
 * - Manifest-driven: zero hardcoded districts or batch sizes (supports 498, 500, 501, or any N).
 * - Multi-region: Seoul, Gyeonggi, Incheon, and future metropolitan areas.
 * - Strictly 7-column `CONTENT` sheet:
 *   A: page_id (protected)
 *   B: region_name (protected)
 *   C: service_name (protected)
 *   D: related_keywords (protected)
 *   E: section_title (Gemini)
 *   F: section_body (Gemini)
 *   G: preparation_items (Gemini)
 * - Refuses to overwrite existing output unless `--overwrite` is explicitly passed.
 */

export const SIMPLE7_HEADERS = [
  'page_id',
  'region_name',
  'service_name',
  'related_keywords',
  'section_title',
  'section_body',
  'preparation_items',
];

const VALID_SERVICE_NAMES = new Set([
  '탄성코트 시공',
  '베란다 탄성코트',
  '탄성코트 재시공',
]);

const SHARED_PREP_LINES = [
  '공간 전체 사진: 베란다와 세탁실의 전체 모습',
  '벽면 상세 사진: 오염, 균열, 벗겨짐 등 신경 쓰이는 부분',
  '시공 희망 일정: 입주 예정일 또는 원하시는 시공 일정',
];

export function parseCsvFile(filePath) {
  const txt = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQ = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (inQ) {
      if (ch === '"' && txt[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const headers = rows[0] || [];
  return rows
    .slice(1)
    .filter((r) => r.length === headers.length)
    .map((r) => Object.fromEntries(headers.map((h, idx) => [h, r[idx]])));
}

export function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function loadExistingSiteSets(projectRoot, pagesDirOverride) {
  const pagesDir = pagesDirOverride || path.join(projectRoot, 'content', 'pages');
  const existingPageIds = new Set();
  const existingPaths = new Set();
  const existingPublishedPageIds = new Set();

  if (fs.existsSync(pagesDir)) {
    const files = fs.readdirSync(pagesDir).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
    for (const f of files) {
      const doc = JSON.parse(fs.readFileSync(path.join(pagesDir, f), 'utf8'));
      if (doc.pageId) existingPageIds.add(doc.pageId);
      if (doc.path) existingPaths.add(doc.path);
      if (doc.governance?.visibility === 'PUBLIC' && doc.pageId) {
        existingPublishedPageIds.add(doc.pageId);
      }
    }
  }

  const legacyPath = path.join(projectRoot, 'lib', 'routing', 'legacy-migration.ts');
  const legacyTargets = new Set();
  if (fs.existsSync(legacyPath)) {
    const src = fs.readFileSync(legacyPath, 'utf8');
    for (const m of src.matchAll(/"targetPath":\s*"([^"]+)"/g)) {
      legacyTargets.add(m[1]);
    }
  }

  return { existingPageIds, existingPaths, existingPublishedPageIds, legacyTargets };
}

function styleSimple7Sheet(ws) {
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: 'A1', to: 'G1' };

  const widths = [42, 34, 20, 52, 46, 84, 52];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  const headerRow = ws.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell, colNumber) => {
    const isProtected = colNumber <= 4;
    cell.font = {
      name: 'Malgun Gothic',
      size: 10,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isProtected ? 'FF3F4A38' : 'FF2B5B84' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD0D0D0' } },
      bottom: { style: 'medium', color: { argb: 'FF222222' } },
      left: { style: 'thin', color: { argb: 'FFD0D0D0' } },
      right: { style: 'thin', color: { argb: 'FFD0D0D0' } },
    };
  });
}

function applyRowStyle(row, isReference = false) {
  row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    if (colNumber > 7) return;
    const isProtected = colNumber <= 4;
    cell.font = {
      name: 'Malgun Gothic',
      size: 10,
      color: { argb: isProtected ? 'FF333333' : 'FF111111' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: isProtected ? 'FFF4F3EE' : isReference ? 'FFFAFCFF' : 'FFFFFFFF',
      },
    };
    cell.alignment = {
      vertical: 'top',
      horizontal: 'left',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2DFD7' } },
      bottom: { style: 'thin', color: { argb: 'FFE2DFD7' } },
      left: { style: 'thin', color: { argb: 'FFE2DFD7' } },
      right: { style: 'thin', color: { argb: 'FFE2DFD7' } },
    };
  });
}

/**
 * Generates a SIMPLE_7 production XLSX workbook from a validated manifest CSV.
 * @param {{ manifestPath: string, outputPath: string, projectRoot?: string, pagesDir?: string, overwrite?: boolean }} opts
 */
export async function generateSimple7ProductionXlsx({
  manifestPath,
  outputPath,
  projectRoot = process.cwd(),
  pagesDir = undefined,
  overwrite = false,
}) {
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest not found: ${manifestPath}`);
  }
  if (fs.existsSync(outputPath) && !overwrite) {
    throw new Error(`Output already exists (pass --overwrite to replace): ${outputPath}`);
  }

  const rows = parseCsvFile(manifestPath);
  if (rows.length === 0) {
    throw new Error('Manifest contains 0 data rows.');
  }

  const { existingPageIds, existingPaths, existingPublishedPageIds, legacyTargets } =
    loadExistingSiteSets(projectRoot, pagesDir);

  const seenIds = new Set();
  const seenUrls = new Set();
  const errors = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowNo = i + 2;
    const pageId = (r.page_id || '').trim();
    const regionName = (r.region_name || '').trim();
    const serviceName = (r.service_name || '').trim();
    const relatedKeywords = (r.related_keywords || '').trim();
    const plannedUrl = (r.planned_url || '').trim();

    if (!pageId) errors.push(`Row ${rowNo}: missing page_id`);
    if (!regionName) errors.push(`Row ${rowNo}: missing region_name`);
    if (!VALID_SERVICE_NAMES.has(serviceName)) {
      errors.push(`Row ${rowNo}: invalid service_name "${serviceName}"`);
    }
    if (!relatedKeywords) errors.push(`Row ${rowNo}: missing related_keywords`);

    if (seenIds.has(pageId)) errors.push(`Row ${rowNo}: duplicate page_id "${pageId}"`);
    seenIds.add(pageId);

    if (plannedUrl) {
      if (seenUrls.has(plannedUrl)) errors.push(`Row ${rowNo}: duplicate planned_url "${plannedUrl}"`);
      seenUrls.add(plannedUrl);
      if (existingPaths.has(plannedUrl)) {
        errors.push(`Row ${rowNo}: planned_url collides with existing page "${plannedUrl}"`);
      }
      if (legacyTargets.has(plannedUrl)) {
        errors.push(`Row ${rowNo}: planned_url collides with legacy 301 target "${plannedUrl}"`);
      }
    }

    if (existingPageIds.has(pageId)) {
      errors.push(`Row ${rowNo}: page_id collides with existing PageDocument "${pageId}"`);
    }
    if (existingPublishedPageIds.has(pageId)) {
      errors.push(`Row ${rowNo}: page_id already published "${pageId}"`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Manifest pre-flight validation failed (${errors.length} errors):\n${errors.slice(0, 10).join('\n')}`);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Allcare Elastic Coating SIMPLE_7 Generator';
  wb.created = new Date('2026-12-22T00:00:00Z');
  wb.modified = new Date('2026-12-22T00:00:00Z');

  const ws = wb.addWorksheet('CONTENT');
  ws.addRow(SIMPLE7_HEADERS);
  styleSimple7Sheet(ws);

  const serviceCounts = { A: 0, B: 0, C: 0 };

  for (const r of rows) {
    const dataRow = ws.addRow([
      String(r.page_id).trim(),
      String(r.region_name).trim(),
      String(r.service_name).trim(),
      String(r.related_keywords).trim(),
      '',
      '',
      '',
    ]);
    // Explicitly preserve string cell types for A~D
    for (let c = 1; c <= 4; c++) {
      dataRow.getCell(c).numFmt = '@';
    }
    applyRowStyle(dataRow, false);

    if (r.service_type === 'A' || r.service_name === '탄성코트 시공') serviceCounts.A++;
    else if (r.service_type === 'B' || r.service_name === '베란다 탄성코트') serviceCounts.B++;
    else if (r.service_type === 'C' || r.service_name === '탄성코트 재시공') serviceCounts.C++;
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  await wb.xlsx.writeFile(outputPath);

  return {
    outputPath,
    manifestPath,
    manifestSha256: sha256File(manifestPath),
    outputSha256: sha256File(outputPath),
    rowCount: rows.length,
    columnCount: 7,
    serviceCounts,
  };
}

/**
 * Exports all approved PUBLIC regional manuscripts (802 pages) from content/pages/*.json
 * into a SIMPLE_7-compatible reference XLSX for Gemini style/domain guidance.
 */
export async function generateApprovedReferenceXlsx({
  projectRoot = process.cwd(),
  pagesDir,
  outputPath,
  overwrite = false,
}) {
  if (fs.existsSync(outputPath) && !overwrite) {
    throw new Error(`Reference XLSX already exists (pass --overwrite to replace): ${outputPath}`);
  }

  const resolvedPagesDir = pagesDir || path.join(projectRoot, 'content', 'pages');
  const registryPath = path.join(projectRoot, 'content', 'regions', 'regions.registry.ts');

  const regionFullNameMap = new Map();
  if (fs.existsSync(registryPath)) {
    const regSrc = fs.readFileSync(registryPath, 'utf8');
    const blocks = regSrc.split(/\n  \{\n/).slice(1);
    for (const b of blocks) {
      const rid = (b.match(/regionId:\s*'([^']+)'/) || [])[1];
      const fullName = (b.match(/fullName:\s*'([^']+)'/) || [])[1];
      const name = (b.match(/name:\s*'([^']+)'/) || [])[1];
      if (rid) regionFullNameMap.set(rid, fullName || name || rid);
    }
  }

  const files = fs
    .readdirSync(resolvedPagesDir)
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .sort();

  const SIDO_IDS = new Set(['seoul', 'gyeonggi', 'incheon']);
  const exported = [];
  let metroHubCount = 0;
  let regionalDetailCount = 0;

  for (const f of files) {
    const doc = JSON.parse(fs.readFileSync(path.join(resolvedPagesDir, f), 'utf8'));
    if (doc.pageType !== 'AREA' && doc.pageType !== 'SERVICE_AREA') continue;
    if (
      doc.governance?.visibility !== 'PUBLIC' ||
      doc.governance?.editorialStatus !== 'READY' ||
      !doc.governance?.isOperatorApproved
    ) {
      continue;
    }

    const intro = (doc.sections || []).find((s) => s.type === 'regional_intro');
    if (!intro || !intro.heading || !Array.isArray(intro.paragraphs) || intro.paragraphs.length === 0) {
      continue;
    }

    const isMetro = SIDO_IDS.has(doc.regionId || '');
    if (isMetro) metroHubCount++;
    else regionalDetailCount++;

    const serviceName =
      doc.pageType === 'AREA'
        ? '탄성코트 시공'
        : doc.serviceIds?.[0] === 'balcony'
          ? '베란다 탄성코트'
          : '탄성코트 재시공';

    const regionName = regionFullNameMap.get(doc.regionId) || doc.regionId || '';
    const relatedKeywords = Array.isArray(doc.relatedKeywords) ? doc.relatedKeywords.join(', ') : '';
    const sectionTitle = String(intro.heading);
    const sectionBody = intro.paragraphs.join('\n\n');
    const prepItems =
      Array.isArray(doc.preparationItems) && doc.preparationItems.length === 3
        ? doc.preparationItems.join('\n')
        : SHARED_PREP_LINES.join('\n');

    exported.push({
      page_id: doc.pageId,
      region_name: regionName,
      service_name: serviceName,
      related_keywords: relatedKeywords,
      section_title: sectionTitle,
      section_body: sectionBody,
      preparation_items: prepItems,
      isMetro,
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Allcare Elastic Coating SIMPLE_7 Reference Exporter';
  wb.created = new Date('2026-12-22T00:00:00Z');
  wb.modified = new Date('2026-12-22T00:00:00Z');

  const ws = wb.addWorksheet('CONTENT');
  ws.addRow(SIMPLE7_HEADERS);
  styleSimple7Sheet(ws);

  for (const r of exported) {
    const dataRow = ws.addRow([
      r.page_id,
      r.region_name,
      r.service_name,
      r.related_keywords,
      r.section_title,
      r.section_body,
      r.preparation_items,
    ]);
    for (let c = 1; c <= 4; c++) {
      dataRow.getCell(c).numFmt = '@';
    }
    applyRowStyle(dataRow, true);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  await wb.xlsx.writeFile(outputPath);

  return {
    outputPath,
    outputSha256: sha256File(outputPath),
    totalExported: exported.length,
    metroHubCount,
    regionalDetailCount,
  };
}

// CLI entrypoint
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const getArg = (name) => {
    const pfx = `--${name}=`;
    const found = process.argv.find((a) => a.startsWith(pfx));
    return found ? found.slice(pfx.length) : null;
  };
  const overwrite = process.argv.includes('--overwrite');
  const manifestPath = getArg('manifest');
  const outPath = getArg('out');
  const refOutPath = getArg('export-reference');

  (async () => {
    if (manifestPath && outPath) {
      const res = await generateSimple7ProductionXlsx({
        manifestPath: path.resolve(manifestPath),
        outputPath: path.resolve(outPath),
        projectRoot: process.cwd(),
        overwrite,
      });
      console.log('[SIMPLE_7 PRODUCTION XLSX GENERATED]', JSON.stringify(res, null, 2));
    }
    if (refOutPath) {
      const res = await generateApprovedReferenceXlsx({
        projectRoot: process.cwd(),
        outputPath: path.resolve(refOutPath),
        overwrite,
      });
      console.log('[SIMPLE_7 REFERENCE XLSX GENERATED]', JSON.stringify(res, null, 2));
    }
    if (!manifestPath && !refOutPath) {
      console.log(
        'Usage:\n' +
          '  node scripts/generate-simple7-batch.mjs --manifest=<csv> --out=<xlsx> [--overwrite]\n' +
          '  node scripts/generate-simple7-batch.mjs --export-reference=<xlsx> [--overwrite]'
      );
    }
  })().catch((err) => {
    console.error('[ERROR]', err.message);
    process.exit(1);
  });
}
