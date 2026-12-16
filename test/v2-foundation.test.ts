import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { SITE_CONFIG_V2, OFFICIAL_SITE_ORIGIN, resolveProductionOrigin } from '../content/site/site.config';
import { MEDIA_REGISTRY } from '../content/media/media.registry';
import { SERVICE_REGISTRY } from '../content/services/services.registry';
import { REGION_REGISTRY } from '../content/regions/regions.registry';
import { CASE_REGISTRY } from '../content/cases/cases.registry';
import { CaseRecord, PageDocument } from '../lib/types/v2';
import { loadAllPages, getPageByPath } from '../lib/content/page-registry';
import { buildCanonicalUrl, isValidV2Path } from '../lib/routing/url-engine';
import { getHeaderNavLinks, getServiceCards, buildBreadcrumbs } from '../lib/routing/link-engine';
import { resolveCasesForPage, isCasePublishable } from '../lib/content/case-engine';
import { buildPageMetadata } from '../lib/seo/meta-engine';
import { buildPageJsonLd } from '../lib/seo/schema-engine';
import { evaluatePageIndexing, generateSitemapXml, generateRobotsTxt } from '../lib/seo/indexing-engine';
import { validateV2Site } from '../lib/validation/validator';
import { V2SectionRenderer } from '../components/v2/sections/V2SectionRenderer';

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    failed++;
  }
}

console.log('=== ALLCARETAN V2.0 FOUNDATION QA SUITE ===\n');

const prodPages = loadAllPages();

// Check 02: Real content registry validation
runTest('02. Real content/pages/*.json loads and passes build validation', () => {
  assert.ok(prodPages.length >= 6, `Expected >=6 foundation pages, got ${prodPages.length}`);
  const report = validateV2Site({ pages: prodPages });
  assert.equal(report.isValidForBuild, true, `Build validation failed: ${JSON.stringify(report.errors)}`);
  assert.equal(report.errors.length, 0);
  // All initial foundation pages remain DRAFT/PRIVATE until operator approval
  assert.equal(report.publicPages, 0);
  assert.equal(report.sitemapEligiblePages, 0);
});

// Check 03: Duplicate Page ID detection
runTest('03. Duplicate Page ID is detected by validator', () => {
  const dupPages: PageDocument[] = [
    prodPages[0],
    { ...prodPages[1], pageId: prodPages[0].pageId },
  ];
  const report = validateV2Site({ pages: dupPages, checkDiskFiles: false });
  assert.equal(report.isValidForBuild, false);
  assert.ok(report.errors.some((e) => e.code === 'DUPLICATE_PAGE_ID'));
});

// Check 04: Duplicate URL path detection
runTest('04. Duplicate canonical path is detected by validator', () => {
  const dupPages: PageDocument[] = [
    prodPages[0],
    { ...prodPages[1], path: prodPages[0].path },
  ];
  const report = validateV2Site({ pages: dupPages, checkDiskFiles: false });
  assert.equal(report.isValidForBuild, false);
  assert.ok(report.errors.some((e) => e.code === 'DUPLICATE_PATH'));
});

// Check 05: Invalid path / content structure detection
runTest('05. Invalid path format and missing structural fields are detected', () => {
  assert.equal(isValidV2Path('/services/balcony'), true);
  assert.equal(isValidV2Path('/services/balcony/seoul-geumcheon'), true);
  assert.equal(isValidV2Path('/Services/INVALID_PATH'), false);
  const badPage: PageDocument = {
    ...prodPages[0],
    pageId: 'bad-page',
    path: '/Invalid_Path',
    h1: '',
  };
  const report = validateV2Site({ pages: [badPage], checkDiskFiles: false });
  assert.equal(report.isValidForBuild, false);
  assert.ok(report.errors.some((e) => e.code === 'INVALID_PATH_FORMAT'));
  assert.ok(report.errors.some((e) => e.code === 'INVALID_PAGE_STRUCTURE'));
});

// Check 06: Unregistered URL returns null (404) & PRIVATE home blocked in production mode
runTest('06. Unregistered URL and PRIVATE Home return null in production mode (triggers 404)', () => {
  const found = getPageByPath('/areas/non-existent-region', {
    pages: prodPages,
    includeUnpublished: true,
  });
  assert.equal(found, null);

  // Section 16 fix verification: PRIVATE home.json MUST NOT leak in production mode
  const prodHome = getPageByPath('/', { pages: prodPages, includeUnpublished: false });
  assert.equal(prodHome, null, 'PRIVATE home.json must return null in production mode');

  const previewHome = getPageByPath('/', { pages: prodPages, includeUnpublished: true });
  assert.ok(previewHome, 'PRIVATE home.json must be accessible in local preview mode');
});

// Check 16b: Renewed V2 Main Page modules (Full-width Hero, Portfolio Service Cards, Showcase Before/After, Bento Grid, Split FAQ, hidden unapproved cases)
runTest('16b. Renewed Main Page modules render in SSR HTML and strictly hide unapproved cases', () => {
  const home = prodPages.find((p) => p.path === '/')!;
  const previewHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, {
      page: home,
      allPages: prodPages,
      includeUnpublished: true,
    })
  );
  assert.ok(previewHtml.includes('공간의 변화는'), 'Full-width Hero H1 must render in SSR HTML');
  assert.ok(previewHtml.includes('사진으로 확인하는 공간의 변화'), 'Before/After Showcase must render in SSR HTML');
  assert.ok(previewHtml.includes('완성도는 바탕면에서 시작됩니다.'), 'Bento Grid must render in SSR HTML');
  assert.ok(previewHtml.includes('<details'), 'Split FAQ accordion must render in SSR HTML');
  assert.ok(!previewHtml.includes('href="/cases/case-0001"'), 'Unapproved cases must be hidden on renewed Home');

  const prodHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, {
      page: home,
      allPages: prodPages,
      includeUnpublished: false,
    })
  );
  assert.ok(!prodHtml.includes('href="/cases/case-0001"'), 'Unapproved cases must be hidden in production');
});

// Check 08 & 09: Title, Description, Production-locked Canonical
runTest('08-09. Meta Engine outputs Title, Description, and production-locked Canonical', () => {
  assert.equal(resolveProductionOrigin('http://localhost:3000'), OFFICIAL_SITE_ORIGIN);
  assert.equal(resolveProductionOrigin('https://preview.vercel.app'), OFFICIAL_SITE_ORIGIN);
  assert.equal(buildCanonicalUrl('/services/balcony'), 'https://www.allcaretan.co.kr/services/balcony');

  const balcony = prodPages.find((p) => p.path === '/services/balcony')!;
  const meta = buildPageMetadata(balcony);
  assert.equal(meta.title, balcony.seo.title);
  assert.equal(meta.description, balcony.seo.description);
  assert.equal(meta.alternates?.canonical, 'https://www.allcaretan.co.kr/services/balcony');
});

// Check 10 & 11: Publication state vs Index policy separation + Sitemap eligibility
runTest('10-11. Publication state separation & Sitemap eligibility', () => {
  const base = prodPages.find((p) => p.path === '/services/balcony')!;
  const publicAllow: PageDocument = {
    ...base,
    governance: {
      editorialStatus: 'READY',
      visibility: 'PUBLIC',
      indexPolicy: 'ALLOW',
      contentUpdatedAt: '2026-12-16',
      reviewStatus: 'APPROVED',
      isOperatorApproved: true,
    },
  };
  const publicNoindex: PageDocument = {
    ...publicAllow,
    pageId: 'public-noindex',
    path: '/services/noindex-test',
    governance: { ...publicAllow.governance, indexPolicy: 'NOINDEX' },
  };

  const evalAllow = evaluatePageIndexing(publicAllow);
  assert.equal(evalAllow.isPublic, true);
  assert.equal(evalAllow.isIndexable, true);
  assert.equal(evalAllow.isSitemapEligible, true);
  assert.deepEqual(evalAllow.robotsDirective, { index: true, follow: true });

  const evalNoindex = evaluatePageIndexing(publicNoindex);
  assert.equal(evalNoindex.isPublic, true);
  assert.equal(evalNoindex.isIndexable, false);
  assert.equal(evalNoindex.isSitemapEligible, false);
  assert.deepEqual(evalNoindex.robotsDirective, { index: false, follow: true });

  const xml = generateSitemapXml([publicAllow, publicNoindex, base]);
  assert.ok(xml.includes('<loc>https://www.allcaretan.co.kr/services/balcony</loc>'));
  assert.ok(xml.includes('<lastmod>2026-12-16</lastmod>'));
  assert.ok(!xml.includes('noindex-test'));
});

// Check 12 & 13: DRAFT documents excluded from Sitemap and production Menu
runTest('12-13. DRAFT documents are excluded from Sitemap and production Header navigation', () => {
  const xml = generateSitemapXml(prodPages);
  assert.ok(!xml.includes('<url>'), 'All current DRAFT pages must be excluded from production Sitemap');

  const prodNav = getHeaderNavLinks(prodPages, false);
  assert.equal(prodNav.length, 0, 'Production menu must exclude DRAFT/PRIVATE pages');

  const previewNav = getHeaderNavLinks(prodPages, true);
  assert.ok(previewNav.length >= 3, 'Local preview menu should display draft navigation items');
});

// Check 14 & 15: Non-existent image & case references detected
runTest('14-15. Non-existent imageId and caseId references are detected', () => {
  const brokenPage: PageDocument = {
    ...prodPages[0],
    pageId: 'broken-ref-page',
    path: '/broken-ref-test',
    seo: { ...prodPages[0].seo, ogImageId: 'missing-img-999' },
    relatedCaseIds: ['missing-case-999'],
  };
  const report = validateV2Site({ pages: [brokenPage], checkDiskFiles: false });
  assert.equal(report.isValidForBuild, false);
  assert.ok(report.errors.some((e) => e.code === 'UNKNOWN_IMAGE_REF'));
  assert.ok(report.errors.some((e) => e.code === 'UNKNOWN_CASE_REF'));
});

// Check 16: Image-based Service Cards render real HTML <a href><img src alt><h3>
runTest('16. Service Cards render real HTML <a href><img src alt><h3> without JS-only dependency', () => {
  const home = prodPages.find((p) => p.path === '/')!;
  const html = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, {
      page: home,
      allPages: prodPages,
      includeUnpublished: true,
    })
  );
  assert.ok(html.includes('<a href="/services/balcony"'), 'Missing real <a href="/services/balcony">');
  assert.ok(html.includes('<a href="/services/recoating"'), 'Missing real <a href="/services/recoating">');
  assert.ok(html.includes('<img src="/images/allcare/web/ba-02-after.jpg"'), 'Missing clean completed balcony service card <img>');
  assert.ok(html.includes('<img src="/images/allcare/web/wall-check-bg.jpg"'), 'Missing recoating prep service card <img>');
  assert.ok(html.includes('<h3'), 'Missing service card <h3> heading');
  assert.ok(html.includes('베란다 탄성코트'));
  assert.ok(html.includes('탄성코트 재시공'));
});

// Check 16c: Core Service Pages differentiation, independent SEO, hierarchical menu & cross-links (STEP 08-04-03)
runTest('16c. Balcony & Recoating pages have distinct H1/Title/Description/Sections, cross-links, and hierarchical menu', () => {
  const balcony = prodPages.find((p) => p.path === '/services/balcony')!;
  const recoating = prodPages.find((p) => p.path === '/services/recoating')!;

  assert.notEqual(balcony.h1, recoating.h1);
  assert.notEqual(balcony.seo.title, recoating.seo.title);
  assert.notEqual(balcony.seo.description, recoating.seo.description);
  assert.notEqual(balcony.seo.ogImageId, recoating.seo.ogImageId);

  const balconyHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: balcony, allPages: prodPages, includeUnpublished: true })
  );
  const recoatingHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: recoating, allPages: prodPages, includeUnpublished: true })
  );

  // Cross-service contextual HTML links
  assert.ok(balconyHtml.includes('href="/services/recoating"'), 'Balcony page must link to Recoating service');
  assert.ok(recoatingHtml.includes('href="/services/balcony"'), 'Recoating page must link to Balcony service');

  // Hierarchical menu check in preview mode
  const previewNav = getHeaderNavLinks(prodPages, true);
  const servicesMenu = previewNav.find((item) => item.href === '/services');
  assert.ok(servicesMenu, 'Hierarchical menu must include /services top-level item');
  assert.equal(servicesMenu.label, '시공서비스');
  assert.equal(servicesMenu.children?.length, 2, '시공서비스 must contain 2 child services');
  assert.equal(servicesMenu.children?.[0].href, '/services/balcony');
  assert.equal(servicesMenu.children?.[1].href, '/services/recoating');
});

// Check 17: JSON-LD parses cleanly and references verified logo (no 404 logo-allcare.png)
runTest('17. JSON-LD parses cleanly and references verified Media Registry logo', () => {
  for (const page of prodPages) {
    const crumbs = buildBreadcrumbs(page, prodPages, true);
    const jsonLd = buildPageJsonLd({ page, breadcrumbs: crumbs });
    const serialized = JSON.stringify(jsonLd);
    const reparsed = JSON.parse(serialized);
    assert.ok(Array.isArray(reparsed) && reparsed.length >= 1);
    assert.ok(!serialized.includes('logo-allcare.png'), 'Legacy broken logo path must not appear');
  }
});

// Check 18 & 19: Protected contact info & search verification tokens preserved
runTest('18-19. Preserved real Phone, Kakao, Business Info, and Naver/Google verification', () => {
  assert.equal(SITE_CONFIG_V2.siteOrigin, 'https://www.allcaretan.co.kr');
  assert.equal(SITE_CONFIG_V2.phone, '010-8492-6900');
  assert.equal(SITE_CONFIG_V2.phoneHref, 'tel:01084926900');
  assert.equal(SITE_CONFIG_V2.kakaoConsultUrl, 'https://pf.kakao.com/_UjxcFX');
  assert.equal(SITE_CONFIG_V2.businessNumber, '405-15-02677');
  assert.equal(SITE_CONFIG_V2.representativeName, '김재현');
  assert.equal(SITE_CONFIG_V2.naverSiteVerification, '5be6e2d1aa00ee4b34febe66bb5f81e88a8600bd');
  assert.equal(SITE_CONFIG_V2.googleSiteVerification, 'RKerf65zCuMWDWW0v_NeoSYk_fqyqfj1Zoda-6rWsFU');
  assert.equal(CASE_REGISTRY.length, 3, 'Expected 3 draft blog-derived cases in CASE_REGISTRY');
  assert.equal(CASE_REGISTRY.filter(isCasePublishable).length, 0, 'Zero unapproved cases may be publishable in production');
  assert.ok(generateRobotsTxt({ isPreviewEnv: false }).includes('Sitemap: https://www.allcaretan.co.kr/sitemap.xml'));
  assert.ok(generateRobotsTxt({ isPreviewEnv: true }).includes('Disallow: /'));
});

// Check 20-26: STEP 08-04-04 Case System QA (duplicate ID/sourcePostId, 4-tier region matching, unapproved blocking, gallery/summary)
runTest('20-26. Case System QA: duplicate sourcePostId, unverified region blocking, 4-tier matching, unapproved hiding, gallery/summary', () => {
  // 1. Duplicate caseId & duplicate sourcePostId detection
  const dupCaseReport = validateV2Site({
    pages: prodPages,
    cases: [
      CASE_REGISTRY[0],
      { ...CASE_REGISTRY[1], caseId: CASE_REGISTRY[0].caseId },
      { ...CASE_REGISTRY[2], sourcePostId: CASE_REGISTRY[0].sourcePostId },
    ],
    checkDiskFiles: false,
  });
  assert.equal(dupCaseReport.isValidForBuild, false);
  assert.ok(dupCaseReport.errors.some((e) => e.code === 'DUPLICATE_CASE_ID'));
  assert.ok(dupCaseReport.errors.some((e) => e.code === 'DUPLICATE_SOURCE_POST_ID'));

  // 2. Unapproved cases strictly hidden in production mode
  assert.equal(resolveCasesForPage({ serviceIds: ['balcony'], includeUnpublished: false }).length, 0);
  assert.equal(resolveCasesForPage({ serviceIds: ['recoating'], includeUnpublished: false }).length, 0);
  assert.equal(getPageByPath('/cases', { pages: prodPages, includeUnpublished: false }), null);
  assert.equal(getPageByPath('/cases/case-0001', { pages: prodPages, includeUnpublished: false }), null);

  // 3. Service mapping in preview mode: case-0001 -> recoating+balcony, case-0002 & case-0003 -> balcony ONLY
  const recoatingPreview = resolveCasesForPage({ serviceIds: ['recoating'], includeUnpublished: true });
  assert.deepEqual(recoatingPreview.map((r) => r.record.caseId), ['case-0001']);
  const balconyPreview = resolveCasesForPage({ serviceIds: ['balcony'], includeUnpublished: true });
  assert.deepEqual(balconyPreview.map((r) => r.record.caseId), ['case-0001', 'case-0002', 'case-0003']);

  // 4. Unverified-region cases strictly blocked from regional matching
  assert.equal(
    resolveCasesForPage({ regionId: 'seoul-geumcheon', includeUnpublished: true }).length,
    0,
    'Unverified-region case must NEVER match a region page'
  );

  // 5. 4-tier matching (EXACT / WITHIN_REGION / RELATED / NONE) on isolated verified synthetic case
  const verifiedGeumcheonCase: CaseRecord = {
    ...CASE_REGISTRY[0],
    caseId: 'case-verified-syn-01',
    regionVerificationStatus: 'VERIFIED',
    confirmedRegionId: 'seoul-geumcheon',
    confirmedRegionLabel: '서울 금천구',
    contentVerified: true,
    imagesApproved: true,
    publication: {
      editorialStatus: 'READY',
      visibility: 'PUBLIC',
      indexPolicy: 'ALLOW',
      isOperatorApproved: true,
      contentUpdatedAt: '2026-12-16',
    },
  };
  const exactRes = resolveCasesForPage({ regionId: 'seoul-geumcheon', serviceIds: ['recoating'], cases: [verifiedGeumcheonCase] });
  assert.equal(exactRes[0]?.matchType, 'EXACT');
  const withinRes = resolveCasesForPage({ regionId: 'seoul', serviceIds: ['recoating'], cases: [verifiedGeumcheonCase] });
  assert.equal(withinRes[0]?.matchType, 'WITHIN_REGION');
  const relatedRes = resolveCasesForPage({ regionId: 'seoul-guro', serviceIds: ['recoating'], allowAdjacentRegionFallback: true, cases: [verifiedGeumcheonCase] });
  assert.equal(relatedRes[0]?.matchType, 'RELATED');
  assert.equal(relatedRes[0]?.displayRegionBadge, '서울 금천구');
  const noneRes = resolveCasesForPage({ regionId: 'incheon-namdong', serviceIds: ['balcony'], allowAdjacentRegionFallback: false, cases: [verifiedGeumcheonCase] });
  assert.equal(noneRes.length, 0);

  // 6. Case detail SSR renders case_summary & gallery pending notice + menu has /cases in preview
  const case01Page = prodPages.find((p) => p.path === '/cases/case-0001')!;
  const caseHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: case01Page, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(caseHtml.includes('현장 개요'));
  assert.ok(caseHtml.includes('현장 사진 사용 승인 대기 중'));

  const previewNav = getHeaderNavLinks(prodPages, true);
  assert.ok(previewNav.some((n) => n.href === '/cases' && n.label === '시공사례'));
});

runTest('20. Publication consistency (CaseRecord vs PageDocument) & OPERATOR_SOURCE support', () => {
  const mismatchedCase: CaseRecord = {
    ...CASE_REGISTRY[0],
    publication: {
      ...CASE_REGISTRY[0].publication,
      visibility: 'PUBLIC',
      indexPolicy: 'ALLOW',
      editorialStatus: 'READY',
      isOperatorApproved: true,
    },
    contentVerified: true,
    imagesApproved: true,
  };
  const mismatchReport = validateV2Site({
    pages: prodPages,
    cases: [mismatchedCase],
    checkDiskFiles: false,
  });
  assert.ok(
    mismatchReport.errors.some((e) => e.code === 'CASE_PAGE_PUBLICATION_MISMATCH'),
    'Mismatch between CaseRecord.publication and PageDocument.governance must be rejected'
  );

  const operatorSourceCase: CaseRecord = {
    ...CASE_REGISTRY[0],
    caseId: 'case-operator-test',
    pageId: undefined,
    sourceType: 'OPERATOR_SOURCE',
    sourcePostId: null,
    sourceUrl: null,
  };
  const opReport = validateV2Site({
    pages: prodPages,
    cases: [...CASE_REGISTRY, operatorSourceCase],
    checkDiskFiles: false,
  });
  assert.equal(opReport.isValidForBuild, true, 'OPERATOR_SOURCE case without sourcePostId must validate cleanly');
});

runTest('21. Regional Pilot QA (/areas & /areas/incheon-gyeyang): Routing, Meta, Schema, Links, Case Matching, Prod 404', () => {
  // 1. Preview resolution vs Production 404
  const gyeyangPreview = getPageByPath('/areas/incheon-gyeyang', { pages: prodPages, includeUnpublished: true });
  const areasPreview = getPageByPath('/areas', { pages: prodPages, includeUnpublished: true });
  assert.ok(gyeyangPreview, '/areas/incheon-gyeyang must resolve in preview mode');
  assert.ok(areasPreview, '/areas must resolve in preview mode');
  assert.equal(getPageByPath('/areas/incheon-gyeyang', { pages: prodPages, includeUnpublished: false }), null, 'PRIVATE regional page must 404 in prod');
  assert.equal(getPageByPath('/areas', { pages: prodPages, includeUnpublished: false }), null, 'PRIVATE areas hub must 404 in prod');
  assert.equal(getPageByPath('/areas/incheon-unknown', { pages: prodPages, includeUnpublished: true }), null, 'Unregistered regional URL must 404');

  // 2. Independent Title, Description, Canonical, Robots Meta
  const meta = buildPageMetadata(gyeyangPreview);
  assert.ok(String(meta.title).includes('계양구'));
  assert.ok(String(meta.description).includes('계양구'));
  assert.equal(meta.alternates?.canonical, 'https://www.allcaretan.co.kr/areas/incheon-gyeyang');
  assert.deepEqual(meta.robots, { index: false, follow: false });

  // 3. JSON-LD WebPage + BreadcrumbList + Service(areaServed: 인천광역시 계양구)
  const crumbs = buildBreadcrumbs(gyeyangPreview, prodPages, true);
  const jsonLd = buildPageJsonLd({ page: gyeyangPreview, breadcrumbs: crumbs });
  const serviceNode = jsonLd.find((n) => n['@type'] === 'Service') as Record<string, unknown> | undefined;
  assert.ok(serviceNode, 'Regional page must emit Service JSON-LD');
  const areaServed = serviceNode?.areaServed as Record<string, unknown> | undefined;
  assert.equal(areaServed?.name, '인천광역시 계양구');

  // 4. Case Engine blocks unverified cases on Gyeyang page in prod
  const gyeyangProdCases = resolveCasesForPage({
    regionId: 'incheon-gyeyang',
    serviceIds: ['balcony', 'recoating'],
    includeUnpublished: false,
  });
  assert.equal(gyeyangProdCases.length, 0, 'Unverified/unapproved cases must never appear on Gyeyang prod page');

  // 5. SSR HTML & Internal Links (preview vs prod)
  const gyeyangHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: gyeyangPreview, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(gyeyangHtml.includes('인천 계양구 탄성코트'));
  assert.ok(gyeyangHtml.includes('href="/services/balcony"'));
  assert.ok(gyeyangHtml.includes('href="/services/recoating"'));
  assert.ok(gyeyangHtml.includes('인천 계양구 특정 현장 사진'));
  assert.ok(gyeyangHtml.includes('/images/allcare/web/consultation-work-bg.jpg'), 'Gyeyang CTA background photo must remain protected');
  assert.ok(!gyeyangHtml.includes('미승인 초안'), 'Unapproved cases must remain hidden on renewed Gyeyang page');

  const areasHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: areasPreview, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(areasHtml.includes('href="/areas/incheon-gyeyang"'));
  assert.ok(areasHtml.includes('인천광역시'), 'Areas directory must group registered regions by metropolitan area');
  assert.ok(areasHtml.includes('/images/allcare/web/consultation-work-bg.jpg'), 'Areas CTA background photo must remain protected');

  const balconyPage = prodPages.find((p) => p.path === '/services/balcony')!;
  const balconyPreviewHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: balconyPage, allPages: prodPages, includeUnpublished: true })
  );
  const balconyProdHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: balconyPage, allPages: prodPages, includeUnpublished: false })
  );
  assert.ok(balconyPreviewHtml.includes('href="/areas/incheon-gyeyang"'), 'Balcony preview must link to Gyeyang page');
  assert.ok(!balconyProdHtml.includes('href="/areas/incheon-gyeyang"'), 'Balcony prod must NOT link to PRIVATE Gyeyang page');

  // 6. Preview header nav includes 시공지역 (/areas) and production Sitemap stays 0
  const previewNav = getHeaderNavLinks(prodPages, true);
  assert.ok(previewNav.some((n) => n.href === '/areas' && n.label === '시공지역'));
  const sitemapXml = generateSitemapXml(prodPages);
  assert.ok(!sitemapXml.includes('<url>'), 'Production Sitemap must remain 0 while all pages are DRAFT/PRIVATE');
});

// ============================================================================
// SECTION 23: VERIFICATIONS A, B, C, D (ISOLATED TEMP DIR — ZERO PROD MUTATION)
// ============================================================================

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'allcare-v2-test-'));

try {
  // Seed temp dir with copies of foundation pages
  for (const f of fs.readdirSync(path.join(process.cwd(), 'content', 'pages'))) {
    if (f.endsWith('.json')) {
      fs.copyFileSync(
        path.join(process.cwd(), 'content', 'pages', f),
        path.join(tmpDir, f)
      );
    }
  }

  // Verification A: Add new regional page JSON without touching any common code
  runTest('Verification A: Adding a new page JSON auto-registers in Page Registry, Routing, Meta, Schema', () => {
    const newRegionPage: PageDocument = {
      pageId: 'page-area-seoul-geumcheon',
      pageType: 'AREA',
      path: '/areas/seoul-geumcheon',
      primaryKeyword: '금천구 탄성코트',
      regionId: 'seoul-geumcheon',
      serviceIds: ['balcony'],
      seo: {
        title: '금천구 탄성코트 시공 안내 | 올케어',
        description: '금천구 주거 공간 벽면 상태 점검 및 탄성코트 시공 안내 테스트 문서입니다.',
        ogImageId: 'og-default',
      },
      h1: '금천구 탄성코트',
      sections: [
        {
          id: 'geumcheon-hero',
          type: 'hero',
          subtitle: '금천구 현장 벽면 점검 안내 초안',
          imageId: 'hero-01',
        },
        {
          id: 'geumcheon-body',
          type: 'rich_text',
          heading: '금천구 점검 포인트',
          paragraphs: ['테스트 본문입니다.'],
        },
      ],
      governance: {
        editorialStatus: 'DRAFT',
        visibility: 'PRIVATE',
        indexPolicy: 'NOINDEX',
        contentUpdatedAt: '2026-12-16',
        reviewStatus: 'PENDING',
        isOperatorApproved: false,
      },
    };

    fs.writeFileSync(
      path.join(tmpDir, 'area-seoul-geumcheon.json'),
      JSON.stringify(newRegionPage, null, 2),
      'utf8'
    );

    const loaded = loadAllPages(tmpDir);
    assert.equal(loaded.length, prodPages.length + 1);

    // Hidden in production mode (PRIVATE)
    assert.equal(getPageByPath('/areas/seoul-geumcheon', { pages: loaded, includeUnpublished: false }), null);

    // Accessible in local preview mode
    const previewDoc = getPageByPath('/areas/seoul-geumcheon', { pages: loaded, includeUnpublished: true });
    assert.ok(previewDoc);
    assert.equal(previewDoc.h1, '금천구 탄성코트');

    const meta = buildPageMetadata(previewDoc);
    assert.equal(meta.alternates?.canonical, 'https://www.allcaretan.co.kr/areas/seoul-geumcheon');
    assert.deepEqual(meta.robots, { index: false, follow: false });

    const html = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: previewDoc, allPages: loaded, includeUnpublished: true })
    );
    assert.ok(html.includes('금천구 탄성코트'));
    assert.ok(html.includes('금천구 점검 포인트'));
  });

  // Verification B: Modify individual page H1, intro, section order, image without changing common code
  runTest('Verification B: Editing H1, intro, section order, and image in JSON updates only that page', () => {
    const filePath = path.join(tmpDir, 'area-seoul-geumcheon.json');
    const doc = JSON.parse(fs.readFileSync(filePath, 'utf8')) as PageDocument;
    const updated: PageDocument = {
      ...doc,
      h1: '금천구 베란다 탄성코트 (수정 테스트)',
      sections: [
        doc.sections[1], // Reordered: rich_text first
        {
          ...(doc.sections[0] as Extract<PageDocument['sections'][number], { type: 'hero' }>),
          subtitle: '수정된 소개 문구입니다.',
          imageId: 'hero-02',
        },
      ],
    };
    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), 'utf8');

    const loaded = loadAllPages(tmpDir);
    const reloaded = getPageByPath('/areas/seoul-geumcheon', { pages: loaded, includeUnpublished: true })!;
    assert.equal(reloaded.h1, '금천구 베란다 탄성코트 (수정 테스트)');
    assert.equal(reloaded.sections[0].type, 'rich_text');
    assert.equal(reloaded.sections[1].type, 'hero');

    const html = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: reloaded, allPages: loaded, includeUnpublished: true })
    );
    assert.ok(html.includes('금천구 베란다 탄성코트 (수정 테스트)'));
    assert.ok(html.includes('수정된 소개 문구입니다.'));
    assert.ok(html.includes('/images/allcare/web/hero-02.jpg'));
    assert.ok(html.indexOf('금천구 점검 포인트') < html.indexOf('수정된 소개 문구입니다.'), 'Section order change must reflect in HTML');
  });

  // Verification C: Single case referenced across multiple service/region pages without URL duplication
  runTest('Verification C: Single case referenced across service & region pages with single canonical URL & adjacent labeling', () => {
    const syntheticCase: CaseRecord = {
      caseId: 'case-test-geumcheon-001',
      title: '금천구 베란다 기존 도막 정리 및 시공 테스트 사례',
      summary: '테스트 전용 합성 사례 요약',
      confirmedRegionId: 'seoul-geumcheon',
      confirmedRegionLabel: '서울 금천구',
      serviceIds: ['balcony'],
      spaceType: '베란다',
      preWorkCondition: '기존 도막 들뜸',
      workAssessment: '스크래핑 후 도포',
      workProcess: ['보양', '바탕면 정리', '탄성코트 도포'],
      verifiedOutcome: '도막 정리 완료',
      coverImageId: 'ba-01-after',
      beforeImageIds: ['ba-01-before'],
      duringImageIds: [],
      afterImageIds: ['ba-01-after'],
      contentVerified: true,
      imagesApproved: true,
      publication: {
        editorialStatus: 'READY',
        visibility: 'PUBLIC',
        indexPolicy: 'ALLOW',
        isOperatorApproved: true,
        contentUpdatedAt: '2026-12-16',
      },
    };

    const forService = resolveCasesForPage({
      serviceIds: ['balcony'],
      cases: [syntheticCase],
    });
    const forGeumcheon = resolveCasesForPage({
      regionId: 'seoul-geumcheon',
      serviceIds: ['balcony'],
      cases: [syntheticCase],
    });
    const forAdjacentGuro = resolveCasesForPage({
      regionId: 'seoul-guro',
      serviceIds: ['balcony'],
      allowAdjacentRegionFallback: true,
      cases: [syntheticCase],
      regions: REGION_REGISTRY,
    });

    assert.equal(forService.length, 1);
    assert.equal(forGeumcheon.length, 1);
    assert.equal(forService[0].caseUrl, '/cases/case-test-geumcheon-001');
    assert.equal(forGeumcheon[0].caseUrl, '/cases/case-test-geumcheon-001');
    assert.equal(forGeumcheon[0].matchType, 'EXACT');

    assert.equal(forAdjacentGuro.length, 1);
    assert.equal(forAdjacentGuro[0].matchType, 'RELATED');
    assert.equal(forAdjacentGuro[0].displayRegionBadge, '서울 금천구');
  });

  // Verification D: Unpublished DRAFT document excluded from prod routing, Sitemap, Menu, Service Cards
  runTest('Verification D: Unpublished DRAFT excluded from prod routing, Sitemap, Menu, and Service Cards', () => {
    const loaded = loadAllPages(tmpDir);
    assert.equal(getPageByPath('/areas/seoul-geumcheon', { pages: loaded, includeUnpublished: false }), null);
    assert.ok(!generateSitemapXml(loaded).includes('seoul-geumcheon'));
    assert.equal(getHeaderNavLinks(loaded, false).length, 0);
    assert.equal(getServiceCards({ pages: loaded, includeUnpublished: false }).length, 0);
  });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`\n=== SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
if (failed > 0) process.exit(1);
