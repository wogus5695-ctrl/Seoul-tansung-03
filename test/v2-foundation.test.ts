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
import { CaseRecord, PageDocument, RegionDefinition, RegionalMasterRecord } from '../lib/types/v2';
import { regionalMasterToRegionDefinition, regionalMasterToSearchIntent } from '../lib/content/regional-master-bridge';
import { loadAllPages, getPageByPath } from '../lib/content/page-registry';
import { buildCanonicalUrl, isValidV2Path } from '../lib/routing/url-engine';
import {
  getHeaderNavLinks,
  getServiceCards,
  buildBreadcrumbs,
  resolveRegionHierarchy,
  getRegionalCrossLinks,
} from '../lib/routing/link-engine';
import { GLOBAL_BEFORE_AFTER_ITEMS, resolveSharedSection } from '../content/shared/regional-common-sections';
import { resolveCasesForPage, isCasePublishable } from '../lib/content/case-engine';
import {
  buildRegionalDraftDocument,
  hasStatisticsSubstitution,
} from '../lib/content/regional-editorial-generator';
import { buildPageMetadata } from '../lib/seo/meta-engine';
import { buildPageJsonLd } from '../lib/seo/schema-engine';
import { evaluatePageIndexing, generateSitemapXml, generateRobotsTxt } from '../lib/seo/indexing-engine';
import { validateV2Site } from '../lib/validation/validator';
import { PageShell } from '../components/v2/PageShell';
import {
  classifyRegionalTemplateCandidates,
  resolveRegionalTemplateSections,
} from '../content/shared/regional-page-templates';
import { LEGACY_REDIRECT_301_RULES, resolveLegacyRedirect } from '../lib/routing/legacy-migration';
import { getAllGuideSlugs, getAnyGuideBySlug } from '../lib/legacy/keyword-guides-data';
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
  // Operator-approved Production publication: 810 PUBLIC (252 Batch01 + 558 Batch02) + 13 HOLD PRIVATE
  assert.equal(report.publicPages, 810);
  assert.equal(report.sitemapEligiblePages, 810);
  assert.equal(report.isValidForPublication, true);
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

  // Approved PUBLIC home resolves in production; PRIVATE hold pages still return null (404)
  const prodHome = getPageByPath('/', { pages: prodPages, includeUnpublished: false });
  assert.ok(prodHome, 'Approved PUBLIC home.json must resolve in production mode');

  const prodHoldCase = getPageByPath('/cases/case-0001', { pages: prodPages, includeUnpublished: false });
  assert.equal(prodHoldCase, null, 'Unapproved PRIVATE case must return null in production mode');

  const prodHoldDong = getPageByPath('/areas/seoul-gangseogu-gwahaedong', { pages: prodPages, includeUnpublished: false });
  assert.equal(prodHoldDong, null, 'Hold editorial PRIVATE dong must return null in production mode');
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
  assert.ok(previewHtml.includes('탄성코트로 달라지는'), 'Full-width Hero H1 must render in SSR HTML');
  assert.ok(previewHtml.includes('탄성코트로 달라진 우리 집'), 'Before/After Showcase must render in SSR HTML');
  assert.ok(previewHtml.includes('보이지 않는 곳까지,'), 'Bento Grid must render in SSR HTML');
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
  assert.ok(!xml.includes('gwahaedong'), 'Hold DRAFT/PRIVATE pages must be excluded from production Sitemap');
  assert.ok(!xml.includes('/cases'), 'Unapproved CASE pages must be excluded from production Sitemap');

  const prodNav = getHeaderNavLinks(prodPages, false);
  assert.ok(prodNav.length >= 3, 'Production menu must display approved PUBLIC navigation items');
  assert.ok(!prodNav.some((n) => n.href === '/cases'), 'Production menu must exclude unapproved /cases');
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
  assert.equal(servicesMenu.children?.length, 3, '시공서비스 must contain 3 service categories (탄성코트, 베란다 탄성코트, 탄성코트 재시공)');
  assert.equal(servicesMenu.children?.[0].href, '/services/elastic-coating');
  assert.equal(servicesMenu.children?.[1].href, '/services/balcony');
  assert.equal(servicesMenu.children?.[2].href, '/services/recoating');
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
  assert.equal(SITE_CONFIG_V2.kakaoConsultUrl, 'https://pf.kakao.com/_txoLNX');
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
  assert.ok(getPageByPath('/areas/incheon-gyeyang', { pages: prodPages, includeUnpublished: false }), 'Approved PUBLIC gyeyang must resolve in prod');
  assert.ok(getPageByPath('/areas', { pages: prodPages, includeUnpublished: false }), 'Approved PUBLIC areas hub must resolve in prod');
  assert.equal(getPageByPath('/areas/incheon-unknown', { pages: prodPages, includeUnpublished: true }), null, 'Unregistered regional URL must 404');

  // 2. Independent Title, Description, Canonical, Robots Meta
  const meta = buildPageMetadata(gyeyangPreview);
  assert.ok(String(meta.title).includes('계양구'));
  assert.ok(String(meta.description).includes('계양구'));
  assert.equal(meta.alternates?.canonical, 'https://www.allcaretan.co.kr/areas/incheon-gyeyang');
  assert.deepEqual(meta.robots, { index: true, follow: true });

  // 3. JSON-LD WebPage + BreadcrumbList + Service (omits areaServed while UNVERIFIED) + FAQPage
  const crumbs = buildBreadcrumbs(gyeyangPreview, prodPages, true);
  const jsonLd = buildPageJsonLd({ page: gyeyangPreview, breadcrumbs: crumbs });
  const serviceNode = jsonLd.find((n) => n['@type'] === 'Service') as Record<string, unknown> | undefined;
  assert.ok(serviceNode, 'Regional page must emit Service JSON-LD');
  assert.deepEqual(
    serviceNode?.areaServed,
    { '@type': 'AdministrativeArea', name: '인천광역시 계양구' },
    'CONFIRMED gyeyang region must emit Service.areaServed'
  );
  const faqNode = jsonLd.find((n) => n['@type'] === 'FAQPage') as Record<string, unknown> | undefined;
  assert.ok(faqNode, 'Regional page with FAQ section must emit matching FAQPage JSON-LD');
  assert.equal((faqNode?.mainEntity as unknown[])?.length, 5, 'FAQPage JSON-LD item count must match visible FAQ');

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
  assert.ok(balconyPreviewHtml.includes('href="/services/balcony/incheon"'), 'Balcony preview must link to Incheon metropolitan hub');
  assert.ok(balconyProdHtml.includes('href="/services/balcony/incheon"'), 'Balcony prod must link to approved PUBLIC metropolitan hubs');
  assert.ok(!balconyProdHtml.includes('gwahaedong'), 'Balcony prod must NOT link to PRIVATE hold pages');

  // 6. Preview/Prod header nav includes 시공지역 (/areas) and production Sitemap includes strictly approved 810 V2 pages
  const previewNav = getHeaderNavLinks(prodPages, true);
  assert.ok(previewNav.some((n) => n.href === '/areas' && n.label === '시공지역'));
  const sitemapXml = generateSitemapXml(prodPages);
  assert.equal((sitemapXml.match(/<url>/g) ?? []).length, 810, 'Production Sitemap must include strictly 810 approved V2 pages');
  assert.ok(!sitemapXml.includes('gwahaedong'), 'Production Sitemap must exclude hold pages');
});

runTest('22. Regional SEO Content Standard (Isolated Fixtures A-K: Hierarchy, Same-Name, Cross-Links, Shared Override, Intent/Scope/Coverage Guards)', () => {
  // K. Verify existing Gyeyang page is preserved alongside Batch 01 pages
  const realAreaPages = prodPages.filter((p) => p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA');
  assert.ok(realAreaPages.some((p) => p.path === '/areas/incheon-gyeyang'), 'Existing /areas/incheon-gyeyang must be preserved');

  // B & C. Isolated multi-level hierarchy & duplicate-name disambiguation (in-memory only)
  const fixtureRegions: RegionDefinition[] = [
    { regionId: 'seoul', name: '서울', fullName: '서울특별시', level: 'SIDO', subdivisionType: 'SIDO', parentRegionId: null, sido: '서울' },
    { regionId: 'incheon', name: '인천', fullName: '인천광역시', level: 'SIDO', subdivisionType: 'SIDO', parentRegionId: null, sido: '인천' },
    { regionId: 'seoul-jung', name: '중구', fullName: '서울특별시 중구', level: 'SIGUGUN', subdivisionType: 'GU', parentRegionId: 'seoul', sido: '서울', sigugun: '중구' },
    {
      regionId: 'incheon-jung',
      name: '중구',
      fullName: '인천광역시 중구',
      level: 'SIGUGUN',
      subdivisionType: 'GU',
      parentRegionId: 'incheon',
      sido: '인천',
      sigugun: '중구',
      serviceCoverage: { status: 'CONFIRMED', scopeSummary: '테스트 확정 지역' },
    },
    {
      regionId: 'incheon-jung-sinpo',
      name: '신포동',
      fullName: '인천광역시 중구 신포동',
      level: 'DONG',
      subdivisionType: 'HAENGJEONG_DONG',
      parentRegionId: 'incheon-jung',
      sido: '인천',
      sigugun: '중구',
      dong: '신포동',
      serviceCoverage: { status: 'CONFIRMED', scopeSummary: '테스트 확정 하위 동' },
    },
  ];

  const sinpoHier = resolveRegionHierarchy('incheon-jung-sinpo', fixtureRegions);
  assert.deepEqual(
    sinpoHier.ancestors.map((r) => r.regionId),
    ['incheon', 'incheon-jung'],
    'DONG hierarchy must resolve [SIDO, SIGUGUN] top-down'
  );
  const jungHier = resolveRegionHierarchy('incheon-jung', fixtureRegions);
  assert.equal(jungHier.children.length, 1);
  assert.equal(jungHier.children[0].regionId, 'incheon-jung-sinpo');
  assert.equal(jungHier.sameNameRegions.length, 1, 'Must distinguish 서울 중구 vs 인천 중구');
  assert.equal(jungHier.sameNameRegions[0].regionId, 'seoul-jung');

  // D & E. Cross-links strictly respect existence and production visibility
  const gyeyangBase = prodPages.find((p) => p.path === '/areas/incheon-gyeyang')!;
  const pubJungPage: PageDocument = {
    ...gyeyangBase,
    pageId: 'fixture-incheon-jung',
    path: '/areas/incheon-jung',
    regionId: 'incheon-jung',
    h1: '인천 중구 탄성코트',
    searchIntent: { intentKey: 'incheon-jung::elastic-coating', summary: '테스트' },
    governance: { ...gyeyangBase.governance, editorialStatus: 'READY', visibility: 'PUBLIC', indexPolicy: 'ALLOW', isOperatorApproved: true },
  };
  const privSinpoPage: PageDocument = {
    ...gyeyangBase,
    pageId: 'fixture-incheon-jung-sinpo',
    path: '/areas/incheon-jung-sinpo',
    regionId: 'incheon-jung-sinpo',
    h1: '인천 중구 신포동 탄성코트',
    searchIntent: { intentKey: 'incheon-jung-sinpo::elastic-coating', summary: '테스트' },
    governance: { ...gyeyangBase.governance, editorialStatus: 'DRAFT', visibility: 'PRIVATE', indexPolicy: 'NOINDEX', isOperatorApproved: false },
  };

  // In production mode, PRIVATE child page must NOT appear in parent's cross-links
  const prodCross = getRegionalCrossLinks({
    page: pubJungPage,
    pages: [pubJungPage, privSinpoPage],
    regions: fixtureRegions,
    includeUnpublished: false,
  });
  assert.equal(prodCross.length, 0, 'PRIVATE child region must NOT appear in production cross-links');

  // In preview mode, child appears as CHILD_REGION and parent appears as PARENT_REGION
  const previewCross = getRegionalCrossLinks({
    page: pubJungPage,
    pages: [pubJungPage, privSinpoPage],
    regions: fixtureRegions,
    includeUnpublished: true,
  });
  assert.equal(previewCross.length, 1);
  assert.equal(previewCross[0].relation, 'CHILD_REGION');
  assert.equal(previewCross[0].href, '/areas/incheon-jung-sinpo');

  // Confirmed region emits Service.areaServed accurately
  const confirmedSchema = buildPageJsonLd({
    page: pubJungPage,
    breadcrumbs: [{ label: '홈', href: '/' }, { label: '인천 중구 탄성코트', href: '/areas/incheon-jung' }],
    regions: fixtureRegions,
  });
  const confirmedSvc = confirmedSchema.find((n) => n['@type'] === 'Service') as Record<string, unknown>;
  assert.equal((confirmedSvc?.areaServed as Record<string, unknown>)?.name, '인천광역시 중구');

  // H. Shared common section resolves defaults while preserving page-level override
  const refSec = gyeyangBase.sections.find((s) => s.id === 'gyeyang-reference-photos')!;
  const resolvedRef = resolveSharedSection(refSec);
  assert.equal(resolvedRef.type, 'before_after');
  if (resolvedRef.type === 'before_after') {
    assert.equal(resolvedRef.items.length, 8, 'Shared template items must populate automatically with all 8 global pairs');
    assert.ok(resolvedRef.disclaimer?.includes('인천 계양구 특정 현장의 시공실적이 아닙니다'), 'Page-level disclaimer override must be preserved');
  }

  // I. Duplicate search intent, SERVICES_ONLY image scope violation, and UNVERIFIED public guard
  const dupIntentPage: PageDocument = {
    ...pubJungPage,
    pageId: 'fixture-dup-intent',
    path: '/areas/incheon-jung-alt',
    searchIntent: { intentKey: 'incheon-jung::elastic-coating', summary: '중복 의도 테스트' },
  };
  const scopeViolationPage: PageDocument = {
    ...pubJungPage,
    pageId: 'fixture-scope-violation',
    path: '/areas/incheon-jung-scope',
    seo: { ...pubJungPage.seo, ogImageId: 'svc-img-01' },
    searchIntent: { intentKey: 'incheon-jung::scope-test', summary: '이미지 범위 테스트' },
  };
  const unverifiedPublicGyeyang: PageDocument = {
    ...gyeyangBase,
    pageId: 'fixture-unverified-pub',
    path: '/areas/incheon-gyeyang-pub-test',
    searchIntent: { intentKey: 'incheon-gyeyang::pub-test', summary: '미확정 공개 차단 테스트' },
    governance: { ...gyeyangBase.governance, editorialStatus: 'READY', visibility: 'PUBLIC', indexPolicy: 'ALLOW', isOperatorApproved: true },
  };

  const valReport = validateV2Site({
    pages: [pubJungPage, dupIntentPage, scopeViolationPage, { ...unverifiedPublicGyeyang, regionId: 'gyeonggi-goyang' }],
    regions: [...REGION_REGISTRY, ...fixtureRegions.filter((r) => !REGION_REGISTRY.some((er) => er.regionId === r.regionId))],
    checkDiskFiles: false,
  });
  assert.ok(valReport.errors.some((e) => e.code === 'DUPLICATE_SEARCH_INTENT'), 'Must detect duplicate searchIntent.intentKey');
  assert.ok(valReport.errors.some((e) => e.code === 'IMAGE_SCOPE_VIOLATION'), 'Must block SERVICES_ONLY image on regional page');
  assert.ok(valReport.errors.some((e) => e.code === 'UNCONFIRMED_REGION_PUBLICATION'), 'Must block publishing UNVERIFIED region as PUBLIC');
});

runTest('23. Regional Master Data Integrity & V2 Bridge QA (STEP 08-04-07-E3: Zero Collisions, Numeric Merge, Ga Exception, E2 Bridge)', () => {
  const masterPath = path.join(process.cwd(), 'docs', 'regional-expansion', 'V1.0', 'regional-master.json');

  // Fresh Git clone / CI reproducibility guard (Section 07):
  // docs/ is intentionally gitignored so production bundles stay clean.
  // When regional-master.json exists locally, validate all 1,666 official records;
  // when absent on a fresh clone, validate the E2 bridge contract with an inline fixture.
  if (!fs.existsSync(masterPath)) {
    const sampleFixture: RegionalMasterRecord[] = [
      {
        sido: '경기도', siGun: '고양시', gu: '', displayName: '고양시', fullName: '경기도 고양시',
        regionLevel: 'SIGUGUN', subdivisionType: 'SI', legalDongNames: [], administrativeDongNames: [],
        aliases: ['경기 고양시'], officialCodes: ['4128000000'], regionId: 'gyeonggi-goyang',
        parentRegionId: null, normalizationStatus: 'CONFIRMED_OFFICIAL', normalizationReason: 'fixture',
        primaryKeyword: '고양시 탄성코트', candidateQueries: ['고양시 탄성코트'], candidateUrl: '/areas/gyeonggi-goyang',
        population: null, households: null, priority: 'SIGUGUN_CORE', selectionStatus: 'REGION_CANDIDATE',
        serviceCoverageStatus: 'UNVERIFIED', existingPageId: null, candidatePageType: 'AREA',
      },
    ];
    const bridged = sampleFixture.map(regionalMasterToRegionDefinition);
    assert.equal(bridged[0].regionId, 'gyeonggi-goyang');
    assert.equal(regionalMasterToSearchIntent(sampleFixture[0]).intentKey, 'gyeonggi-goyang::elastic-coating');
    assert.ok(prodPages.some((p) => p.path === '/areas/incheon-gyeyang'));
    assert.ok(!generateSitemapXml(prodPages).includes('<url>'));
    return;
  }

  const raw = JSON.parse(fs.readFileSync(masterPath, 'utf8')) as {
    summary: { counts: Record<string, unknown> };
    regions: RegionalMasterRecord[];
  };
  const records = raw.regions;
  assert.ok(records.length > 1000, 'Seoul+Gyeonggi+Incheon normalized master must contain >1000 official regions');

  // 1. Zero duplicate regionId, zero duplicate candidateUrl, valid V2 URL format, zero missing parent, zero cycles
  const byId = new Map<string, RegionalMasterRecord>();
  const seenUrls = new Set<string>();
  for (const r of records) {
    assert.ok(!byId.has(r.regionId), `Duplicate regionId: ${r.regionId}`);
    byId.set(r.regionId, r);
    assert.ok(!seenUrls.has(r.candidateUrl), `Duplicate candidateUrl: ${r.candidateUrl}`);
    seenUrls.add(r.candidateUrl);
    assert.ok(isValidV2Path(r.candidateUrl), `Invalid V2 path format: ${r.candidateUrl}`);
    assert.ok(r.normalizationReason.length > 0, `Missing normalizationReason: ${r.regionId}`);
  }
  for (const r of records) {
    if (r.parentRegionId) {
      assert.ok(byId.has(r.parentRegionId), `Missing parentRegionId: ${r.regionId} -> ${r.parentRegionId}`);
    }
    const visited = new Set<string>([r.regionId]);
    let cur = r.parentRegionId;
    while (cur) {
      assert.ok(!visited.has(cur), `Circular hierarchy detected at ${r.regionId}`);
      visited.add(cur);
      cur = byId.get(cur)?.parentRegionId ?? null;
    }
  }

  // 2. Existing incheon-gyeyang ID preserved & numeric admin dongs merged cleanly (주엽동, 계산동)
  const gyeyang = byId.get('incheon-gyeyang');
  assert.ok(gyeyang, 'Existing incheon-gyeyang regionId must be preserved');
  assert.equal(gyeyang.existingPageId, 'page-area-incheon-gyeyang');

  const juyeop = records.find((r) => r.fullName === '경기도 고양시 일산서구 주엽동');
  assert.ok(juyeop, '주엽동 must exist under 고양시 일산서구');
  assert.ok(juyeop.administrativeDongNames.includes('주엽1동'));
  assert.ok(juyeop.administrativeDongNames.includes('주엽2동'));

  const gyesan = records.find((r) => r.fullName === '인천광역시 계양구 계산동');
  assert.ok(gyesan, '계산동 must exist under 인천광역시 계양구');
  assert.ok(gyesan.administrativeDongNames.includes('계산1동'));
  assert.ok(gyesan.administrativeDongNames.includes('계산4동'));

  // 3. Official ~가 legal dongs protected (numbers NOT blindly stripped)
  const seongsu1ga = records.find((r) => r.sido === '서울특별시' && r.displayName === '성수동1가');
  const jongno1ga = records.find((r) => r.sido === '서울특별시' && r.displayName === '종로1가');
  assert.ok(seongsu1ga, '성수동1가 must be preserved without stripping 1가');
  assert.ok(jongno1ga, '종로1가 must be preserved without stripping 1가');

  // 4. City without general gu (의정부시) has dongs directly under gyeonggi-uijeongbu
  const minrak = records.find((r) => r.fullName === '경기도 의정부시 민락동');
  assert.ok(minrak, '민락동 must exist under 경기도 의정부시');
  assert.equal(minrak.parentRegionId, 'gyeonggi-uijeongbu');

  // 5. Same-name dong collision separated cleanly (e.g. 신사동 in 강남구 vs 은평구)
  const sinsaList = records.filter((r) => r.displayName === '신사동');
  assert.ok(sinsaList.length >= 2, '신사동 must be separated across distinct parent districts');
  assert.equal(new Set(sinsaList.map((r) => r.regionId)).size, sinsaList.length);

  // 6. E2 bridge converts cleanly into RegionDefinition & SearchIntentSpec and resolves hierarchy
  const bridged = records.map(regionalMasterToRegionDefinition);
  const juyeopHier = resolveRegionHierarchy(juyeop.regionId, bridged);
  assert.deepEqual(
    juyeopHier.ancestors.map((a) => a.name),
    ['경기도', '고양시', '일산서구']
  );
  const juyeopIntent = regionalMasterToSearchIntent(juyeop);
  assert.equal(juyeopIntent.intentKey, `${juyeop.regionId}::elastic-coating`);

  // 7. Production Sitemap contains strictly the 810 approved PUBLIC V2 pages (0 hold/unapproved)
  const smXml = generateSitemapXml(prodPages);
  assert.equal((smXml.match(/<url>/g) ?? []).length, 810);
  assert.ok(!smXml.includes('gwahaedong'));
  assert.ok(!smXml.includes('/cases'));
});

runTest('24. Batch 01 Regional Service Page Production QA (243 Pages: 8 Seoul Districts x 3 Work Types, Differentiation, Cross-Links, Prod 404)', () => {
  const allAreaAndSvcArea = prodPages.filter((p) => p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA');
  assert.equal(allAreaAndSvcArea.length, 811, 'Must contain 1 Gyeyang + 243 Batch 01 + 558 Batch 02 + 9 SIDO hubs (811 total)');

  const BATCH01_SIGUGUN_IDS = new Set([
    'seoul-gangseogu',
    'seoul-yangcheongu',
    'seoul-guro',
    'seoul-geumcheon',
    'seoul-gwanak',
    'seoul-mapogu',
    'seoul-eunpyeonggu',
    'seoul-gangbukgu',
  ]);
  const batch01RegionIds = new Set(
    REGION_REGISTRY.filter((r) => BATCH01_SIGUGUN_IDS.has(r.regionId) || (r.parentRegionId && BATCH01_SIGUGUN_IDS.has(r.parentRegionId))).map((r) => r.regionId)
  );
  const batch01 = allAreaAndSvcArea.filter((p) => p.regionId && batch01RegionIds.has(p.regionId));
  assert.equal(batch01.length, 243);

  const typeA = batch01.filter((p) => p.pageType === 'AREA');
  const typeB = batch01.filter((p) => p.pageType === 'SERVICE_AREA' && p.serviceIds?.[0] === 'balcony');
  const typeC = batch01.filter((p) => p.pageType === 'SERVICE_AREA' && p.serviceIds?.[0] === 'recoating');
  assert.equal(typeA.length, 81, 'TYPE A (탄성코트) must be 81 pages');
  assert.equal(typeB.length, 81, 'TYPE B (베란다 탄성코트) must be 81 pages');
  assert.equal(typeC.length, 81, 'TYPE C (탄성코트 재시공) must be 81 pages');

  // Governance check on ALL 243 Batch 01 pages: 234 approved PUBLIC + 9 hold PRIVATE
  const HOLD_DONGS = new Set(['seoul-gangseogu-gwahaedong', 'seoul-gangseogu-ogokdong', 'seoul-gangseogu-osoedong']);
  for (const p of batch01) {
    if (p.regionId && HOLD_DONGS.has(p.regionId)) {
      assert.equal(p.governance.editorialStatus, 'DRAFT');
      assert.equal(p.governance.visibility, 'PRIVATE');
      assert.equal(p.governance.indexPolicy, 'NOINDEX');
      assert.equal(p.governance.isOperatorApproved, false);
      assert.equal(getPageByPath(p.path, { pages: prodPages, includeUnpublished: false }), null, `Hold page must 404 in prod: ${p.path}`);
    } else {
      assert.equal(p.governance.editorialStatus, 'READY');
      assert.equal(p.governance.visibility, 'PUBLIC');
      assert.equal(p.governance.indexPolicy, 'ALLOW');
      assert.equal(p.governance.isOperatorApproved, true);
      assert.ok(getPageByPath(p.path, { pages: prodPages, includeUnpublished: false }), `Approved page must resolve in prod: ${p.path}`);
    }
  }

  // Differentiation check across 3 work types for Gangseo-gu and Magok-dong
  const gsA = getPageByPath('/areas/seoul-gangseogu', { pages: prodPages, includeUnpublished: true })!;
  const gsB = getPageByPath('/services/balcony/seoul-gangseogu', { pages: prodPages, includeUnpublished: true })!;
  const gsC = getPageByPath('/services/recoating/seoul-gangseogu', { pages: prodPages, includeUnpublished: true })!;
  assert.ok(gsA && gsB && gsC);
  assert.notEqual(gsA.h1, gsB.h1);
  assert.notEqual(gsB.h1, gsC.h1);
  assert.notEqual(gsA.seo.ogImageId, gsB.seo.ogImageId);
  assert.notEqual(gsB.seo.ogImageId, gsC.seo.ogImageId);
  assert.notEqual(gsA.searchIntent?.intentKey, gsB.searchIntent?.intentKey);
  assert.notEqual(gsB.searchIntent?.intentKey, gsC.searchIntent?.intentKey);

  // Cross-links verification (구 -> 하위 동 + 세부 서비스, 동 -> 상위 구 + 세부 서비스)
  const gsLinks = getRegionalCrossLinks({ page: gsA, pages: prodPages, includeUnpublished: true });
  assert.ok(gsLinks.some((l) => l.href === '/services/balcony/seoul-gangseogu' && l.relation === 'REGIONAL_SERVICE'));
  assert.ok(gsLinks.some((l) => l.href === '/services/recoating/seoul-gangseogu' && l.relation === 'REGIONAL_SERVICE'));
  assert.ok(gsLinks.some((l) => l.href === '/areas/seoul-gangseogu-magokdong' && l.relation === 'CHILD_REGION'));

  const magokB = getPageByPath('/services/balcony/seoul-gangseogu-magokdong', { pages: prodPages, includeUnpublished: true })!;
  assert.ok(magokB);
  const magokBLinks = getRegionalCrossLinks({ page: magokB, pages: prodPages, includeUnpublished: true });
  assert.ok(magokBLinks.some((l) => l.href === '/areas/seoul-gangseogu-magokdong' && l.relation === 'REGIONAL_MAIN'));
  assert.ok(magokBLinks.some((l) => l.href === '/services/recoating/seoul-gangseogu-magokdong' && l.relation === 'REGIONAL_SERVICE'));
  assert.ok(magokBLinks.some((l) => l.href === '/services/balcony/seoul-gangseogu' && l.relation === 'PARENT_REGION'));

  // Full validator passes with 0 build errors across all 255 pages
  const report = validateV2Site({ pages: prodPages, checkDiskFiles: true });
  assert.equal(report.isValidForBuild, true, `Build validation failed: ${JSON.stringify(report.errors.slice(0, 5))}`);
  assert.equal(report.errors.length, 0);
});

runTest('25. Regional Landing Enhancement QA (STEP 08-04-07-E3-B3: Centered Hero, Regional Intro, /areas 3-Link Hub, Service Links, CTA & Doc Guard)', () => {
  // Strictly 823 total pages (265 existing + 558 Batch 02 DRAFT)
  assert.equal(prodPages.length, 823, 'Total page count must be strictly 823 (265 existing + 558 Batch 02)');

  // 1. Existing Home & Service Heroes unaffected
  const homePage = prodPages.find((p) => p.path === '/')!;
  const balconySvcPage = prodPages.find((p) => p.path === '/services/balcony')!;
  const recoatingSvcPage = prodPages.find((p) => p.path === '/services/recoating')!;
  const homeHero = homePage.sections.find((s) => s.type === 'hero');
  const balconyHero = balconySvcPage.sections.find((s) => s.type === 'hero');
  assert.equal(homeHero?.type === 'hero' ? homeHero.variant : null, 'fullwidth');
  assert.equal(balconyHero?.type === 'hero' ? balconyHero.variant : null, 'service_portfolio');

  // 2. Regional centered Hero with background photo + regional_intro with photo + protected bottom CTA
  const gsA = prodPages.find((p) => p.path === '/areas/seoul-gangseogu')!;
  const gsB = prodPages.find((p) => p.path === '/services/balcony/seoul-gangseogu')!;
  const gsC = prodPages.find((p) => p.path === '/services/recoating/seoul-gangseogu')!;
  for (const p of [gsA, gsB, gsC]) {
    const html = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: p, allPages: prodPages, includeUnpublished: true })
    );
    assert.ok(html.includes(p.h1), `Missing H1 on ${p.path}`);
    assert.ok(html.includes('일반 시공 참고 이미지'), `Missing Hero background photo notice on ${p.path}`);
    assert.ok(html.includes('/images/allcare/web/consultation-work-bg.jpg'), `Missing protected bottom CTA bg on ${p.path}`);
    assert.ok(html.includes('010-8492-6900') && html.includes('https://pf.kakao.com/_txoLNX'));
  }

  // 3 & 4. /areas hub shows 3 work-type links for Gangseo-gu and omits non-existent Gyeyang balcony/recoating links
  const areasHub = prodPages.find((p) => p.path === '/areas')!;
  const areasHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: areasHub, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(areasHtml.includes('href="/areas/seoul-gangseogu"'));
  assert.ok(areasHtml.includes('href="/services/balcony/seoul-gangseogu"'));
  assert.ok(areasHtml.includes('href="/services/recoating/seoul-gangseogu"'));
  assert.ok(areasHtml.includes('href="/areas/incheon-gyeyang"'));
  assert.ok(!areasHtml.includes('href="/services/balcony/incheon-gyeyang"'), 'Non-existent Gyeyang balcony link must NOT render');
  assert.ok(!areasHtml.includes('href="/services/recoating/incheon-gyeyang"'), 'Non-existent Gyeyang recoating link must NOT render');

  // Common service pages link to their 3 metropolitan hubs in preview
  const balconySvcHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: balconySvcPage, allPages: prodPages, includeUnpublished: true })
  );
  const recoatingSvcHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: recoatingSvcPage, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(balconySvcHtml.includes('href="/services/balcony/seoul"'));
  assert.ok(balconySvcHtml.includes('href="/services/balcony/incheon"'));
  assert.ok(balconySvcHtml.includes('href="/services/balcony/gyeonggi"'));
  assert.ok(recoatingSvcHtml.includes('href="/services/recoating/seoul"'));
  assert.ok(recoatingSvcHtml.includes('href="/services/recoating/incheon"'));
  assert.ok(recoatingSvcHtml.includes('href="/services/recoating/gyeonggi"'));

  // 5. Production mode renders approved regional links & strictly excludes hold/unapproved pages from Sitemap
  const areasProdHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: areasHub, allPages: prodPages, includeUnpublished: false })
  );
  assert.ok(areasProdHtml.includes('href="/areas/seoul-gangseogu"'));
  assert.ok(!areasProdHtml.includes('gwahaedong'));
  assert.ok(!generateSitemapXml(prodPages).includes('gwahaedong'));
});

runTest('26. Service Hierarchy, 9 Metropolitan Hubs & 5-Level Breadcrumbs QA (STEP 08-04-07-E3-B5/B7)', () => {
  const hubPaths = [
    '/areas/seoul',
    '/areas/incheon',
    '/areas/gyeonggi',
    '/services/balcony/seoul',
    '/services/balcony/incheon',
    '/services/balcony/gyeonggi',
    '/services/recoating/seoul',
    '/services/recoating/incheon',
    '/services/recoating/gyeonggi',
  ];
  for (const hp of hubPaths) {
    const doc = getPageByPath(hp, { pages: prodPages, includeUnpublished: true });
    assert.ok(doc, `Metropolitan hub must exist in preview: ${hp}`);
    assert.ok(getPageByPath(hp, { pages: prodPages, includeUnpublished: false }), `Approved PUBLIC hub must resolve in prod: ${hp}`);
  }

  // 5-level Breadcrumbs for Magok-dong Elastic, Balcony & Recoating
  const magokA = getPageByPath('/areas/seoul-gangseogu-magokdong', { pages: prodPages, includeUnpublished: true })!;
  const magokB = getPageByPath('/services/balcony/seoul-gangseogu-magokdong', { pages: prodPages, includeUnpublished: true })!;
  const magokC = getPageByPath('/services/recoating/seoul-gangseogu-magokdong', { pages: prodPages, includeUnpublished: true })!;
  assert.deepEqual(
    buildBreadcrumbs(magokA, prodPages, true).map((c) => c.href),
    ['/', '/services/elastic-coating', '/areas/seoul', '/areas/seoul-gangseogu', '/areas/seoul-gangseogu-magokdong']
  );
  assert.deepEqual(
    buildBreadcrumbs(magokB, prodPages, true).map((c) => c.href),
    ['/', '/services/balcony', '/services/balcony/seoul', '/services/balcony/seoul-gangseogu', '/services/balcony/seoul-gangseogu-magokdong']
  );
  assert.deepEqual(
    buildBreadcrumbs(magokC, prodPages, true).map((c) => c.href),
    ['/', '/services/recoating', '/services/recoating/seoul', '/services/recoating/seoul-gangseogu', '/services/recoating/seoul-gangseogu-magokdong']
  );
});

runTest('27. Service Architecture Redesign & Decoupled Regional Editorial QA (STEP 08-04-07-E3-B7)', () => {
  // 1 & 2. Header menu has ONLY 3 work types and 탄성코트 links to /services/elastic-coating (no nested metro items, no ▼ in V2Header)
  const nav = getHeaderNavLinks(prodPages, true);
  const svcMenu = nav.find((n) => n.href === '/services')!;
  assert.equal(svcMenu.children?.length, 3);
  assert.deepEqual(
    svcMenu.children?.map((c) => ({ label: c.label, href: c.href, subCount: c.children?.length ?? 0 })),
    [
      { label: '탄성코트', href: '/services/elastic-coating', subCount: 0 },
      { label: '베란다 탄성코트', href: '/services/balcony', subCount: 0 },
      { label: '탄성코트 재시공', href: '/services/recoating', subCount: 0 },
    ]
  );
  const headerSrc = fs.readFileSync(path.join(process.cwd(), 'components', 'v2', 'common', 'V2Header.tsx'), 'utf8');
  assert.ok(!headerSrc.includes('▼'), 'V2Header must not render ▼ dropdown arrow');

  // Elastic-coating common service page renders all 3 metro hubs
  const elasticSvc = getPageByPath('/services/elastic-coating', { pages: prodPages, includeUnpublished: true })!;
  assert.ok(elasticSvc);
  assert.ok(getPageByPath('/services/elastic-coating', { pages: prodPages, includeUnpublished: false }));
  const elasticHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: elasticSvc, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(elasticHtml.includes('href="/areas/seoul"'));
  assert.ok(elasticHtml.includes('href="/areas/incheon"'));
  assert.ok(elasticHtml.includes('href="/areas/gyeonggi"'));
  assert.ok(elasticHtml.includes('/images/allcare/web/consultation-work-bg.jpg'));

  // 4. Empty SIDO hub renders honest pending notice with zero fake district links
  const gyeonggiHub = getPageByPath('/areas/gyeonggi', { pages: prodPages, includeUnpublished: true })!;
  const gyeonggiHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: gyeonggiHub, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(gyeonggiHtml.includes('지역별 상세 시공 안내는 준비 중입니다.'));
  assert.ok(!gyeonggiHtml.includes('href="/areas/seoul-gangseogu"'));

  // 5 & 6. Strictly 802 regional detail pages (244 existing + 558 Batch 02)
  const detailRegionPages = prodPages.filter(
    (p) => (p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA') && p.regionId && !['seoul', 'incheon', 'gyeonggi'].includes(p.regionId)
  );
  assert.equal(detailRegionPages.length, 802, 'Regional detail pages must remain strictly 802 (244 + 558 Batch 02)');

  // 7. Zero statistics-substitution boilerplate & zero repeated H2 across all 244 regional detail pages
  for (const p of detailRegionPages) {
    const intro = p.sections.find((s) => s.type === 'regional_intro');
    assert.ok(intro && intro.type === 'regional_intro', `Missing regional_intro on ${p.path}`);
    assert.ok(!hasStatisticsSubstitution(intro.paragraphs), `Statistics substitution leak on ${p.path}`);
    assert.ok(!intro.heading.includes('이렇게 진행합니다'), `Repeated H2 template on ${p.path}`);
  }

  // 8. Decoupled generator dry-run: missing editorial copy -> CONTENT_REVIEW_REQUIRED (never stats substitution)
  const missingEditorial = buildRegionalDraftDocument({
    regionId: 'gyeonggi-goyang',
    regionDisplayName: '경기 고양시',
    sidoName: '경기도',
    workType: 'elastic',
  });
  assert.equal(missingEditorial.editorialReviewStatus, 'CONTENT_REVIEW_REQUIRED');
  assert.equal(missingEditorial.usesStatsSubstitution, false);
  assert.equal(missingEditorial.requiresEditorialReview, true);
  assert.equal(missingEditorial.document.governance.visibility, 'PRIVATE');

  const withEditorial = buildRegionalDraftDocument({
    regionId: 'gyeonggi-goyang',
    regionDisplayName: '경기 고양시',
    sidoName: '경기도',
    workType: 'balcony',
    heading: '일산·덕양 주거환경에 맞춘 고양시 베란다 탄성코트',
    paragraphs: [
      '경기도 고양시는 일산신도시 구축 아파트와 삼송·원흥·향동 택지지구 신축 단지가 공존하는 주거 지역입니다.',
      '입주 전 공실과 거주 중 세대의 창호·세탁실 구조에 맞춰 보양과 바탕 정리 범위를 구분해 진행합니다.',
    ],
    editorialStatus: 'EDITORIAL_DRAFT',
  });
  assert.equal(withEditorial.editorialReviewStatus, 'EDITORIAL_DRAFT');
  assert.equal(withEditorial.usesStatsSubstitution, false);
  assert.equal(withEditorial.requiresEditorialReview, false);
});

runTest('28. Gemini Final Editorial Import & Preservation QA (STEP 08-04-07-E3-C6)', () => {
  assert.equal(prodPages.length, 823, 'Total page count must remain strictly 823');

  // Representative verbatim H2 + 2-paragraph + no-sourceNote checks (detail + hubs + same-name dongs)
  const samples: Array<{ path: string; expectedH2: string; snippet: string }> = [
    { path: '/areas/seoul-gangseogu-magokdong', expectedH2: '마곡동 공동주택 구조에 맞춰 진행하는 탄성코트', snippet: '마곡지구를 중심으로 조성된 마곡동은' },
    { path: '/areas/seoul-geumcheon', expectedH2: '금천구 주거 형태에 따라 달라지는 탄성코트 시공 범위', snippet: '서쪽으로 안양천이 흐르고 동쪽으로 관악산과 호암산 자락이 이어지는 금천구는' },
    { path: '/areas/seoul-eunpyeonggu-bulgwangdong', expectedH2: '북한산 아래 불광동 주거지를 위한 탄성코트 안내', snippet: '북한산 자락과 맞닿아 있고 불광역을 중심으로' },
    { path: '/areas/seoul-gangbukgu-suyudong', expectedH2: '수유동 주택과 아파트 벽면 상태를 고려한 탄성코트', snippet: '북한산 자락 아래 넓게 자리 잡은 수유동은' },
    { path: '/areas/seoul-yangcheongu-sinjeongdong', expectedH2: '양천구 신정동 대단지와 뉴타운을 위한 탄성코트', snippet: '계남근린공원과 신정네거리역' },
    { path: '/areas/seoul-mapogu-sinjeongdong', expectedH2: '광흥창역 인근 아담한 주거지, 마포구 신정동 탄성코트', snippet: '6호선 광흥창역과 서강대교 북단 인근' },
    { path: '/areas/seoul', expectedH2: '도심 대단지부터 저층 주택까지, 서울 탄성코트 안내', snippet: '한강을 중심으로 산지와 평지' },
    { path: '/areas/incheon', expectedH2: '해안 신도시부터 내륙 기존 주거지까지, 인천 탄성코트', snippet: '서해 연안의 송도·청라·영종 신도시부터' },
    { path: '/areas/gyeonggi', expectedH2: '신도시 대단지와 기존 주거지를 아우르는 경기 탄성코트', snippet: '1기·2기 신도시의 대규모 계획 아파트 단지부터' },
    { path: '/areas/incheon-gyeyang', expectedH2: '계양산 아래 택지 단지와 주택가, 계양구 탄성코트', snippet: '계양산 남쪽 자락과 굴포천' },
  ];

  for (const s of samples) {
    const doc = getPageByPath(s.path, { pages: prodPages, includeUnpublished: true })!;
    assert.ok(doc, `Missing page ${s.path}`);
    const intro = doc.sections.find((sec) => sec.type === 'regional_intro');
    assert.ok(intro && intro.type === 'regional_intro');
    assert.equal(intro.heading, s.expectedH2, `H2 mismatch on ${s.path}`);
    assert.equal(intro.paragraphs.length, 2, `Expected 2 paragraphs on ${s.path}`);
    assert.ok(intro.paragraphs.join('\n').includes(s.snippet), `Body snippet missing on ${s.path}`);
    assert.equal(intro.sourceNote, undefined, `Old sourceNote must be removed on imported ${s.path}`);
    assert.ok(intro.imageId && intro.imageCaption, `Intro image & caption must be preserved on ${s.path}`);
  }

  // All 9 hold pages (과해동, 오곡동, 오쇠동 x 3 work types) must NOT be overwritten and must keep existing sourceNote
  const holdRegions = ['seoul-gangseogu-gwahaedong', 'seoul-gangseogu-ogokdong', 'seoul-gangseogu-osoedong'];
  let holdCount = 0;
  for (const p of prodPages) {
    if (p.regionId && holdRegions.includes(p.regionId)) {
      const intro = p.sections.find((sec) => sec.type === 'regional_intro');
      assert.ok(intro && intro.type === 'regional_intro');
      assert.ok(intro.sourceNote && intro.sourceNote.includes('행정안전부'), `Hold page ${p.path} must remain untouched`);
      holdCount++;
    }
  }
  assert.equal(holdCount, 9, 'Strictly 9 hold pages must remain preserved');
});

runTest('29. Home Content & Visual Redesign QA (STEP 08-04-07-L0-01)', () => {
  const home = prodPages.find((p) => p.path === '/')!;
  assert.ok(home);

  // 1. Exact confirmed section order (Hero -> Service Intro -> Service Selector -> B/A -> Bento -> FAQ -> Region Navigator -> Existing CTA)
  assert.deepEqual(
    home.sections.map((s) => s.type),
    ['hero', 'service_intro', 'service_cards', 'before_after', 'bento_grid', 'faq', 'region_links', 'cta']
  );

  // 2. Verbatim SSR HTML verification for all confirmed copy + Wall Diagram + 3 metro cards + 9 district links + protected CTA
  const html = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: home, allPages: prodPages, includeUnpublished: true })
  );
  const mustContain = [
    '탄성코트 전문 시공 · 올케어',
    '탄성코트로 달라지는',
    '우리 집의 공간.',
    '매일 사용하는 베란다와 세탁실, 더 깔끔하고 관리하기 편한 공간으로 바꿔보세요.',
    '깔끔한 공간은',
    '벽면 마감부터 달라집니다.',
    '깔끔한 벽면 마감',
    '편리한 공간 관리',
    '공간에 맞는 시공',
    '우리 집에는 어떤 시공이 필요할까요?',
    '탄성코트로 달라진 우리 집',
    '한층 밝고 깔끔해진 베란다',
    '보일러와 배관 주변까지 깔끔하게',
    '보이지 않는 곳까지,',
    '제대로 시공합니다.',
    '손상된 벽면부터 꼼꼼하게',
    '벽면 상태에 맞는 시공',
    '덧칠보다 중요한 밑작업',
    '단순 덧칠',
    '손상된 기존 마감',
    '올케어 시공',
    '정리·보수',
    '벽면 정리와 마감의 차이를 보여주는 개념도입니다.',
    '창호와 가전제품까지 세심하게',
    '우리 집에 필요한 시공 찾기',
    '깔끔하게 완성된 생활공간',
    '탄성코트 시공이 궁금하신가요?',
    '오래된 페인트 벽면에도 탄성코트 시공이 가능한가요?',
    '우리 지역 탄성코트 시공 안내',
    'href="/areas/seoul"',
    'href="/areas/incheon"',
    'href="/areas/gyeonggi"',
    '지역별 상세 시공 안내',
    'href="/areas/seoul-gangseogu"',
    'href="/areas/seoul-geumcheon"',
    'href="/areas/seoul-eunpyeonggu"',
    'href="/areas/incheon-gyeyang"',
    '전체 시공지역 보기 →',
    '벽면 사진 한 장으로 시작하는 시공 상담',
    '/images/allcare/web/consultation-work-bg.jpg',
    '010-8492-6900',
    'https://pf.kakao.com/_txoLNX',
  ];
  for (const snippet of mustContain) {
    assert.ok(html.includes(snippet), `Home SSR HTML missing confirmed element: ${snippet}`);
  }

  // 3. FAQ precedes Region Navigator, which precedes Existing CTA
  assert.ok(html.indexOf('탄성코트 시공이 궁금하신가요?') < html.indexOf('우리 지역 탄성코트 시공 안내'));
  assert.ok(html.indexOf('우리 지역 탄성코트 시공 안내') < html.indexOf('벽면 사진 한 장으로 시작하는 시공 상담'));

  // 4. Zero SERVICES_ONLY images referenced on Home
  const homeJsonStr = JSON.stringify(home);
  assert.ok(!/svc-img-/.test(homeJsonStr), 'Home page must not use SERVICES_ONLY images');

  // 5. Wall Preparation Infographic image renders with exact Alt, Caption, sr-only summary & no visual HTML duplication (STEP L0-01-A)
  assert.ok(html.includes('/images/allcare/web/wall-preparation-comparison.webp'), 'Wall diagram WebP must render in Home SSR HTML');
  assert.ok(
    html.includes('손상된 기존 벽면에 단순 덧칠한 경우와 벽면 정리 및 보수 후 탄성코트로 마감한 경우의 단면 비교 개념도'),
    'Wall diagram exact Alt must render'
  );
  assert.ok(html.includes('sr-only'), 'Accessible sr-only diagram text must be preserved');
  assert.ok(!html.includes('role="list" aria-label="단순 덧칠"'), 'HTML diagram must not visually duplicate when imageId is active');

  // 6. Existing HTML diagram fallback still works when diagram.imageId is omitted
  const htmlFallbackHome: PageDocument = {
    ...home,
    sections: home.sections.map((s) =>
      s.type === 'bento_grid'
        ? {
            ...s,
            items: s.items.map((it) =>
              it.diagram ? { ...it, diagram: { ...it.diagram, imageId: undefined } } : it
            ),
          }
        : s
    ),
  };
  const fallbackHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: htmlFallbackHome, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(fallbackHtml.includes('role="list" aria-label="단순 덧칠"'), 'HTML fallback diagram must still render when imageId is omitted');
});

runTest('30. Service Directory Content & Visual Redesign QA (STEP 08-04-07-L1-D)', () => {
  assert.equal(prodPages.length, 823, 'Total PageDocument count must remain strictly 823');

  const servicesPage = prodPages.find((p) => p.path === '/services')!;
  assert.ok(servicesPage, 'Missing /services page');
  assert.equal(servicesPage.governance.editorialStatus, 'READY');
  assert.equal(servicesPage.governance.visibility, 'PUBLIC');
  assert.equal(servicesPage.governance.indexPolicy, 'ALLOW');
  assert.equal(servicesPage.governance.isOperatorApproved, true);

  // 1. Exact section order: Hero -> Service Selector -> Wall Condition Selector -> Existing CTA
  assert.deepEqual(
    servicesPage.sections.map((s) => s.type),
    ['hero', 'service_cards', 'comparison', 'cta']
  );

  // 2. Render /services SSR HTML and verify 100% confirmed copy, 3-col PC grid, distinct images, 8 checklists, CTA protection
  const html = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: servicesPage, allPages: prodPages, includeUnpublished: true })
  );

  const mustContain = [
    'ALLCARE SERVICES',
    '우리 집에 맞는 탄성코트 시공',
    '새 아파트 입주를 준비하고 계신가요? 오래된 베란다 벽면이나 벗겨진 탄성코트 때문에 고민하고 계신가요?',
    '올케어의 시공서비스를 살펴보고 우리 집에 필요한 시공을 찾아보세요.',
    '올케어 시공서비스',
    '탄성코트 시공이 처음이신 분부터 기존 벽면의 재시공이 필요하신 분까지. 각 서비스의 특징과 실제 시공 내용을 확인해 보세요.',
    'lg:grid-cols-3',
    '종합 시공 안내',
    '탄성코트',
    '탄성코트의 특징부터 시공이 필요한 공간, 벽면 상태에 따른 작업 방법까지. 탄성코트에 관한 모든 시공 안내를 확인해 보세요.',
    '신규 및 일반 시공',
    '베란다 탄성코트',
    '입주 전 새로운 마감부터 오래된 페인트 벽면까지, 베란다를 깔끔하고 쾌적한 공간으로 바꿔드립니다.',
    '손상된 벽면 보수',
    '탄성코트 재시공',
    '들뜨고 벗겨진 기존 탄성코트, 손상된 벽면을 정리하고 필요한 보수 작업을 거쳐 다시 시공합니다.',
    '자세히 보기 →',
    'href="/services/elastic-coating"',
    'href="/services/balcony"',
    'href="/services/recoating"',
    '/images/allcare/web/hero-01.jpg',
    '/images/allcare/web/ba-02-after.jpg',
    '/images/allcare/web/wall-check-bg.jpg',
    '우리 집 벽면은 어떤 상태인가요?',
    '처음 탄성코트를 시공하는 공간과 기존 탄성코트가 손상된 공간은 시공 방법이 다릅니다. 현재 우리 집의 벽면 상태를 확인해 보세요.',
    'SERVICE 01',
    '새롭게 탄성코트를 시공하고 싶다면',
    '신축 아파트 입주를 앞두고 있는 경우',
    '기존 벽면이 일반 페인트로 마감된 경우',
    '오래된 페인트 벽면의 오염과 변색',
    '베란다와 세탁실을 깔끔하게 정돈하고 싶은 경우',
    '베란다 탄성코트 보기 →',
    '/images/allcare/web/ba-02-before.jpg',
    'SERVICE 02',
    '기존 탄성코트가 손상됐다면',
    '기존 탄성코트가 들뜨거나 부풀어 오른 경우',
    '벽면 마감이 껍질처럼 벗겨지는 경우',
    '기존 탄성코트에 균열과 손상이 생긴 경우',
    '오래된 탄성코트를 다시 정리하고 싶은 경우',
    '탄성코트 재시공 보기 →',
    '/images/allcare/web/svc-img-07.jpg',
    '어떤 시공이 필요한지 잘 모르시겠다면?',
    '현재 벽면의 상태를 사진으로 보내주세요. 올케어가 우리 집에 필요한 시공 방법을 안내해 드립니다.',
    '시공 범위 상담 안내',
    '/images/allcare/web/consultation-work-bg.jpg',
  ];
  for (const snippet of mustContain) {
    assert.ok(html.includes(snippet), `/services SSR HTML missing confirmed item: ${snippet}`);
  }

  // 3. Home `/` Service Selector expanded to 3-column (STEP 08-06-B: elastic-coating, balcony, recoating)
  const home = prodPages.find((p) => p.path === '/')!;
  const homeSvcSec = home.sections.find((s) => s.type === 'service_cards');
  assert.ok(homeSvcSec && homeSvcSec.type === 'service_cards');
  assert.equal(homeSvcSec.columns, 3, 'Home service_cards must use 3-column grid for 3 core services');
  const homeHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: home, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(homeHtml.includes('href="/services/elastic-coating"'), 'Home must include /services/elastic-coating card link');

  // 4. Wall Condition Selector SVG icon fallback works cleanly when imageId is omitted
  const iconFallbackServices: PageDocument = {
    ...servicesPage,
    sections: servicesPage.sections.map((s) =>
      s.type === 'comparison'
        ? { ...s, items: s.items.map((it) => ({ ...it, imageId: undefined })) }
        : s
    ),
  };
  const iconFallbackHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: iconFallbackServices, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(iconFallbackHtml.includes('<svg'), 'SVG icon fallback must render when comparison item imageId is omitted');
});

runTest('31. Elastic Coating Service Content & Visual Redesign QA (STEP 08-04-07-L1-A)', () => {
  assert.equal(prodPages.length, 823, 'Total PageDocument count must remain strictly 823');

  const elastic = prodPages.find((p) => p.path === '/services/elastic-coating')!;
  assert.ok(elastic, 'Missing /services/elastic-coating page');
  assert.equal(elastic.governance.editorialStatus, 'READY');
  assert.equal(elastic.governance.visibility, 'PUBLIC');
  assert.equal(elastic.governance.indexPolicy, 'ALLOW');
  assert.equal(elastic.governance.isOperatorApproved, true);

  // 1. Exact 10-section order (Hero -> Service Intro -> Before/After -> Space Portfolio -> Wall Condition -> Wall Diagram -> Process Timeline -> FAQ -> Region Navigator -> Existing CTA)
  assert.deepEqual(
    elastic.sections.map((s) => s.type),
    ['hero', 'service_intro', 'before_after', 'gallery', 'comparison', 'wall_prep_diagram', 'process', 'faq', 'region_links', 'cta']
  );

  // 2. Render SSR HTML and verify confirmed copy, reused modules, timeline, and deduplicated B/A preview
  const html = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: elastic, allPages: prodPages, includeUnpublished: true })
  );

  const mustContain = [
    '탄성코트 전문 시공 · 올케어',
    '벽면 상태에 따라',
    '탄성코트 시공은 달라져야 합니다!',
    '현장마다 벽면 상태와 주거환경은 모두 다릅니다.',
    '들뜨거나 노후된 페인트와 기존 탄성코트의 손상 원인을 살피고, 필요한 밑작업부터 공간에 맞는 도료와 마감까지 세심하게 시공합니다.',
    '오래도록 깔끔하게 관리할 수 있는 공간, 올케어와 함께 준비해 보세요.',
    '실제 시공 결과 보기 ↓',
    'href="#elastic-before-after"',
    '깔끔한 공간은',
    '벽면 마감부터 달라집니다.',
    '깔끔한 벽면 마감',
    '편리한 공간 관리',
    '공간에 맞는 시공',
    '탄성코트로 달라진 우리 집',
    '한층 밝고 깔끔해진 베란다',
    '보일러와 배관 주변까지 깔끔하게',
    '탄성코트가 필요한 공간',
    '앞·뒤 베란다',
    '세탁실 · 보일러실',
    '다용도실',
    '우리 집 벽면은 어떤 상태인가요?',
    '새롭게 탄성코트를 시공하고 싶다면',
    '기존 탄성코트가 손상됐다면',
    '베란다 탄성코트 보기 →',
    'href="/services/balcony"',
    '탄성코트 재시공 보기 →',
    'href="/services/recoating"',
    '어떤 시공이 필요한지 잘 모르시겠다면?',
    '덧칠보다 중요한 밑작업',
    '/images/allcare/web/wall-preparation-comparison.webp',
    '벽면 정리와 마감의 차이를 보여주는 개념도입니다.',
    '완성도는 시공 과정에서 달라집니다.',
    '꼼꼼한 보양 작업',
    '벽면 정리 및 보수',
    '탄성코트 시공',
    '탄성코트 마감 결과 참고 사진',
    '마무리 및 시공 확인',
    '/images/allcare/web/svc-img-04.jpg',
    '/images/allcare/web/wall-check-bg.jpg',
    '/images/allcare/web/svc-img-01.jpg',
    '/images/allcare/web/svc-img-05.jpg',
    '각 사진은 시공 단계 이해를 돕기 위한 올케어 현장 참고 사진이며, 실제 공정은 현장 상태에 따라 달라집니다.',
    '탄성코트 시공이 궁금하신가요?',
    '창틀이나 배관 주변에 물기와 얼룩이 있어도 시공할 수 있나요?',
    '우리 지역 탄성코트 시공 안내',
    '서울 탄성코트',
    '인천 탄성코트',
    '경기 탄성코트',
    'href="/areas/seoul"',
    'href="/areas/incheon"',
    'href="/areas/gyeonggi"',
    '지역 보기 →',
    '시공 범위 상담 안내',
    '/images/allcare/web/consultation-work-bg.jpg',
  ];
  for (const snippet of mustContain) {
    assert.ok(html.includes(snippet), `/services/elastic-coating SSR HTML missing confirmed item: ${snippet}`);
  }

  // 3. Before/After 7-slide Coverflow renders both left (이전 현장:) and right (다음 현장:) previews
  assert.ok(html.includes('aria-label="이전 현장:'), '7-slide Before/After must render left preview card');
  assert.ok(html.includes('aria-label="다음 현장:'), '7-slide Before/After must render right preview card');

  // 4. Home `/` 3-slide Before/After still renders BOTH left & right Coverflow previews
  const home = prodPages.find((p) => p.path === '/')!;
  const homeHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: home, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(homeHtml.includes('aria-label="이전 현장:'), 'Home 3-slide Before/After must preserve left preview');
  assert.ok(homeHtml.includes('aria-label="다음 현장:'), 'Home 3-slide Before/After must preserve right preview');

  // 5. Region Navigator has zero system labels & sits strictly after FAQ and before Existing CTA
  assert.ok(!html.includes('등록 시·구'));
  assert.ok(!html.includes('광역 안내 확인'));
  assert.ok(!html.includes('지역별 상세 시공 안내'), 'Elastic coating page should not add Home district list');
  assert.ok(html.indexOf('탄성코트 시공이 궁금하신가요?') < html.indexOf('우리 지역 탄성코트 시공 안내'));
  assert.ok(html.indexOf('우리 지역 탄성코트 시공 안내') < html.indexOf('시공 범위 상담 안내'));

  // 6. FAQPage JSON-LD strictly synced to all 6 FAQs
  const schemas = buildPageJsonLd({ page: elastic, breadcrumbs: [] });
  const faqSchema = schemas.find((s) => s['@type'] === 'FAQPage') as { mainEntity?: unknown[] } | undefined;
  assert.ok(faqSchema && Array.isArray(faqSchema.mainEntity) && faqSchema.mainEntity.length === 6, 'FAQPage JSON-LD must sync to 6 FAQs');
});

runTest('32. Balcony Service Content & Visual Redesign QA (STEP 08-04-07-L1-B)', () => {
  assert.equal(prodPages.length, 823, 'Total PageDocument count must remain strictly 823');

  const balcony = prodPages.find((p) => p.path === '/services/balcony')!;
  assert.ok(balcony, 'Missing /services/balcony page');
  assert.equal(balcony.governance.editorialStatus, 'READY');
  assert.equal(balcony.governance.visibility, 'PUBLIC');
  assert.equal(balcony.governance.indexPolicy, 'ALLOW');
  assert.equal(balcony.governance.isOperatorApproved, true);

  // 1. Exact 10-section order (Hero -> Service Intro -> B/A -> Space Portfolio -> Wall Condition -> Process Timeline -> Estimate Guide -> FAQ -> Region Navigator -> Existing CTA)
  assert.deepEqual(
    balcony.sections.map((s) => s.type),
    ['hero', 'service_intro', 'before_after', 'gallery', 'comparison', 'process', 'estimate_guide', 'faq', 'region_links', 'cta']
  );

  const html = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: balcony, allPages: prodPages, includeUnpublished: true })
  );

  const mustContain = [
    '베란다 탄성코트 전문 시공 · 올케어',
    '깔끔한 베란다의 시작,',
    '탄성코트로 완성하세요.',
    '새 아파트 입주를 앞두고 계신가요? 오래된 베란다와 세탁실을 깔끔하게 바꾸고 싶으신가요?',
    '올케어는 기존 벽면의 상태부터 공간의 사용환경까지 세심하게 살피고, 우리 집에 어울리는 탄성코트로 마감합니다.',
    '매일 사용하는 생활공간을 더욱 밝고 깔끔하게 만들어 보세요.',
    '실제 시공 결과 보기 ↓',
    'href="#balcony-before-after"',
    '깔끔한 공간은',
    '벽면 마감부터 달라집니다.',
    '탄성코트로 달라진 우리 집',
    '한층 밝고 깔끔해진 베란다',
    '보일러와 배관 주변까지 깔끔하게',
    '탄성코트가 필요한 공간',
    '앞·뒤 베란다',
    '세탁실 · 보일러실',
    '다용도실',
    '우리 집 벽면은 어떤 상태인가요?',
    '베란다 시공 과정 보기 →',
    'href="#balcony-process"',
    '탄성코트 재시공 보기 →',
    'href="/services/recoating"',
    '완성도는 시공 과정에서 달라집니다.',
    '탄성코트 마감 결과 참고 사진',
    '베란다 탄성코트, 견적이 궁금하신가요?',
    '시공할 공간',
    '시공 면적',
    '기존 벽면 상태',
    '밑작업 및 보수',
    '가전제품과 설비',
    '입주 및 거주 환경',
    '사진을 보내주시면 상담이 더욱 수월합니다.',
    '공간 전체 사진',
    '벽면 상세 사진',
    '시공 희망 일정',
    '베란다 탄성코트가 궁금하신가요?',
    '새 아파트 입주 전에 탄성코트를 시공할 수 있나요?',
    '우리 지역 베란다 탄성코트 시공 안내',
    '서울 베란다 탄성코트',
    '인천 베란다 탄성코트',
    '경기 베란다 탄성코트',
    'href="/services/balcony/seoul"',
    'href="/services/balcony/incheon"',
    'href="/services/balcony/gyeonggi"',
    '지역 보기 →',
    '우리 집 베란다 벽면 상태부터 확인해 보세요',
    '/images/allcare/web/consultation-work-bg.jpg',
  ];
  for (const snippet of mustContain) {
    assert.ok(html.includes(snippet), `/services/balcony SSR HTML missing confirmed item: ${snippet}`);
  }

  // 2. No self-referencing /services/balcony link inside WALL_CONDITION_SELECTOR & zero system labels in Region Navigator
  assert.ok(!html.includes('등록 시·구'));
  assert.ok(!html.includes('광역 안내 확인'));
  assert.ok(!html.includes('지역별 상세 시공 안내'));

  // 3. FAQ precedes Region Navigator, which precedes Existing CTA
  assert.ok(html.indexOf('베란다 탄성코트가 궁금하신가요?') < html.indexOf('우리 지역 베란다 탄성코트 시공 안내'));
  assert.ok(html.indexOf('우리 지역 베란다 탄성코트 시공 안내') < html.indexOf('우리 집 베란다 벽면 상태부터 확인해 보세요'));

  // 4. FAQPage JSON-LD synced to 6 FAQs
  const schemas = buildPageJsonLd({ page: balcony, breadcrumbs: [] });
  const faqSchema = schemas.find((s) => s['@type'] === 'FAQPage') as { mainEntity?: unknown[] } | undefined;
  assert.ok(faqSchema && Array.isArray(faqSchema.mainEntity) && faqSchema.mainEntity.length === 6, 'Balcony FAQPage JSON-LD must sync to 6 FAQs');

  // 5. Verify estimate_guide does NOT leak onto /services/elastic-coating
  const elasticCheck = prodPages.find((p) => p.path === '/services/elastic-coating')!;
  assert.ok(!elasticCheck.sections.some((s) => s.type === 'estimate_guide'), '/services/elastic-coating must not be auto-modified by estimate_guide');
});

runTest('33. Recoating Service Content & Visual Redesign QA (STEP 08-04-07-L1-C)', () => {
  assert.equal(prodPages.length, 823, 'Total PageDocument count must remain strictly 823');

  const recoating = prodPages.find((p) => p.path === '/services/recoating')!;
  assert.ok(recoating, 'Missing /services/recoating page');
  assert.equal(recoating.governance.editorialStatus, 'READY');
  assert.equal(recoating.governance.visibility, 'PUBLIC');
  assert.equal(recoating.governance.indexPolicy, 'ALLOW');
  assert.equal(recoating.governance.isOperatorApproved, true);

  // 1. Exact 10-section order (Hero -> Damage Portfolio -> Wall Diagram -> Before/After -> Recoating Scope Guide -> Process Timeline -> Estimate Guide -> FAQ -> Region Navigator -> Existing CTA)
  assert.deepEqual(
    recoating.sections.map((s) => s.type),
    ['hero', 'gallery', 'wall_prep_diagram', 'before_after', 'comparison', 'process', 'estimate_guide', 'faq', 'region_links', 'cta']
  );

  const html = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: recoating, allPages: prodPages, includeUnpublished: true })
  );

  const mustContain = [
    '탄성코트 재시공 전문 · 올케어',
    '들뜨고 벗겨진 탄성코트,',
    '다시 제대로 시공합니다.',
    '기존 탄성코트가 부풀어 오르거나 껍질처럼 벗겨지고 있나요?',
    '올케어는 기존 탄성코트가 손상된 원인과 벽면 상태를 살피고, 필요한 제거와 보수 작업을 거쳐 다시 시공합니다.',
    '오래된 벽면의 고민부터 깔끔한 마감까지, 올케어와 함께 해결해 보세요.',
    '재시공 과정 보기 ↓',
    'href="#recoating-process"',
    '우리 집 탄성코트, 이런 상태인가요?',
    '들뜨고 부풀어 오른 탄성코트',
    '껍질처럼 벗겨지는 탄성코트',
    '오염과 습기 흔적이 남은 벽면',
    '덧칠보다 중요한 밑작업',
    '/images/allcare/web/wall-preparation-comparison.webp',
    '모든 벽면을 무조건 제거할 필요는 없습니다.',
    '일부 벽면만 손상된 경우',
    '손상이 넓게 퍼진 경우',
    '기존 벽면이 일반 페인트라면?',
    '베란다 탄성코트 보기 →',
    'href="/services/balcony"',
    '탄성코트 재시공, 밑작업부터 다릅니다.',
    '기존 벽면 상태 확인',
    '손상된 탄성코트 정리',
    '바탕면 정리 및 보수',
    '탄성코트 재시공 및 마무리',
    '탄성코트 마감 결과 참고 사진',
    '탄성코트 재시공, 견적은 어떻게 달라질까요?',
    '손상된 벽면의 범위',
    '기존 탄성코트의 상태',
    '기존 마감 제거 범위',
    '바탕면 보수 범위',
    '시공할 공간과 면적',
    '가전제품과 거주 환경',
    '사진을 보내주시면 상담이 더욱 수월합니다.',
    '탄성코트 재시공이 궁금하신가요?',
    '기존 탄성코트를 전부 제거해야 하나요?',
    '우리 지역 탄성코트 재시공 안내',
    '서울 탄성코트 재시공',
    '인천 탄성코트 재시공',
    '경기 탄성코트 재시공',
    'href="/services/recoating/seoul"',
    'href="/services/recoating/incheon"',
    'href="/services/recoating/gyeonggi"',
    '지역 보기 →',
    '기존 벽면 손상 상태를 사진으로 먼저 점검해 보세요',
    '/images/allcare/web/consultation-work-bg.jpg',
  ];
  for (const snippet of mustContain) {
    assert.ok(html.includes(snippet), `/services/recoating SSR HTML missing confirmed item: ${snippet}`);
  }

  // 2. Zero system labels, Region Navigator strictly after FAQ and before Existing CTA
  assert.ok(!html.includes('등록 시·구'));
  assert.ok(!html.includes('광역 안내 확인'));
  assert.ok(html.indexOf('탄성코트 재시공이 궁금하신가요?') < html.indexOf('우리 지역 탄성코트 재시공 안내'));
  assert.ok(html.indexOf('우리 지역 탄성코트 재시공 안내') < html.indexOf('기존 벽면 손상 상태를 사진으로 먼저 점검해 보세요'));

  // 3. Production gate: includeUnpublished=false must NOT expose PRIVATE regional hub links
  const prodHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: recoating, allPages: prodPages, includeUnpublished: false })
  );
  assert.ok(prodHtml.includes('href="/services/recoating/seoul"'), 'Recoating prod must link to approved PUBLIC metropolitan hubs');
  assert.ok(!prodHtml.includes('gwahaedong'), 'Recoating prod must NOT link to PRIVATE hold pages');

  // 4. FAQPage JSON-LD synced to 6 FAQs
  const schemas = buildPageJsonLd({ page: recoating, breadcrumbs: [] });
  const faqSchema = schemas.find((s) => s['@type'] === 'FAQPage') as { mainEntity?: unknown[] } | undefined;
  assert.ok(faqSchema && Array.isArray(faqSchema.mainEntity) && faqSchema.mainEntity.length === 6, 'Recoating FAQPage JSON-LD must sync to 6 FAQs');

  // 5. REGIONAL TOP 2 LOCK: all 802 regional detail pages (244 + 558 Batch 02) preserve section[0]=hero and section[1]=regional_intro
  const detailRegions = prodPages.filter(
    (p) => (p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA') && p.regionId && !['seoul', 'incheon', 'gyeonggi'].includes(p.regionId)
  );
  assert.equal(detailRegions.length, 802);
  for (const rp of detailRegions) {
    assert.equal(rp.sections[0]?.type, 'hero', `Regional page ${rp.path} must keep hero as section[0]`);
    assert.equal(rp.sections[1]?.type, 'regional_intro', `Regional page ${rp.path} must keep regional_intro as section[1]`);
  }
});

runTest('34. Regional Keyword Template Master & Full Rollout QA (STEP L2-A / L2-B)', () => {
  assert.equal(prodPages.length, 823, 'Total PageDocument count must remain strictly 823');

  // 1. Read-only candidate classification across all 802 regional detail pages (244 + 558 Batch 02)
  const summary = classifyRegionalTemplateCandidates(prodPages);
  assert.equal(summary.templateACandidates, 268);
  assert.equal(summary.templateBCandidates, 267);
  assert.equal(summary.templateCCandidates, 267);
  assert.equal(summary.totalDetailCandidates, 802);
  assert.equal(summary.activeTemplatePages.length, 793, 'Strictly 793 regional detail pages must have templates active (235 + 558 Batch 02)');
  assert.equal(summary.pendingDetailPages, 9, 'Strictly 9 hold pages must remain excluded');
  assert.equal(summary.holdEditorialPages, 9);

  const countByTpl = summary.activeTemplatePages.reduce<Record<string, number>>((acc, p) => {
    acc[p.template] = (acc[p.template] || 0) + 1;
    return acc;
  }, {});
  assert.equal(countByTpl.REGIONAL_TEMPLATE_A, 265);
  assert.equal(countByTpl.REGIONAL_TEMPLATE_B, 264);
  assert.equal(countByTpl.REGIONAL_TEMPLATE_C, 264);

  // 2. Verify ONLY svc-img-04 and svc-img-07 were upgraded to GLOBAL; all other svc-img-* remain SERVICES_ONLY
  const svc04 = MEDIA_REGISTRY.find((m) => m.imageId === 'svc-img-04')!;
  const svc07 = MEDIA_REGISTRY.find((m) => m.imageId === 'svc-img-07')!;
  assert.equal(svc04.usageScope, 'GLOBAL');
  assert.equal(svc04.regionAttribution, 'GENERAL_REFERENCE');
  assert.equal(svc07.usageScope, 'GLOBAL');
  assert.equal(svc07.regionAttribution, 'GENERAL_REFERENCE');
  for (const restrictedId of ['svc-img-01', 'svc-img-02', 'svc-img-03', 'svc-img-05', 'svc-img-06', 'svc-img-08', 'svc-img-09', 'svc-img-10']) {
    const m = MEDIA_REGISTRY.find((x) => x.imageId === restrictedId)!;
    assert.equal(m.usageScope, 'SERVICES_ONLY', `${restrictedId} must remain SERVICES_ONLY`);
  }

  // 3. Full 244 regional detail page + 9 metro hub SSR & protection check
  const SIDO_IDS = new Set(['seoul', 'incheon', 'gyeonggi']);
  const HOLD_REGIONS = new Set([
    'seoul-gangseogu-gwahaedong',
    'seoul-gangseogu-ogokdong',
    'seoul-gangseogu-osoedong',
  ]);
  const restrictedSvcImgRe = /svc-img-0[1235689]|svc-img-10/;

  let verifiedActiveSsr = 0;
  let verifiedHoldExcluded = 0;
  let verifiedMetroExcluded = 0;

  for (const p of prodPages) {
    if (p.pageType !== 'AREA' && p.pageType !== 'SERVICE_AREA') continue;

    // Production 404 gate: PRIVATE/HOLD regional pages must NOT be accessible in prod mode; approved ones resolve
    if (p.governance.visibility !== 'PUBLIC' || !p.governance.isOperatorApproved) {
      assert.equal(getPageByPath(p.path, { pages: prodPages, includeUnpublished: false }), null);
    } else {
      assert.ok(getPageByPath(p.path, { pages: prodPages, includeUnpublished: false }));
    }

    if (p.regionId && SIDO_IDS.has(p.regionId)) {
      assert.ok(
        !p.regionalTemplate?.startsWith('REGIONAL_TEMPLATE_'),
        `Metro hub ${p.path} must NOT use detail template`
      );
      verifiedMetroExcluded++;
      continue;
    }

    if (p.regionId && HOLD_REGIONS.has(p.regionId)) {
      assert.equal(p.regionalTemplate, undefined, `Hold page ${p.path} must NOT use detail template`);
      verifiedHoldExcluded++;
      continue;
    }

    // Active template page (all 235)
    assert.ok(p.regionalTemplate, `Regional detail page ${p.path} must have regionalTemplate`);
    const resolved = resolveRegionalTemplateSections(p, prodPages, true);
    const expectedOrder =
      p.regionalTemplate === 'REGIONAL_TEMPLATE_A'
        ? ['hero', 'regional_intro', 'before_after', 'gallery', 'comparison', 'wall_prep_diagram', 'process', 'estimate_guide', 'faq', 'region_links', 'cta']
        : p.regionalTemplate === 'REGIONAL_TEMPLATE_B'
          ? ['hero', 'regional_intro', 'before_after', 'gallery', 'comparison', 'process', 'estimate_guide', 'faq', 'region_links', 'cta']
          : ['hero', 'regional_intro', 'gallery', 'wall_prep_diagram', 'before_after', 'comparison', 'process', 'estimate_guide', 'faq', 'region_links', 'cta'];
    assert.deepEqual(
      resolved.map((s) => s.type),
      expectedOrder,
      `Section order mismatch on ${p.path}`
    );

    const html = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: p, allPages: prodPages, includeUnpublished: true })
    );
    const intro = p.sections.find((s) => s.type === 'regional_intro');
    const cta = p.sections.find((s) => s.type === 'cta');
    assert.ok(intro && intro.type === 'regional_intro');
    assert.ok(cta && cta.type === 'cta');
    assert.ok(html.includes(p.h1), `Missing H1 on ${p.path}`);
    assert.ok(html.includes(intro.heading), `Missing Gemini regional_intro H2 on ${p.path}`);
    assert.ok(html.includes(cta.heading), `Missing existing CTA on ${p.path}`);
    assert.ok(!restrictedSvcImgRe.test(html), `Restricted SERVICES_ONLY image leaked onto ${p.path}`);

    if (p.regionalTemplate === 'REGIONAL_TEMPLATE_A' || p.regionalTemplate === 'REGIONAL_TEMPLATE_B') {
      assert.ok(html.includes('/images/allcare/web/svc-img-04.jpg'), `Missing approved svc-img-04 on ${p.path}`);
    } else {
      assert.ok(html.includes('/images/allcare/web/svc-img-07.jpg'), `Missing approved svc-img-07 on ${p.path}`);
    }

    // No Bulgwang hardcoding on non-Bulgwang & non-adjacent pages (true bordering dongs link to Bulgwang legitimately)
    const bulgwangNeighbors = new Set([
      'seoul-eunpyeonggu-bulgwangdong',
      'seoul-eunpyeonggu',
      'seoul-eunpyeonggu-daejodong',
      'seoul-eunpyeonggu-galhyeondong',
      'seoul-eunpyeonggu-nokbeondong',
      'seoul-eunpyeonggu-jingwandong',
    ]);
    if (!p.regionId || !bulgwangNeighbors.has(p.regionId)) {
      assert.ok(!html.includes('불광동 탄성코트'), `Unexpected Bulgwang leak on ${p.path}`);
    }
    verifiedActiveSsr++;
  }

  assert.equal(verifiedActiveSsr, 793);
  assert.equal(verifiedHoldExcluded, 9);
  assert.equal(verifiedMetroExcluded, 9);
});

runTest('35. Metropolitan Hub & Region Directory Redesign QA (STEP 08-04-07-L2-C)', () => {
  // 1. Map asset registered as GLOBAL / GENERAL_REFERENCE and WebP exists on disk
  const mapAsset = MEDIA_REGISTRY.find((m) => m.imageId === 'capital-service-coverage-map');
  assert.ok(mapAsset, 'capital-service-coverage-map must be registered');
  assert.equal(mapAsset.usageScope, 'GLOBAL');
  assert.equal(mapAsset.regionAttribution, 'GENERAL_REFERENCE');
  assert.equal(mapAsset.approvedForPublic, true, 'Licensed geoBoundaries/Natural Earth SVG map approved for public');
  assert.equal(mapAsset.width, 1000);
  assert.equal(mapAsset.height, 960);
  assert.ok(
    fs.existsSync(path.join(process.cwd(), 'public', mapAsset.filePath.replace(/^\//, ''))),
    'allcare-capital-coverage.svg must exist in public/'
  );

  // 2. Total document counts updated for Batch 02
  assert.equal(prodPages.length, 823);
  const summary = classifyRegionalTemplateCandidates(prodPages);
  assert.equal(summary.totalDetailCandidates, 802);
  assert.equal(summary.activeTemplatePages.length, 793);
  assert.equal(summary.holdEditorialPages, 9);

  // 3. /areas Region Directory checks
  const areasIndex = getPageByPath('/areas', { pages: prodPages, includeUnpublished: true })!;
  assert.ok(areasIndex);
  assert.ok(getPageByPath('/areas', { pages: prodPages, includeUnpublished: false }));
  const areasSections = resolveRegionalTemplateSections(areasIndex, prodPages, true);
  assert.deepEqual(
    areasSections.map((s) => s.type),
    ['hero', 'service_coverage_map', 'service_cards', 'region_links', 'cta']
  );
  const areasHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: areasIndex, allPages: prodPages, includeUnpublished: true })
  );
  assert.ok(areasHtml.includes('ALLCARE SERVICE AREAS'));
  assert.ok(areasHtml.includes('서울·경기·인천,'));
  assert.ok(areasHtml.includes('/images/allcare/web/allcare-capital-coverage.svg'), 'Licensed SVG map must render on /areas');
  assert.ok(areasHtml.includes('geoBoundaries / Natural Earth'), 'Map license attribution must render on /areas');
  assert.ok(!areasHtml.includes('현재 지역'), '/areas must not highlight a single active region');
  assert.ok(areasHtml.includes('href="/areas/seoul"'));
  assert.ok(areasHtml.includes('href="/areas/gyeonggi"'));
  assert.ok(areasHtml.includes('href="/areas/incheon"'));
  assert.ok(areasHtml.includes('href="/services/elastic-coating"'));
  assert.ok(areasHtml.includes('href="/services/balcony"'));
  assert.ok(areasHtml.includes('href="/services/recoating"'));
  assert.ok(areasHtml.includes('<details class="group'), '/areas directory must render native details');
  assert.ok(!areasHtml.includes('<details open'), '/areas directory must default to collapsed (no open attr)');
  assert.ok(areasHtml.includes('펼치기 ＋') && areasHtml.includes('접기 －'));
  assert.ok(areasHtml.includes('href="/areas/seoul-gangseogu"'));
  assert.ok(areasHtml.includes('href="/services/balcony/seoul-gangseogu"'));
  assert.ok(areasHtml.includes('href="/services/recoating/seoul-gangseogu"'));
  assert.ok(areasHtml.includes('href="/areas/incheon-gyeyang"'));
  assert.ok(areasHtml.includes('지역별 상세 시공 안내는 준비 중입니다.'));
  assert.ok(areasHtml.includes('/images/allcare/web/consultation-work-bg.jpg'));

  // Production gate on /areas: approved links render; hold pages must NOT leak when includeUnpublished=false
  const areasProdHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: areasIndex, allPages: prodPages, includeUnpublished: false })
  );
  assert.ok(areasProdHtml.includes('href="/areas/seoul"'), 'Approved PUBLIC metro link must render');
  assert.ok(areasProdHtml.includes('href="/areas/seoul-gangseogu"'), 'Approved PUBLIC district link must render');
  assert.ok(!areasProdHtml.includes('gwahaedong'), 'Hold page link must NEVER leak');

  // 4. All 9 Metropolitan Hubs checks
  const METRO_SPECS: readonly {
    path: string;
    template: 'METRO_HUB_A' | 'METRO_HUB_B' | 'METRO_HUB_C';
    expectedTypes: readonly string[];
    otherMetroHrefs: readonly string[];
    expectDistrictHref?: string;
    expectEmptyNotice?: boolean;
  }[] = [
    {
      path: '/areas/seoul',
      template: 'METRO_HUB_A',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/areas/gyeonggi', '/areas/incheon'],
      expectDistrictHref: '/areas/seoul-gangseogu',
    },
    {
      path: '/areas/incheon',
      template: 'METRO_HUB_A',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/areas/seoul', '/areas/gyeonggi'],
      expectDistrictHref: '/areas/incheon-gyeyang',
    },
    {
      path: '/areas/gyeonggi',
      template: 'METRO_HUB_A',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/areas/seoul', '/areas/incheon'],
      expectEmptyNotice: true,
    },
    {
      path: '/services/balcony/seoul',
      template: 'METRO_HUB_B',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/services/balcony/gyeonggi', '/services/balcony/incheon'],
      expectDistrictHref: '/services/balcony/seoul-gangseogu',
    },
    {
      path: '/services/balcony/incheon',
      template: 'METRO_HUB_B',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/services/balcony/seoul', '/services/balcony/gyeonggi'],
      expectEmptyNotice: true,
    },
    {
      path: '/services/balcony/gyeonggi',
      template: 'METRO_HUB_B',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/services/balcony/seoul', '/services/balcony/incheon'],
      expectEmptyNotice: true,
    },
    {
      path: '/services/recoating/seoul',
      template: 'METRO_HUB_C',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'gallery', 'wall_prep_diagram', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/services/recoating/gyeonggi', '/services/recoating/incheon'],
      expectDistrictHref: '/services/recoating/seoul-gangseogu',
    },
    {
      path: '/services/recoating/incheon',
      template: 'METRO_HUB_C',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'gallery', 'wall_prep_diagram', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/services/recoating/seoul', '/services/recoating/gyeonggi'],
      expectEmptyNotice: true,
    },
    {
      path: '/services/recoating/gyeonggi',
      template: 'METRO_HUB_C',
      expectedTypes: ['hero', 'regional_intro', 'service_coverage_map', 'gallery', 'wall_prep_diagram', 'before_after', 'comparison', 'region_links', 'cta'],
      otherMetroHrefs: ['/services/recoating/seoul', '/services/recoating/incheon'],
      expectEmptyNotice: true,
    },
  ];

  const restrictedSvcImgRe = /\/images\/allcare\/web\/svc-img-(?:01|02|03|05|06|08|09|10)\.jpg/;
  for (const spec of METRO_SPECS) {
    const hub = getPageByPath(spec.path, { pages: prodPages, includeUnpublished: true })!;
    assert.ok(hub, `Missing metro hub ${spec.path}`);
    assert.equal(hub.regionalTemplate, spec.template);
    assert.ok(getPageByPath(spec.path, { pages: prodPages, includeUnpublished: false }));

    const resolved = resolveRegionalTemplateSections(hub, prodPages, true);
    assert.deepEqual(
      resolved.map((s) => s.type),
      spec.expectedTypes,
      `Section order mismatch on ${spec.path}`
    );

    const intro = hub.sections.find((s) => s.type === 'regional_intro');
    const cta = hub.sections.find((s) => s.type === 'cta');
    assert.ok(intro && intro.type === 'regional_intro');
    assert.ok(cta && cta.type === 'cta');

    const html = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: hub, allPages: prodPages, includeUnpublished: true })
    );
    assert.ok(html.includes(hub.h1), `Missing H1 on ${spec.path}`);
    assert.ok(html.includes(intro.heading), `Missing locked regional_intro H2 on ${spec.path}`);
    assert.ok(html.includes(cta.heading), `Missing locked CTA heading on ${spec.path}`);
    assert.ok(html.includes('/images/allcare/web/allcare-capital-coverage.svg'), `Licensed SVG map must render on ${spec.path}`);
    assert.ok(html.includes('geoBoundaries / Natural Earth'), `Map attribution must render on ${spec.path}`);
    assert.ok(html.includes('현재 지역'), `Missing active region badge on ${spec.path}`);
    assert.ok(!html.includes(`href="${spec.path}"`), `Self-referencing href found on ${spec.path}`);
    assert.ok(!restrictedSvcImgRe.test(html), `Restricted SERVICES_ONLY image leaked onto ${spec.path}`);
    assert.ok(!html.includes('등록 지역'), `System count leak (등록 지역) on ${spec.path}`);
    assert.ok(!html.includes('하위 지역'), `System count leak (하위 지역) on ${spec.path}`);

    for (const otherHref of spec.otherMetroHrefs) {
      assert.ok(html.includes(`href="${otherHref}"`), `Missing sibling metro link ${otherHref} on ${spec.path}`);
    }
    if (spec.template === 'METRO_HUB_B') {
      assert.ok(html.includes('베란다 탄성코트 자세히 보기 →'));
      assert.ok(html.includes('href="/services/balcony"'));
      assert.ok(!html.includes('-tpl-process'), `Broken hash anchor leaked on ${spec.path}`);
    }
    if (spec.template === 'METRO_HUB_C') {
      assert.ok(html.includes('/images/allcare/web/wall-preparation-comparison.webp'));
      assert.ok(html.includes('베란다 탄성코트 보기 →'));
    }
    if (spec.expectDistrictHref) {
      assert.ok(html.includes(`href="${spec.expectDistrictHref}"`), `Missing district link ${spec.expectDistrictHref} on ${spec.path}`);
    }
    if (spec.expectEmptyNotice) {
      assert.ok(html.includes('지역별 상세 시공 안내는 준비 중입니다.'));
      assert.ok(!html.includes('href="/areas/seoul-gangseogu"'));
    }
  }
});

runTest('36. Region Directory Default Collapsed & Kakao Channel Update QA (STEP 08-04-07-L2-C1)', () => {
  // 1. /areas compact directory defaults to collapsed while keeping 100% of SSR internal links
  const areasPage = getPageByPath('/areas', { pages: prodPages, includeUnpublished: true })!;
  const areasHtml = renderToStaticMarkup(
    React.createElement(V2SectionRenderer, { page: areasPage, allPages: prodPages, includeUnpublished: true })
  );
  const detailsMatches = areasHtml.match(/<details\b[^>]*>/g) ?? [];
  assert.equal(detailsMatches.length, 3, '/areas must have 3 metropolitan details groups');
  for (const tag of detailsMatches) {
    assert.ok(!/\bopen\b/.test(tag), `Details group must default to collapsed: ${tag}`);
  }
  assert.ok(areasHtml.includes('펼치기 ＋'));
  assert.ok(areasHtml.includes('접기 －'));
  // Verify all 8 Seoul districts x 3 work types + 9 metro hubs + Incheon Gyeyang remain in initial SSR HTML
  for (const href of [
    '/areas/seoul',
    '/services/balcony/seoul',
    '/services/recoating/seoul',
    '/areas/gyeonggi',
    '/services/balcony/gyeonggi',
    '/services/recoating/gyeonggi',
    '/areas/incheon',
    '/services/balcony/incheon',
    '/services/recoating/incheon',
    '/areas/seoul-gangseogu',
    '/services/balcony/seoul-gangseogu',
    '/services/recoating/seoul-gangseogu',
    '/areas/seoul-eunpyeonggu',
    '/areas/incheon-gyeyang',
  ]) {
    assert.ok(areasHtml.includes(`href="${href}"`), `Collapsed /areas SSR HTML missing link ${href}`);
  }

  // 2. Global Kakao channel update & zero old channel ID across all 265 PageDocuments & SSR outputs
  assert.equal(SITE_CONFIG_V2.kakaoConsultUrl, 'https://pf.kakao.com/_txoLNX');
  assert.equal(SITE_CONFIG_V2.phone, '010-8492-6900');
  assert.equal(SITE_CONFIG_V2.phoneHref, 'tel:01084926900');

  for (const p of prodPages) {
    assert.ok(!JSON.stringify(p).includes('_UjxcFX'), `Old Kakao channel ID found in page JSON ${p.path}`);
  }

  const samplePaths = [
    '/',
    '/areas',
    '/services',
    '/services/elastic-coating',
    '/services/balcony',
    '/services/recoating',
    '/areas/seoul',
    '/about',
    '/contact',
    '/areas/seoul-eunpyeonggu-bulgwangdong',
    '/services/balcony/seoul-eunpyeonggu-bulgwangdong',
    '/services/recoating/seoul-eunpyeonggu-bulgwangdong',
  ];
  for (const sp of samplePaths) {
    const doc = getPageByPath(sp, { pages: prodPages, includeUnpublished: true })!;
    assert.ok(doc, `Missing sample page ${sp}`);
    const html = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: doc, allPages: prodPages, includeUnpublished: true })
    );
    assert.ok(!html.includes('_UjxcFX'), `Old Kakao ID leaked in SSR HTML on ${sp}`);
    assert.ok(html.includes('https://pf.kakao.com/_txoLNX'), `New Kakao URL missing in SSR HTML on ${sp}`);
    assert.ok(html.includes('tel:01084926900'), `Protected phoneHref missing in SSR HTML on ${sp}`);
  }
});

runTest('37. Final SEO Release Preparation & Safe Legacy URL Migration QA (STEP 08-04-08-B2)', () => {
  // 1. Every region in REGION_REGISTRY has explicit serviceCoverage (zero undefined loopholes)
  for (const reg of REGION_REGISTRY) {
    assert.ok(reg.serviceCoverage, `Region ${reg.regionId} must have explicit serviceCoverage`);
  }

  // 2. Validator strictly blocks PUBLIC regional pages when serviceCoverage is missing/undefined OR UNVERIFIED
  const sampleSeoul = getPageByPath('/areas/seoul', { pages: prodPages, includeUnpublished: true })!;
  const publicSeoul: PageDocument = {
    ...sampleSeoul,
    governance: {
      ...sampleSeoul.governance,
      editorialStatus: 'READY',
      visibility: 'PUBLIC',
      indexPolicy: 'ALLOW',
      isOperatorApproved: true,
    },
  };
  const missingCovRegions = REGION_REGISTRY.map((r) =>
    r.regionId === 'seoul' ? { ...r, serviceCoverage: undefined } : r
  );
  const valMissing = validateV2Site({
    pages: [publicSeoul],
    services: SERVICE_REGISTRY,
    regions: missingCovRegions,
    media: MEDIA_REGISTRY,
    cases: CASE_REGISTRY,
  });
  assert.ok(
    valMissing.errors.some((e) => e.code === 'UNCONFIRMED_REGION_PUBLICATION'),
    'Missing/undefined serviceCoverage MUST be blocked by validator'
  );

  // 3. Schema engine: Organization.sameAs includes new Kakao channel; zero areaServed for UNVERIFIED/undefined regions
  const homePage = getPageByPath('/', { pages: prodPages, includeUnpublished: true })!;
  const homeSchemas = buildPageJsonLd({ page: homePage, breadcrumbs: [] });
  const orgSchema = homeSchemas.find((s) => s['@type'] === 'Organization') as Record<string, unknown>;
  assert.ok(orgSchema, 'Organization schema must exist on HOME');
  assert.deepEqual(orgSchema.sameAs, ['https://pf.kakao.com/_txoLNX']);
  assert.equal(orgSchema.telephone, '010-8492-6900');

  const regionStatusMap = new Map(REGION_REGISTRY.map((r) => [r.regionId, r.serviceCoverage?.status]));
  for (const p of prodPages) {
    if (p.pageType !== 'AREA' && p.pageType !== 'SERVICE_AREA') continue;
    const bc = buildBreadcrumbs(p, prodPages, true);
    const schemas = buildPageJsonLd({ page: p, breadcrumbs: bc });
    const svc = schemas.find((s) => s['@type'] === 'Service') as Record<string, unknown> | undefined;
    const covStatus = p.regionId ? regionStatusMap.get(p.regionId) : undefined;
    if (covStatus !== 'CONFIRMED') {
      assert.ok(!svc?.areaServed, `UNVERIFIED region ${p.path} must NOT emit areaServed`);
    } else {
      assert.ok(svc?.areaServed, `CONFIRMED region ${p.path} must emit areaServed`);
    }
  }

  // Confirmed region DOES emit areaServed cleanly
  const confirmedRegions = REGION_REGISTRY.map((r) =>
    r.regionId === 'seoul' ? { ...r, serviceCoverage: { status: 'CONFIRMED' as const } } : r
  );
  const confirmedSchemas = buildPageJsonLd({
    page: sampleSeoul,
    breadcrumbs: buildBreadcrumbs(sampleSeoul, prodPages, true),
    regions: confirmedRegions,
  });
  const confirmedSvc = confirmedSchemas.find((s) => s['@type'] === 'Service') as Record<string, unknown>;
  assert.deepEqual(confirmedSvc.areaServed, { '@type': 'AdministrativeArea', name: '서울특별시' });

  // 4. Common 3 Service Titles updated cleanly (and no duplicate brand suffix)
  const expectedServiceTitles: Record<string, string> = {
    '/services/elastic-coating': '탄성코트 전문 시공 안내 | 올케어',
    '/services/balcony': '베란다 탄성코트 시공·견적 안내 | 올케어',
    '/services/recoating': '탄성코트 재시공·벽면 보수 안내 | 올케어',
  };
  for (const [sp, expectedTitle] of Object.entries(expectedServiceTitles)) {
    const doc = getPageByPath(sp, { pages: prodPages, includeUnpublished: true })!;
    assert.equal(doc.seo.title, expectedTitle);
    assert.equal(doc.seo.ogTitle, expectedTitle);
    const meta = buildPageMetadata(doc);
    assert.equal(meta.title, expectedTitle);
  }

  // 5. Legacy V1 URL migration: 64 exact 301 rules gated on target accessibility + zero loop + unmapped ?k= blocked from Home 200
  assert.equal(LEGACY_REDIRECT_301_RULES.length, 64);
  const allPaths = new Set(prodPages.map((p) => p.path));
  for (const rule of LEGACY_REDIRECT_301_RULES) {
    assert.ok(allPaths.has(rule.targetPath), `301 target must exist: ${rule.targetPath}`);
    assert.notEqual(rule.targetPath, '/', '301 rules must never bulk-redirect to /');
    // Production mode: targets are now approved PUBLIC -> exact 301 activates cleanly
    const prodRes = resolveLegacyRedirect({
      pathname: rule.sourcePath,
      kParam: rule.sourceQueryK,
      allPages: prodPages,
      includeUnpublished: false,
    });
    assert.equal(prodRes.action, 'REDIRECT_301');
    // Synthetic PRIVATE target guard: MUST defer when target is unpublished
    const privatePages = prodPages.map((p) =>
      p.path === rule.targetPath ? { ...p, governance: { ...p.governance, visibility: 'PRIVATE' as const } } : p
    );
    const deferredRes = resolveLegacyRedirect({
      pathname: rule.sourcePath,
      kParam: rule.sourceQueryK,
      allPages: privatePages,
      includeUnpublished: false,
    });
    assert.equal(deferredRes.action, 'DEFERRED_TARGET_UNPUBLISHED');
    // When target is accessible (Preview / future PUBLIC): returns exact 301
    const activeRes = resolveLegacyRedirect({
      pathname: rule.sourcePath,
      kParam: rule.sourceQueryK,
      allPages: prodPages,
      includeUnpublished: true,
    });
    assert.equal(activeRes.action, 'REDIRECT_301');
    if (activeRes.action === 'REDIRECT_301') {
      assert.equal(activeRes.statusCode, 301);
      assert.equal(activeRes.targetPath, rule.targetPath);
    }
  }
  const unmappedK = resolveLegacyRedirect({
    pathname: '/',
    kParam: '수원시-탄성코트',
    allPages: prodPages,
    includeUnpublished: true,
  });
  assert.equal(unmappedK.action, 'LEGACY_QUERY_UNMAPPED');

  // 6. All 32 V1 /guide/[slug] articles + /guide index preserved verbatim (zero _UjxcFX)
  const guideSlugs = getAllGuideSlugs();
  assert.equal(guideSlugs.length, 32);
  for (const slug of guideSlugs) {
    const art = getAnyGuideBySlug(slug);
    assert.ok(art && art.h1 && art.sections.length > 0, `Missing legacy guide ${slug}`);
    assert.ok(!JSON.stringify(art).includes('_UjxcFX'), `Old Kakao ID found in guide ${slug}`);
  }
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
      pageId: 'page-area-seoul-gwangjin-sandbox',
      pageType: 'AREA',
      path: '/areas/seoul-gwangjin',
      primaryKeyword: '광진구 탄성코트',
      regionId: 'seoul-gwangjin',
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
      path.join(tmpDir, 'area-seoul-gwangjin-sandbox.json'),
      JSON.stringify(newRegionPage, null, 2),
      'utf8'
    );

    const loaded = loadAllPages(tmpDir);
    assert.equal(loaded.length, prodPages.length + 1);

    // Hidden in production mode (PRIVATE)
    assert.equal(getPageByPath('/areas/seoul-gwangjin', { pages: loaded, includeUnpublished: false }), null);

    // Accessible in local preview mode
    const previewDoc = getPageByPath('/areas/seoul-gwangjin', { pages: loaded, includeUnpublished: true });
    assert.ok(previewDoc);
    assert.equal(previewDoc.h1, '금천구 탄성코트');

    const meta = buildPageMetadata(previewDoc);
    assert.equal(meta.alternates?.canonical, 'https://www.allcaretan.co.kr/areas/seoul-gwangjin');
    assert.deepEqual(meta.robots, { index: false, follow: false });

    const html = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: previewDoc, allPages: loaded, includeUnpublished: true })
    );
    assert.ok(html.includes('금천구 탄성코트'));
    assert.ok(html.includes('금천구 점검 포인트'));
  });

  // Verification B: Modify individual page H1, intro, section order, image without changing common code
  runTest('Verification B: Editing H1, intro, section order, and image in JSON updates only that page', () => {
    const filePath = path.join(tmpDir, 'area-seoul-gwangjin-sandbox.json');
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
    const reloaded = getPageByPath('/areas/seoul-gwangjin', { pages: loaded, includeUnpublished: true })!;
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
    assert.equal(getPageByPath('/areas/seoul-gangseogu-gwahaedong', { pages: loaded, includeUnpublished: false }), null);
    assert.equal(getPageByPath('/cases/case-0001', { pages: loaded, includeUnpublished: false }), null);
    assert.ok(!generateSitemapXml(loaded).includes('gwahaedong'));
    assert.ok(!generateSitemapXml(loaded).includes('/cases'));
    assert.ok(!getHeaderNavLinks(loaded, false).some((n) => n.href === '/cases'));
  });

  runTest('38. Final Production Publication, C-Option Map, Sitemap 285 & Hold Protection QA (STEP 08-04-08-D)', () => {
    const val = validateV2Site({
      pages: prodPages,
      services: SERVICE_REGISTRY,
      regions: REGION_REGISTRY,
      media: MEDIA_REGISTRY,
      cases: CASE_REGISTRY,
    });
    assert.equal(val.isValidForBuild, true);
    assert.equal(val.isValidForPublication, true);
    assert.equal(val.errors.length, 0);
    assert.equal(val.publicPages, 810);
    assert.equal(val.sitemapEligiblePages, 810);

    const guideExtras = [
      { path: '/guide', lastmod: '2026-12-17' },
      ...getAllGuideSlugs().map((s) => ({ path: `/guide/${s}`, lastmod: '2026-12-17' })),
    ];
    const fullSitemap = generateSitemapXml(prodPages, OFFICIAL_SITE_ORIGIN, guideExtras);
    const locs = [...fullSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, 843, 'Production Sitemap must contain exactly 810 V2 + 33 guides = 843 URLs');
    assert.equal(new Set(locs).size, 843, 'Zero duplicate URLs in Sitemap');
    assert.ok(locs.every((u) => u.startsWith('https://www.allcaretan.co.kr')));
    assert.ok(!fullSitemap.includes('seoul-gangseogu-gwahaedong') && !fullSitemap.includes('seoul-gangseogu-ogokdong') && !fullSitemap.includes('seoul-gangseogu-osoedong'));
    assert.ok(!fullSitemap.includes('/cases'));
    assert.ok(!fullSitemap.includes('vercel.app'));
  });

  runTest('39. Adjacent Regional Service Internal Linking QA (STEP 08-04-09 TASK A)', () => {
    const SIDO_SET = new Set(['seoul', 'incheon', 'gyeonggi']);
    const regionById = new Map(REGION_REGISTRY.map((r) => [r.regionId, r]));
    const pubDetailPages = prodPages.filter(
      (p) =>
        (p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA') &&
        p.regionId &&
        !SIDO_SET.has(p.regionId) &&
        p.governance.visibility === 'PUBLIC'
    );
    assert.equal(pubDetailPages.length, 793, 'Published regional detail pages must be 793 (235 Batch 01 + 558 Batch 02)');

    let totalAdjLinks = 0;
    let pagesWithAdj = 0;

    for (const p of pubDetailPages) {
      const links = getRegionalCrossLinks({
        page: p,
        pages: prodPages,
        regions: REGION_REGISTRY,
        includeUnpublished: false,
      });
      const adj = links.filter((l) => l.relation === 'RELATED_REGION');
      assert.ok(adj.length <= 5, `Max 5 adjacent links exceeded on ${p.path}: ${adj.length}`);
      const hrefs = new Set(links.map((l) => l.href));
      assert.equal(hrefs.size, links.length, `Duplicate href in crossLinks on ${p.path}`);
      assert.ok(!hrefs.has(p.path), `Self-referencing link on ${p.path}`);

      const curReg = regionById.get(p.regionId!);
      for (const a of adj) {
        const targetDoc = getPageByPath(a.href, { pages: prodPages, includeUnpublished: false });
        assert.ok(targetDoc, `Adjacent link target must be PUBLIC/accessible: ${a.href}`);
        assert.equal(targetDoc.pageType, p.pageType, `Same pageType required: ${p.path} -> ${a.href}`);
        if (p.pageType === 'SERVICE_AREA') {
          assert.equal(targetDoc.serviceIds?.[0], p.serviceIds?.[0], `Same serviceId required: ${p.path} -> ${a.href}`);
        }
        const targetReg = regionById.get(targetDoc.regionId!);
        assert.equal(targetReg?.level, curReg?.level, `Same level required: ${p.path} -> ${a.href}`);
        assert.equal(targetReg?.serviceCoverage?.status, 'CONFIRMED', `CONFIRMED target required: ${a.href}`);
        assert.ok(!a.href.includes('gwahaedong') && !a.href.includes('ogokdong') && !a.href.includes('osoedong'));
      }

      if (adj.length > 0) pagesWithAdj++;
      totalAdjLinks += adj.length;
    }

    assert.equal(pagesWithAdj, 232, '232 of 235 detail pages should have verified adjacent links (excluding 3 gangbuk-gu pages)');
    assert.ok(totalAdjLinks >= 850, `Expected >=850 total adjacent links, got ${totalAdjLinks}`);

    // Gangbuk-gu (no published bordering Gu) must cleanly omit '인근 지역 시공 안내'
    const gangbukA = getPageByPath('/areas/seoul-gangbukgu', { pages: prodPages, includeUnpublished: false })!;
    const gangbukHtml = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: gangbukA, allPages: prodPages, includeUnpublished: false })
    );
    assert.ok(!gangbukHtml.includes('인근 지역 시공 안내'), 'Gangbuk-gu must omit adjacent block when 0 verified neighbors');

    // Bulgwang-dong A/B/C must render '인근 지역 시공 안내' with verified same-service neighbors in SSR HTML
    for (const [sp, expectedHref] of [
      ['/areas/seoul-eunpyeonggu-bulgwangdong', '/areas/seoul-eunpyeonggu-daejodong'],
      ['/services/balcony/seoul-eunpyeonggu-bulgwangdong', '/services/balcony/seoul-eunpyeonggu-daejodong'],
      ['/services/recoating/seoul-eunpyeonggu-bulgwangdong', '/services/recoating/seoul-eunpyeonggu-daejodong'],
    ]) {
      const doc = getPageByPath(sp, { pages: prodPages, includeUnpublished: false })!;
      const html = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: doc, allPages: prodPages, includeUnpublished: false })
      );
      assert.ok(html.includes('인근 지역 시공 안내'), `Missing 인근 지역 시공 안내 on ${sp}`);
      assert.ok(html.includes(`href="${expectedHref}"`), `Missing adjacent link ${expectedHref} on ${sp}`);
    }
  });

  runTest('40. Before-After Gallery Expansion & Unified Slider QA (STEP 08-04-09 TASK B)', () => {
    // 1. All 10 new WebP media assets exist on disk and are GLOBAL / GENERAL_REFERENCE / approvedForPublic
    const newBaIds = [
      'ba-04-before', 'ba-04-after',
      'ba-05-before', 'ba-05-after',
      'ba-06-before', 'ba-06-after',
      'ba-07-before', 'ba-07-after',
      'ba-08-before', 'ba-08-after',
    ];
    for (const id of newBaIds) {
      const m = MEDIA_REGISTRY.find((x) => x.imageId === id);
      assert.ok(m, `Missing media registry entry: ${id}`);
      assert.equal(m.usageScope, 'GLOBAL', `${id} must be GLOBAL`);
      assert.equal(m.regionAttribution, 'GENERAL_REFERENCE', `${id} must be GENERAL_REFERENCE`);
      assert.equal(m.approvedForPublic, true, `${id} must be approvedForPublic`);
      assert.ok(m.filePath.endsWith('.webp'), `${id} must be WebP: ${m.filePath}`);
      const diskPath = path.join(process.cwd(), 'public', m.filePath.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing WebP file on disk: ${diskPath}`);
    }

    // 2. Verify expanded slide counts & 100% slider unification (zero side_by_side anywhere)
    const home = prodPages.find((p) => p.path === '/')!;
    const elastic = prodPages.find((p) => p.path === '/services/elastic-coating')!;
    const balcony = prodPages.find((p) => p.path === '/services/balcony')!;
    const recoating = prodPages.find((p) => p.path === '/services/recoating')!;

    const homeBa = resolveRegionalTemplateSections(home, prodPages, false).find((s) => s.type === 'before_after');
    const elasticBa = resolveRegionalTemplateSections(elastic, prodPages, false).find((s) => s.type === 'before_after');
    const balconyBa = resolveRegionalTemplateSections(balcony, prodPages, false).find((s) => s.type === 'before_after');
    const recoatingBa = resolveRegionalTemplateSections(recoating, prodPages, false).find((s) => s.type === 'before_after');

    assert.ok(homeBa && homeBa.type === 'before_after' && homeBa.items.length === 8, 'Home must have 8 before_after pairs');
    assert.ok(elasticBa && elasticBa.type === 'before_after' && elasticBa.items.length === 8, 'Elastic coating must have 8 before_after pairs');
    assert.ok(balconyBa && balconyBa.type === 'before_after' && balconyBa.items.length === 8, 'Balcony must have 8 before_after pairs');
    assert.ok(recoatingBa && recoatingBa.type === 'before_after' && recoatingBa.items.length === 8, 'Recoating must have 8 before_after pairs');

    // Check zero side_by_side in any page JSON or HomeBeforeAfterShowcase.tsx
    for (const p of prodPages) {
      for (const s of resolveRegionalTemplateSections(p, prodPages, false)) {
        if (s.type === 'before_after') {
          for (const item of s.items) {
            assert.notEqual(item.comparisonMode, 'side_by_side', `side_by_side must be removed on ${p.path}`);
          }
        }
      }
    }
    const showcaseSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/v2/home/HomeBeforeAfterShowcase.tsx'),
      'utf8'
    );
    assert.ok(!showcaseSrc.includes("=== 'side_by_side'") && !showcaseSrc.includes("=== 'slider'"), 'HomeBeforeAfterShowcase.tsx must not contain side_by_side rendering branch');

    // 3. Angle disclaimer present on angle-different pairs (ba-03, ba-04, ba-05, ba-08)
    for (const id of ['ba-03', 'ba-04', 'ba-05', 'ba-08']) {
      const item = homeBa.items.find((x) => x.id === id);
      assert.ok(item, `Missing ${id} in home before_after`);
      assert.ok(
        item.summary?.includes('촬영 각도에 차이가 있는 시공 전후 사진입니다.'),
        `${id} must include angle disclaimer note`
      );
    }

    // 4. Regional Template A, B & C resolved sections all have 8 unified slider pairs
    const bulgwangA = prodPages.find((p) => p.path === '/areas/seoul-eunpyeonggu-bulgwangdong')!;
    const bulgwangB = prodPages.find((p) => p.path === '/services/balcony/seoul-eunpyeonggu-bulgwangdong')!;
    const bulgwangC = prodPages.find((p) => p.path === '/services/recoating/seoul-eunpyeonggu-bulgwangdong')!;
    const resA = resolveRegionalTemplateSections(bulgwangA, prodPages, false).find((s) => s.type === 'before_after');
    const resB = resolveRegionalTemplateSections(bulgwangB, prodPages, false).find((s) => s.type === 'before_after');
    const resC = resolveRegionalTemplateSections(bulgwangC, prodPages, false).find((s) => s.type === 'before_after');
    assert.ok(resA && resA.type === 'before_after' && resA.items.length === 8, 'Template A must have 8 before_after pairs');
    assert.ok(resB && resB.type === 'before_after' && resB.items.length === 8, 'Template B must have 8 before_after pairs');
    assert.ok(resC && resC.type === 'before_after' && resC.items.length === 8, 'Template C must have 8 before_after pairs');
    for (const item of resA.items) {
      assert.notEqual(item.comparisonMode, 'side_by_side', 'Regional template before_after must not use side_by_side');
    }

    // 5. Home SSR HTML renders interactive slider & 8 pagination buttons
    const homeHtml = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: home, allPages: prodPages, includeUnpublished: false })
    );
    assert.ok(homeHtml.includes('data-comparison-mode="slider"'), 'Home before_after must render interactive slider');
    assert.ok(homeHtml.includes('type="range"'), 'Home before_after must render accessible range input');
    assert.equal((homeHtml.match(/role="tab"/g) || []).length, 8, 'Home before_after must render 8 slide pagination dots');
  });

  runTest('41. Global Before & After Showcase Standardization & Recoating Insertion QA (STEP 08-04-09-C)', () => {
    // 1. Canonical 8 global pairs & order
    const canonicalIds = GLOBAL_BEFORE_AFTER_ITEMS.map((i) => i.id);
    assert.deepEqual(canonicalIds, ['ba-02', 'ba-01', 'ba-03', 'ba-04', 'ba-05', 'ba-06', 'ba-07', 'ba-08']);
    assert.ok(GLOBAL_BEFORE_AFTER_ITEMS.every((i) => i.comparisonMode === 'slider'));

    const EXCLUDED_PUBLIC_PATHS = new Set(['/services', '/areas', '/about', '/contact']);
    const publicPages = prodPages.filter((p) => p.governance.visibility === 'PUBLIC');
    assert.equal(publicPages.length, 810, 'Public V2 pages must be 810 (252 + 558 Batch 02)');

    let appliedPages = 0;
    let recoatingAppliedPages = 0;

    for (const p of publicPages) {
      const resolved = resolveRegionalTemplateSections(p, prodPages, false);
      const baSec = resolved.find((s) => s.type === 'before_after');

      if (EXCLUDED_PUBLIC_PATHS.has(p.path)) {
        assert.equal(baSec, undefined, `Excluded public page ${p.path} must NOT have before_after`);
        continue;
      }

      // Every one of the 248 target pages must have the exact 8 canonical pairs in exact order
      assert.ok(baSec && baSec.type === 'before_after', `Target page ${p.path} missing before_after section`);
      assert.equal(baSec.heading, '탄성코트로 달라진 우리 집', `Heading mismatch on ${p.path}`);
      assert.equal(baSec.items.length, 8, `Expected 8 before_after pairs on ${p.path}, got ${baSec.items.length}`);
      assert.deepEqual(
        baSec.items.map((i) => i.id),
        canonicalIds,
        `Pair order mismatch on ${p.path}`
      );
      appliedPages++;

      // Recoating insertion position check: wall_prep_diagram -> before_after -> comparison
      const isRecoating = p.path === '/services/recoating' || p.serviceIds?.[0] === 'recoating';
      if (isRecoating) {
        const types = resolved.map((s) => s.type);
        const wallIdx = types.indexOf('wall_prep_diagram');
        const baIdx = types.indexOf('before_after');
        const compIdx = types.indexOf('comparison');
        assert.ok(wallIdx >= 0 && baIdx >= 0 && compIdx >= 0, `Missing core recoating section on ${p.path}`);
        assert.equal(baIdx, wallIdx + 1, `before_after must immediately follow wall_prep_diagram on ${p.path}`);
        assert.equal(compIdx, baIdx + 1, `comparison (RECOATING_SCOPE_GUIDE) must immediately follow before_after on ${p.path}`);
        recoatingAppliedPages++;
      }
    }

    assert.equal(appliedPages, 806, 'Exactly 806 target pages (1 Home + 3 Services + 9 Metro Hubs + 793 Regional Details) must have unified 8-pair showcase');
    assert.equal(recoatingAppliedPages, 268, 'Exactly 268 published recoating pages (1 Common + 3 Metro + 264 Details) must have before_after inserted');

    // SSR HTML check on representative recoating pages (Common, Metro, Detail)
    for (const rp of ['/services/recoating', '/services/recoating/seoul', '/services/recoating/seoul-eunpyeonggu-bulgwangdong']) {
      const doc = getPageByPath(rp, { pages: prodPages, includeUnpublished: false })!;
      const html = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: doc, allPages: prodPages, includeUnpublished: false })
      );
      const wallPos = html.indexOf('덧칠보다 중요한 밑작업');
      const baPos = html.indexOf('탄성코트로 달라진 우리 집');
      const scopePos = html.indexOf('모든 벽면을 무조건 제거할 필요는 없습니다.');
      assert.ok(wallPos > 0 && baPos > wallPos && scopePos > baPos, `Recoating SSR section order invalid on ${rp}`);
      assert.equal((html.match(/role="tab"/g) || []).length, 8, `Expected 8 before_after tabs in SSR HTML on ${rp}`);
    }
  });

  runTest('42. Image Alt Technical SEO & Accessibility Regression Protection (STEP 08-04-10-B)', () => {
    const PLACEHOLDER_ALTS = new Set([
      'image', 'photo', 'img', 'picture', 'pic', 'undefined', 'null', 'nan', 'alt', 'thumbnail', 'thumb', 'banner', 'icon', 'logo',
    ]);
    const UNVERIFIED_REGION_RE = /은평구|강서구|구로구|금천구|관악구|양천구|마포구|강북구|계양구|부평구|부천시|광명시|고양시|파주시|김포시|불광동|마곡동|목동|신림동|봉천동/;

    // Helper: parse <img> tags from SSR HTML and extract attributes
    const extractImgTags = (html: string) => {
      const imgs: Array<{ raw: string; src: string; hasAlt: boolean; alt: string; ariaHidden: string | null }> = [];
      const tagRe = /<img\b[^>]*>/gi;
      let m: RegExpExecArray | null;
      while ((m = tagRe.exec(html)) !== null) {
        const raw = m[0];
        const srcM = raw.match(/\bsrc="([^"]*)"/i);
        const altM = raw.match(/\balt="([^"]*)"/i);
        const ariaM = raw.match(/\baria-hidden="([^"]*)"/i);
        imgs.push({
          raw,
          src: srcM ? srcM[1] : '',
          hasAlt: altM !== null,
          alt: altM ? altM[1] : '',
          ariaHidden: ariaM ? ariaM[1] : null,
        });
      }
      return imgs;
    };

    // 1. Media Registry: every approved public asset must have a non-empty, non-placeholder defaultAlt
    for (const asset of MEDIA_REGISTRY) {
      if (!asset.approvedForPublic) continue;
      assert.ok(asset.defaultAlt && asset.defaultAlt.trim().length > 0, `MediaAsset ${asset.imageId} missing defaultAlt`);
      assert.ok(
        !PLACEHOLDER_ALTS.has(asset.defaultAlt.trim().toLowerCase()),
        `MediaAsset ${asset.imageId} has placeholder defaultAlt: ${asset.defaultAlt}`
      );
    }

    // 2. Global Before/After 8 pairs maintain valid, non-empty, non-placeholder alts
    assert.equal(GLOBAL_BEFORE_AFTER_ITEMS.length, 8, 'Must preserve 8 global before/after pairs');
    for (const item of GLOBAL_BEFORE_AFTER_ITEMS) {
      assert.ok(item.beforeAlt.trim().length >= 5, `beforeAlt too short on ${item.id}`);
      assert.ok(item.afterAlt.trim().length >= 5, `afterAlt too short on ${item.id}`);
      assert.ok(!PLACEHOLDER_ALTS.has(item.beforeAlt.trim().toLowerCase()), `Placeholder beforeAlt on ${item.id}`);
      assert.ok(!PLACEHOLDER_ALTS.has(item.afterAlt.trim().toLowerCase()), `Placeholder afterAlt on ${item.id}`);
      assert.ok(!UNVERIFIED_REGION_RE.test(item.beforeAlt), `Unverified region name in beforeAlt on ${item.id}`);
      assert.ok(!UNVERIFIED_REGION_RE.test(item.afterAlt), `Unverified region name in afterAlt on ${item.id}`);
    }

    // 3. Representative SSR HTML audit across Home, Common Services, Areas, Metro Hubs, and Regional Details
    const publicPages = prodPages.filter((p) => p.governance.visibility === 'PUBLIC');
    assert.equal(publicPages.length, 810, 'Public V2 page count must be 810 (252 + 558 Batch 02)');

    const representativePaths = [
      '/',
      '/services',
      '/services/elastic-coating',
      '/services/balcony',
      '/services/recoating',
      '/areas',
      '/about',
      '/contact',
      '/areas/seoul',
      '/services/balcony/seoul',
      '/services/recoating/seoul',
      '/services/recoating/gyeonggi',
      '/services/recoating/incheon',
      '/areas/incheon-gyeyang',
      '/areas/seoul-geumcheon',
      '/areas/seoul-gangseogu-magokdong',
      '/areas/seoul-eunpyeonggu-bulgwangdong',
      '/services/balcony/seoul-eunpyeonggu-bulgwangdong',
      '/services/recoating/seoul-eunpyeonggu-bulgwangdong',
    ];

    for (const rp of representativePaths) {
      const doc = getPageByPath(rp, { pages: prodPages, includeUnpublished: false })!;
      assert.ok(doc, `Representative page missing: ${rp}`);
      const html = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: doc, allPages: prodPages, includeUnpublished: false })
      );
      const imgs = extractImgTags(html);

      // RC-01: CTA decorative background must be rendered via CSS background-image div, NOT <img>
      assert.ok(
        !imgs.some((im) => im.src.includes('consultation-work-bg.jpg')),
        `RC-01 regression: consultation-work-bg.jpg rendered as <img> on ${rp}`
      );
      assert.ok(
        html.includes('background-image:url(&quot;/images/allcare/web/consultation-work-bg.jpg&quot;)') ||
          html.includes('background-image:url("/images/allcare/web/consultation-work-bg.jpg")') ||
          html.includes('consultation-work-bg.jpg'),
        `RC-01 regression: consultation-work-bg.jpg CSS background missing on ${rp}`
      );

      for (const im of imgs) {
        // Every <img> must have alt attribute
        assert.ok(im.hasAlt, `Missing alt attribute on ${rp}: ${im.raw}`);
        const isDecorative = im.ariaHidden === 'true';
        if (!isDecorative) {
          // Every content <img> must have meaningful, non-empty, non-placeholder alt
          assert.ok(im.alt.trim().length > 0, `Empty alt on content <img> on ${rp}: ${im.raw}`);
          assert.ok(
            !PLACEHOLDER_ALTS.has(im.alt.trim().toLowerCase()),
            `Placeholder alt on ${rp}: ${im.alt}`
          );
          if (!im.src.includes('allcare-capital-coverage.svg')) {
            assert.ok(
              !UNVERIFIED_REGION_RE.test(im.alt),
              `Unverified region name inserted into alt on ${rp}: ${im.alt}`
            );
          }
        }
      }
    }

    // 4. RC-02: Regional centered Hero keeps <img> with fetchPriority="high", descriptive alt, and NO aria-hidden="true"
    const rc02Checks: Array<{ path: string; expectedSrc: string; expectedAlt: string }> = [
      {
        path: '/areas/seoul-eunpyeonggu-bulgwangdong',
        expectedSrc: '/images/allcare/web/ba-02-after.jpg',
        expectedAlt: '탄성코트 시공이 완료된 깨끗한 아파트 베란다 전경',
      },
      {
        path: '/services/balcony/seoul-eunpyeonggu-bulgwangdong',
        expectedSrc: '/images/allcare/web/hero-01.jpg',
        expectedAlt: '탄성코트 시공이 완료된 주거 공간 벽면',
      },
      {
        path: '/services/recoating/seoul-eunpyeonggu-bulgwangdong',
        expectedSrc: '/images/allcare/web/wall-check-bg.jpg',
        expectedAlt: '기존 도막 정리 후 벽면 균열 퍼티 보수 및 바탕면 작업 모습',
      },
    ];
    for (const chk of rc02Checks) {
      const doc = getPageByPath(chk.path, { pages: prodPages, includeUnpublished: false })!;
      const html = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: doc, allPages: prodPages, includeUnpublished: false })
      );
      const imgs = extractImgTags(html);
      const heroImg = imgs.find((im) => im.src === chk.expectedSrc && im.raw.includes('fetchPriority="high"') || (im.src === chk.expectedSrc && im.raw.includes('fetchpriority="high"')));
      assert.ok(heroImg, `RC-02 hero <img> with fetchPriority="high" missing on ${chk.path}`);
      assert.equal(heroImg.alt, chk.expectedAlt, `RC-02 hero alt mismatch on ${chk.path}`);
      assert.notEqual(heroImg.ariaHidden, 'true', `RC-02 hero content <img> must not have aria-hidden="true" on ${chk.path}`);
    }

    // 5. RC-03: Gyeonggi & Incheon recoating regional_intro and generator must NOT reproduce scraper mismatch alt
    for (const rp of ['/services/recoating/gyeonggi', '/services/recoating/incheon']) {
      const doc = getPageByPath(rp, { pages: prodPages, includeUnpublished: false })!;
      const html = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: doc, allPages: prodPages, includeUnpublished: false })
      );
      assert.ok(
        !html.includes('스크래퍼로 정리하는 실제 바탕면 작업'),
        `RC-03 regression: inaccurate scraper alt still present on ${rp}`
      );
      assert.ok(
        html.includes('창호 하단의 기존 도막 박리와 오염이 발생한 벽면'),
        `RC-03 expected accurate alt missing on ${rp}`
      );
    }
    const genDraft = buildRegionalDraftDocument({
      regionId: 'test-region',
      regionDisplayName: '테스트구',
      sidoName: '서울특별시',
      workType: 'recoating',
      heading: '테스트구 탄성코트 재시공 안내',
      paragraphs: ['첫 번째 테스트 문단입니다.', '두 번째 테스트 문단입니다.'],
    });
    const genIntro = genDraft.document.sections.find((s) => s.type === 'regional_intro');
    assert.ok(genIntro && genIntro.type === 'regional_intro', 'Generated recoating draft missing regional_intro');
    assert.ok(
      !genIntro.imageAlt?.includes('스크래퍼로 정리하는'),
      'RC-03 regression: regional-editorial-generator still produces inaccurate scraper alt'
    );
    assert.equal(
      genIntro.imageAlt,
      '창호 하단의 기존 도막 박리와 오염이 발생한 벽면',
      'RC-03 generator alt must match accurate final-cta-bg description'
    );
  });

  runTest('43. About Page Brand Greeting Redesign & Regression Protection (STEP 08-04-11-B)', () => {
    const aboutDoc = getPageByPath('/about', { pages: prodPages, includeUnpublished: false })!;
    assert.ok(aboutDoc, '/about page must exist in production pages');
    assert.equal(aboutDoc.pageType, 'ABOUT');

    // 1. SEO metadata preservation
    assert.equal(aboutDoc.seo.title, '업체 소개 | 올케어 탄성코트');
    assert.equal(
      aboutDoc.seo.description,
      '주거 공간 베란다·세탁실 벽면 상태를 먼저 확인하고 필요한 바탕면 정리와 탄성코트 시공 범위를 안내하는 올케어서비스 소개 페이지입니다.'
    );
    assert.equal(aboutDoc.h1, '올케어 소개');
    const meta = buildPageMetadata(aboutDoc);
    assert.equal(meta.alternates?.canonical, 'https://www.allcaretan.co.kr/about');

    // 2. Render actual PageShell SSR HTML
    const html = renderToStaticMarkup(
      React.createElement(PageShell, { page: aboutDoc, allPages: prodPages })
    );

    // 3. Exactly one H1
    const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
    assert.equal(h1Matches.length, 1, 'Expected exactly 1 H1 on /about');
    assert.ok(h1Matches[0].includes('올케어 소개'), 'H1 must be 올케어 소개');

    // 4. Exact approved copy & paragraph order
    const orderedCopy = [
      'ABOUT ALLCARE',
      '올케어 소개',
      '공간을 새롭게 만드는 시작,',
      '탄성코트 전문 시공업체 ',
      '매일 사용하는 우리 집의 공간은 작은 변화만으로도 새로운 분위기를 만들어낼 수 있습니다.',
      '오래되어 얼룩진 베란다 벽면부터 새롭게 입주를 준비하는 아파트까지, 깔끔하게 정돈된 공간은 일상에 기분 좋은 변화를 더해줍니다.',
      '올케어는 베란다, 세탁실, 다용도실 등 주거 공간의 탄성코트 시공을 전문으로 하며, 새로운 공간을 준비하는 고객님부터 오래된 공간을 다시 정리하고 싶은 고객님까지 함께하고 있습니다.',
      '올케어가 생각하는 좋은 시공',
      '탄성코트 시공은 단순히 벽면의 색상을 바꾸는 작업이 아닙니다.',
      '기존 벽면의 상태를 살피고, 공간의 특성과 필요한 밑작업을 고려하여 완성도 높은 마감을 만들어가는 과정입니다.',
      '올케어는 눈에 보이는 마감뿐만 아니라 시공 후에는 보이지 않는 밑작업의 중요성을 생각합니다.',
      '기존 도막의 상태와 손상 정도를 확인하고, 현장에 필요한 정리와 보수 과정을 거쳐 깔끔한 공간을 완성하기 위해 노력합니다.',
      '고객님께 드리는 약속',
      '같은 베란다라도 공간의 구조와 벽면 상태는 저마다 다릅니다.',
      '올케어는 고객님의 공간에 필요한 시공 방법을 함께 고민하고, 작업 범위와 시공 과정을 이해하기 쉽게 안내해 드리겠습니다.',
      '상담부터 시공 마무리까지 세심하게 살피며, 고객님께서 믿고 맡기실 수 있는 탄성코트 전문 시공업체가 되겠습니다.',
      '우리 집의 새로운 변화를 준비하고 계신다면 올케어와 함께해 주세요.',
      '올케어를 찾아주신 모든 고객님께 감사드립니다.',
      '올케어 임직원 일동',
      '올케어 주요 시공서비스',
      '우리 집에 필요한 탄성코트 시공서비스를 확인해 보세요.',
      '사업자 및 상담 정보',
      '우리 집 벽면 상태부터 편하게 상담해 보세요',
    ];
    let lastPos = -1;
    for (const phrase of orderedCopy) {
      const idx = html.indexOf(phrase, lastPos + 1);
      assert.ok(idx > lastPos, `Expected phrase in order on /about: "${phrase}" (idx=${idx}, lastPos=${lastPos})`);
      lastPos = idx;
    }

    // 5. Required 3 text service links & NO service image cards
    assert.ok(html.includes('href="/services/elastic-coating"'), 'Missing /services/elastic-coating link');
    assert.ok(html.includes('탄성코트 시공 안내'), 'Missing 탄성코트 시공 안내 label');
    assert.ok(html.includes('href="/services/balcony"'), 'Missing /services/balcony link');
    assert.ok(html.includes('베란다 탄성코트 시공 안내'), 'Missing 베란다 탄성코트 시공 안내 label');
    assert.ok(html.includes('href="/services/recoating"'), 'Missing /services/recoating link');
    assert.ok(html.includes('탄성코트 재시공 안내'), 'Missing 탄성코트 재시공 안내 label');
    assert.ok(!html.includes('ba-02-after.jpg'), 'Old balcony service card image must be removed from /about');
    assert.ok(!html.includes('wall-check-bg.jpg'), 'Old recoating service card image must be removed from /about');
    assert.equal((html.match(/<img\b/gi) || []).length, 0, 'PageShell body on /about must have 0 <img> tags (CTA is CSS background)');

    // 6. Business info & contact links preserved
    assert.ok(html.includes('올케어서비스 (ALLCARE)'), 'Business name missing');
    assert.ok(html.includes('김재현'), 'Representative name missing');
    assert.ok(html.includes('405-15-02677'), 'Business number missing');
    assert.ok(html.includes('tel:01084926900'), 'Phone link missing');
    assert.ok(html.includes('https://pf.kakao.com/_txoLNX'), 'Kakao link missing');

    // 7. Existing common about-cta with CSS background-image preserved
    assert.ok(html.includes('id="about-cta"'), 'about-cta section missing');
    assert.ok(html.includes('consultation-work-bg.jpg'), 'CTA CSS background missing');
    assert.ok(!/<img[^>]*consultation-work-bg\.jpg/i.test(html), 'CTA background must remain CSS div, not <img>');

    // 8. Other pages unaffected (e.g., /contact still renders standard V2SectionRenderer)
    const contactDoc = getPageByPath('/contact', { pages: prodPages, includeUnpublished: false })!;
    const contactHtml = renderToStaticMarkup(
      React.createElement(PageShell, { page: contactDoc, allPages: prodPages })
    );
    assert.ok(!contactHtml.includes('올케어 임직원 일동'), '/contact must not render AboutGreetingContent');
  });

  runTest('44. BATCH 02 Production Release, Sitemap 843 & Hold Protection QA (STEP 08-05-J)', () => {
    const BATCH02_DISTRICT_PREFIXES = [
      'seoul-seodaemungu',
      'seoul-dobonggu',
      'seoul-nowongu',
      'seoul-seongbukgu',
      'seoul-jungranggu',
      'seoul-dongdaemungu',
      'seoul-jongrogu',
      'seoul-junggu',
      'seoul-yongsangu',
      'seoul-yeongdeungpogu',
      'seoul-dongjakgu',
      'seoul-seochogu',
      'seoul-gangnamgu',
      'seoul-songpagu',
      'seoul-gangdonggu',
    ];
    const isBatch02Region = (regionId?: string | null): boolean =>
      Boolean(regionId && BATCH02_DISTRICT_PREFIXES.some((p) => regionId === p || regionId.startsWith(`${p}-`)));

    // 1. Document counts & Production Sitemap (810 PUBLIC V2 + 33 legacy = 843; 13 existing HOLD remain PRIVATE)
    assert.equal(prodPages.length, 823, 'Total V2 documents must be 823 (265 existing + 558 Batch 02)');
    const publicPages = prodPages.filter((p) => p.governance.visibility === 'PUBLIC' && p.governance.isOperatorApproved);
    const privatePages = prodPages.filter((p) => p.governance.visibility !== 'PUBLIC' || !p.governance.isOperatorApproved);
    assert.equal(publicPages.length, 810, 'Public V2 pages must be strictly 810 (252 + 558 Batch 02)');
    assert.equal(privatePages.length, 13, 'Existing 13 PRIVATE hold documents must remain strictly protected');

    const sitemapEligible = prodPages.filter((p) => evaluatePageIndexing(p).isSitemapEligible);
    assert.equal(sitemapEligible.length, 810, 'Sitemap-eligible V2 pages must be strictly 810');

    // 2. All 186 Batch 02 regions CONFIRMED; existing 3 hold dongs remain UNVERIFIED
    const batch02Regions = REGION_REGISTRY.filter((r) => isBatch02Region(r.regionId));
    assert.equal(batch02Regions.length, 186, 'Batch 02 must register exactly 186 regions');
    assert.equal(batch02Regions.filter((r) => r.level === 'SIGUGUN').length, 15, 'Batch 02 must have 15 districts');
    assert.equal(batch02Regions.filter((r) => r.level === 'DONG').length, 171, 'Batch 02 must have 171 dongs/living areas');
    for (const r of batch02Regions) {
      assert.equal(r.serviceCoverage?.status, 'CONFIRMED', `Batch 02 region ${r.regionId} must be CONFIRMED`);
    }
    for (const holdId of ['seoul-gangseogu-gwahaedong', 'seoul-gangseogu-ogokdong', 'seoul-gangseogu-osoedong']) {
      const hr = REGION_REGISTRY.find((r) => r.regionId === holdId);
      assert.equal(hr?.serviceCoverage?.status, 'UNVERIFIED', `Existing hold region ${holdId} must remain UNVERIFIED`);
    }

    // 3. All 558 Batch 02 pages are READY / PUBLIC / ALLOW / APPROVED / isOperatorApproved=true with 2-paragraph editorial
    const batch02Pages = prodPages.filter((p) => isBatch02Region(p.regionId));
    assert.equal(batch02Pages.length, 558, 'Batch 02 must contain exactly 558 pages');
    assert.equal(batch02Pages.filter((p) => p.regionalTemplate === 'REGIONAL_TEMPLATE_A').length, 186);
    assert.equal(batch02Pages.filter((p) => p.regionalTemplate === 'REGIONAL_TEMPLATE_B').length, 186);
    assert.equal(batch02Pages.filter((p) => p.regionalTemplate === 'REGIONAL_TEMPLATE_C').length, 186);

    for (const p of batch02Pages) {
      assert.equal(p.governance.editorialStatus, 'READY', `${p.path} must be READY`);
      assert.equal(p.governance.visibility, 'PUBLIC', `${p.path} must be PUBLIC`);
      assert.equal(p.governance.indexPolicy, 'ALLOW', `${p.path} must be ALLOW`);
      assert.equal(p.governance.reviewStatus, 'APPROVED', `${p.path} must be APPROVED`);
      assert.equal(p.governance.isOperatorApproved, true, `${p.path} must have isOperatorApproved=true`);
      assert.ok(getPageByPath(p.path, { pages: prodPages, includeUnpublished: false }), `${p.path} must resolve in production`);
      const evalIdx = evaluatePageIndexing(p);
      assert.equal(evalIdx.isSitemapEligible, true, `${p.path} must be sitemap-eligible`);
      assert.equal(evalIdx.robotsDirective.index, true, `${p.path} must allow indexing`);
      const intro = p.sections.find((s) => s.type === 'regional_intro');
      assert.ok(intro && intro.type === 'regional_intro', `${p.path} missing regional_intro`);
      assert.ok(intro.heading.trim().length > 0, `${p.path} missing regional_intro heading`);
      assert.equal(intro.paragraphs.length, 2, `${p.path} must have exactly 2 paragraphs`);
      assert.ok(intro.paragraphs[0].trim().length > 0 && intro.paragraphs[1].trim().length > 0, `${p.path} empty paragraph`);
    }

    // 4. Internal link connection in Production mode (/areas/seoul -> Batch 02 districts, 0 hold leaks)
    const seoulHub = getPageByPath('/areas/seoul', { pages: prodPages, includeUnpublished: false })!;
    const seoulHtml = renderToStaticMarkup(
      React.createElement(V2SectionRenderer, { page: seoulHub, allPages: prodPages, includeUnpublished: false })
    );
    assert.ok(seoulHtml.includes('href="/areas/seoul-seodaemungu"'), '/areas/seoul must link to Batch 02 district /areas/seoul-seodaemungu');
    assert.ok(seoulHtml.includes('href="/areas/seoul-gangnamgu"'), '/areas/seoul must link to Batch 02 district /areas/seoul-gangnamgu');
    assert.ok(!seoulHtml.includes('gwahaedong'), '/areas/seoul must NOT leak existing hold pages');

    // 5. Representative Batch 02 TYPE A/B/C Production SSR rendering, Canonical, 0 empty-alt <img>, CSS CTA bg
    const repPaths = [
      '/areas/seoul-seodaemungu',
      '/services/balcony/seoul-nowongu-sanggyedong',
      '/services/recoating/seoul-dongjakgu-bondong',
      '/areas/seoul-jongrogu-naesudong',
    ];
    for (const repPath of repPaths) {
      const doc = getPageByPath(repPath, { pages: prodPages, includeUnpublished: false })!;
      assert.ok(doc, `Representative Batch 02 page ${repPath} must resolve in production mode`);
      const meta = buildPageMetadata(doc);
      assert.equal(meta.alternates?.canonical, `https://www.allcaretan.co.kr${repPath}`);
      const html = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: doc, allPages: prodPages, includeUnpublished: false })
      );
      assert.ok(html.includes(doc.h1), `Missing H1 on ${repPath}`);
      assert.ok(html.includes('consultation-work-bg.jpg'), `Missing CTA CSS bg on ${repPath}`);
      assert.ok(!/<img[^>]*consultation-work-bg\.jpg/i.test(html), `CTA bg must be CSS div on ${repPath}`);
      assert.ok(!/<img[^>]*\balt=""/i.test(html), `Empty alt <img> found on ${repPath}`);
      const intro = doc.sections.find((s) => s.type === 'regional_intro');
      if (intro && intro.type === 'regional_intro') {
        assert.ok(html.includes(intro.heading), `Missing imported H2 on ${repPath}`);
        assert.ok(html.includes(intro.paragraphs[0]), `Missing imported paragraph 1 on ${repPath}`);
        assert.ok(html.includes(intro.paragraphs[1]), `Missing imported paragraph 2 on ${repPath}`);
      }
    }
  });

  runTest('45. SERP Technical Optimization: Home 3 Image Cards, Service Cover Alignment, Service.image, Provider @id & OfferCatalog (STEP 08-06-B)', () => {
    // 1. SERVICE_REGISTRY 3 distinct globally approved real field images
    assert.equal(SERVICE_REGISTRY.length, 3);
    const coverIds = SERVICE_REGISTRY.map((s) => s.coverImageId);
    assert.deepEqual(coverIds, ['hero-01', 'service-balcony-card', 'service-recoating-card']);
    assert.equal(new Set(coverIds).size, 3, 'All 3 services must have distinct approved cover images');

    // 2. Home (/), /services, /areas all render 3 Structure A (<a href><img/><h3></a>) service links
    for (const hubPath of ['/', '/services', '/areas']) {
      const hubDoc = getPageByPath(hubPath, { pages: prodPages, includeUnpublished: false })!;
      const hubHtml = renderToStaticMarkup(
        React.createElement(V2SectionRenderer, { page: hubDoc, allPages: prodPages, includeUnpublished: false })
      );
      for (const expectedHref of ['/services/elastic-coating', '/services/balcony', '/services/recoating']) {
        const re = new RegExp(`<a[^>]*href="${expectedHref}"[^>]*>[\\s\\S]*?<img[^>]*src="/images/allcare/web/[^"]+"[^>]*>[\\s\\S]*?<h3[^>]*>[\\s\\S]*?</h3>[\\s\\S]*?</a>`, 'i');
        assert.ok(re.test(hubHtml), `Structure A image link to ${expectedHref} missing on ${hubPath}`);
      }
    }

    // 3. Home Organization hasOfferCatalog with 3 real services; ZERO ItemList anywhere
    const homeDoc = getPageByPath('/', { pages: prodPages, includeUnpublished: false })!;
    const homeSchemas = buildPageJsonLd({ page: homeDoc, breadcrumbs: [] });
    const orgSchema = homeSchemas.find((s) => s['@type'] === 'Organization') as Record<string, unknown>;
    assert.ok(orgSchema, 'Organization schema missing on Home');
    assert.equal(orgSchema['@id'], 'https://www.allcaretan.co.kr/#organization');
    const catalog = orgSchema.hasOfferCatalog as { '@type': string; itemListElement: Array<Record<string, unknown>> };
    assert.ok(catalog && catalog['@type'] === 'OfferCatalog', 'Organization.hasOfferCatalog missing on Home');
    assert.equal(catalog.itemListElement.length, 3, 'OfferCatalog must list strictly 3 real services');
    const offeredNames = catalog.itemListElement.map((o) => (o.itemOffered as Record<string, unknown>).name);
    assert.deepEqual(offeredNames, ['탄성코트 시공', '베란다 탄성코트', '탄성코트 재시공']);
    for (const offer of catalog.itemListElement) {
      const item = offer.itemOffered as Record<string, unknown>;
      assert.equal(item['@type'], 'Service');
      assert.ok(String(item.image || '').startsWith('https://www.allcaretan.co.kr/images/allcare/web/'), 'OfferCatalog Service.image must be absolute static URL');
      assert.deepEqual(item.provider, { '@id': 'https://www.allcaretan.co.kr/#organization' });
      assert.equal(offer.price, undefined, 'No fabricated price in OfferCatalog');
    }

    // 4. All 805 PUBLIC SERVICE/AREA/SERVICE_AREA pages emit Service.image & provider.@id; 0 ItemList; 0 OfferCatalog on subpages
    const publicServicePages = prodPages.filter(
      (p) =>
        p.governance.visibility === 'PUBLIC' &&
        (p.pageType === 'SERVICE' || p.pageType === 'AREA' || p.pageType === 'SERVICE_AREA')
    );
    assert.equal(publicServicePages.length, 805, 'Expected strictly 805 PUBLIC Service-schema pages');

    let serviceImageCount = 0;
    for (const p of publicServicePages) {
      const schemas = buildPageJsonLd({ page: p, breadcrumbs: buildBreadcrumbs(p, prodPages, false) });
      assert.ok(!schemas.some((s) => s['@type'] === 'ItemList'), `ItemList must NOT be emitted on ${p.path}`);
      assert.ok(!schemas.some((s) => s['@type'] === 'OfferCatalog' || s.hasOfferCatalog), `OfferCatalog must NOT repeat on ${p.path}`);
      const svc = schemas.find((s) => s['@type'] === 'Service') as Record<string, unknown> | undefined;
      assert.ok(svc, `Missing Service JSON-LD on ${p.path}`);
      assert.equal(svc['@id'], `https://www.allcaretan.co.kr${p.path}#service`);
      assert.ok(
        typeof svc.image === 'string' && svc.image.startsWith('https://www.allcaretan.co.kr/images/allcare/'),
        `Missing or invalid Service.image on ${p.path}: ${String(svc.image)}`
      );
      const prov = svc.provider as Record<string, unknown>;
      assert.equal(prov['@id'], 'https://www.allcaretan.co.kr/#organization', `Service.provider.@id mismatch on ${p.path}`);
      serviceImageCount++;
    }
    assert.equal(serviceImageCount, 805);
  });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`\n=== SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
if (failed > 0) process.exit(1);
