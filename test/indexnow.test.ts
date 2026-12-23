import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { loadAllPages } from '../lib/content/page-registry';
import {
  buildIndexNowPayload,
  classifyIndexNowHttpStatus,
  isValidIndexNowKey,
  submitIndexNowChunks,
} from '../lib/indexnow/client';
import { diffSnapshots } from '../lib/indexnow/diff';
import { computeSitemapHash } from '../lib/indexnow/hash';
import { runIndexNowPipeline, runRetryQueue } from '../lib/indexnow/pipeline';
import { LocalIndexNowStateStore } from '../lib/indexnow/state';
import {
  HttpFetcher,
  IndexNowSnapshotV1,
  LiveHttpResponse,
  ProductionDeploymentInfo,
} from '../lib/indexnow/types';
import { PageDocument } from '../lib/types/v2';
import {
  buildAllcareSnapshotFromPages,
  loadPagesFromGitCommitReadOnly,
  parseVercelInspectOutput,
} from '../scripts/indexnow/allcare-adapter';

const MOCK_KEY = '0123456789abcdef0123456789abcdef';
const OFFICIAL_ORIGIN = 'https://www.allcaretan.co.kr';
const PROD_COMMIT_BASELINE = 'a896ab73bdc19af2d1c10222da24f025262ed306';
const PROD_DEPLOY_BASELINE = 'dpl_FMbYo8x9gDskN9V5THYLzGg567DF';

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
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

function makeTempStateStore(): { store: LocalIndexNowStateStore; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'allcare-indexnow-test-'));
  return { store: new LocalIndexNowStateStore(dir), dir };
}

function makeMockSitemapXml(urls: readonly string[]): string {
  const nodes = urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${nodes}\n</urlset>`;
}

function makeMockLiveFetcher(
  snapshot: IndexNowSnapshotV1,
  overrides?: Readonly<Record<string, LiveHttpResponse | Error>>
): HttpFetcher {
  const sitemapXml = makeMockSitemapXml(Object.keys(snapshot.urls));
  return async (url) => {
    if (overrides && Object.prototype.hasOwnProperty.call(overrides, url)) {
      const ov = overrides[url];
      if (ov instanceof Error) throw ov;
      return ov;
    }
    if (url === `${OFFICIAL_ORIGIN}/sitemap.xml`) {
      return {
        status: 200,
        headers: { 'content-type': 'application/xml; charset=utf-8' },
        bodyText: sitemapXml,
      };
    }
    if (url === `${OFFICIAL_ORIGIN}/${MOCK_KEY}.txt`) {
      return {
        status: 200,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
        bodyText: MOCK_KEY,
      };
    }
    return {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      bodyText: `<!doctype html><html><head><link rel="canonical" href="${url}" /></head><body>OK</body></html>`,
    };
  };
}

function parseCsvSimple(csvPath: string): Record<string, string>[] {
  const raw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };
  const headers = parseLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = parseLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });
    return row;
  });
}

function build500FixturePagesFromManifest(): PageDocument[] {
  const manifestPath = path.join(
    process.cwd(),
    'docs',
    'regional-expansion',
    'ALLCARE-EXPANSION-02',
    'allcare-expansion-batch01-manifest-v1.1.csv'
  );
  const rows = parseCsvSimple(manifestPath);
  assert.equal(rows.length, 500, 'Expected 500 rows in SIMPLE_7 batch01 manifest');

  return rows.map((row) => {
    const svcType = row.service_type;
    const isArea = svcType === 'A';
    return {
      pageId: row.page_id,
      pageType: isArea ? 'AREA' : 'SERVICE_AREA',
      path: row.planned_url,
      regionalTemplate:
        svcType === 'A'
          ? 'REGIONAL_TEMPLATE_A'
          : svcType === 'B'
            ? 'REGIONAL_TEMPLATE_B'
            : 'REGIONAL_TEMPLATE_C',
      primaryKeyword: row.primary_keyword,
      serviceIds: svcType === 'B' ? ['balcony'] : svcType === 'C' ? ['recoating'] : ['balcony', 'recoating'],
      regionId: row.regionKey,
      seo: {
        title: `${row.region_name} ${row.service_name} 안내 | 올케어`,
        description: `${row.region_name} 베란다·세탁실 ${row.service_name} 안내 페이지입니다.`,
        ogImageId: 'service-balcony-card',
      },
      h1: `${row.region_name} ${row.service_name} 올케어`,
      sections: [
        {
          id: `${row.regionKey}-hero`,
          type: 'hero',
          variant: 'regional_centered',
          heading: `${row.region_name} ${row.service_name} 올케어`,
          subtitle: '베란다 · 세탁실 · 다용도실',
          imageId: 'service-balcony-card',
        },
        {
          id: row.section_id,
          type: 'regional_intro',
          heading: `${row.region_name} 주거 환경에 맞춘 탄성코트 안내`,
          paragraphs: [
            `${row.region_name} 첫 번째 안내 문단입니다.`,
            `${row.region_name} 두 번째 시공 기준 문단입니다.`,
            `${row.region_name} 세 번째 상담 준비 문단입니다.`,
          ],
          imageId: 'hero-01',
        },
      ],
      preparationItems: [
        `${row.region_name} 공간 전체 사진 촬영`,
        '벽면 오염·결로 상세 사진',
        '희망 시공 일정 공유',
      ],
      governance: {
        editorialStatus: 'READY',
        visibility: 'PUBLIC',
        indexPolicy: 'ALLOW',
        contentUpdatedAt: '2026-12-23',
        reviewStatus: 'APPROVED',
        isOperatorApproved: true,
      },
    } satisfies PageDocument;
  });
}

async function main() {
  console.log('=== ALLCARETAN INDEXNOW CORE & ADAPTER TEST SUITE ===\n');

  const basePages = loadAllPages();
  const baseSnapshot = buildAllcareSnapshotFromPages({
    pages: basePages,
    deploymentId: PROD_DEPLOY_BASELINE,
    commitSha: PROD_COMMIT_BASELINE,
  });

  const baseDeployment: ProductionDeploymentInfo = {
    deploymentId: PROD_DEPLOY_BASELINE,
    target: 'production',
    readyState: 'READY',
    commitSha: PROD_COMMIT_BASELINE,
    aliasUrl: OFFICIAL_ORIGIN,
    verifiedSource: 'test-fixture',
  };

  // 1. Initial BASELINE 843 -> 0 submissions
  await runTest('01. Initial BASELINE 843 URLs registers with 0 IndexNow submissions', async () => {
    assert.equal(baseSnapshot.publicUrlCount, 843);
    assert.equal(baseSnapshot.excludedUrls?.length, 13);

    const { store, dir } = makeTempStateStore();
    try {
      const res = await runIndexNowPipeline({
        mode: 'INITIALIZE_BASELINE',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: baseDeployment,
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
      });
      assert.equal(res.diff.isInitialBaseline, true);
      assert.equal(res.diff.submittable.length, 0);
      assert.equal(res.historyEntry.actualSubmittedCount, 0);
      assert.equal(store.readBaseline()?.snapshot?.publicUrlCount, 843);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  // 2. SIMPLE_7 New 500 Fixture -> 843 + 500 = 1,343, NEW=500, UPDATED=0 (no region_links false updates!)
  await runTest('02 & 05 & 07. New 500 SIMPLE_7 fixture -> 1,343 URLs, NEW=500, UPDATED=0 (3-para & region_links excluded)', async () => {
    const new500 = build500FixturePagesFromManifest();
    const expandedPages = [...basePages, ...new500];
    const expandedSnapshot = buildAllcareSnapshotFromPages({
      pages: expandedPages,
      deploymentId: 'dpl_SIMPLE7_MOCK_001',
      commitSha: '1111111111111111111111111111111111111111',
    });

    assert.equal(expandedSnapshot.publicUrlCount, 1343);

    const { store, dir } = makeTempStateStore();
    try {
      await runIndexNowPipeline({
        mode: 'INITIALIZE_BASELINE',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: baseDeployment,
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
      });

      const dryRes = await runIndexNowPipeline({
        mode: 'DRY_RUN',
        stateStore: store,
        snapshot: expandedSnapshot,
        deployment: {
          ...baseDeployment,
          deploymentId: 'dpl_SIMPLE7_MOCK_001',
          commitSha: '1111111111111111111111111111111111111111',
        },
        skipLiveValidationInDryRun: true,
      });

      const updatedIn500 = dryRes.diff.events
        .filter((e) => e.changeType === 'UPDATED')
        .map((e) => e.url);
      assert.equal(dryRes.diff.counts.NEW, 500);
      // Only /areas/incheon-gyeyang genuinely updates its same-region B/C service CTA hrefs
      // when Incheon Gyeyang-gu TYPE B/C pages are added in Batch 01; all other 842 pages remain UNCHANGED!
      assert.ok(
        updatedIn500.length <= 1 &&
          updatedIn500.every((u) => u === `${OFFICIAL_ORIGIN}/areas/incheon-gyeyang`),
        `Unexpected UPDATED URLs when adding 500 pages: ${JSON.stringify(updatedIn500)}`
      );
      assert.equal(dryRes.diff.counts.UNCHANGED, 843 - updatedIn500.length);
      assert.equal(dryRes.diff.submittable.length, 500 + updatedIn500.length);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  // 3. Existing URL substantive edit -> UPDATED; same content redeploy -> 0; preparationItems edit -> UPDATED
  await runTest('03 & 04 & 06. Substantive edit & preparationItems -> UPDATED; same content redeploy -> 0', async () => {
    const { store, dir } = makeTempStateStore();
    try {
      await runIndexNowPipeline({
        mode: 'INITIALIZE_BASELINE',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: baseDeployment,
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
      });

      // Same content, different deploymentId & contentUpdatedAt -> 0 submittable
      const redeployPages = basePages.map((p) => ({
        ...p,
        governance: { ...p.governance, contentUpdatedAt: '2026-12-24' },
      }));
      const redeploySnap = buildAllcareSnapshotFromPages({
        pages: redeployPages,
        deploymentId: 'dpl_REDEPLOY_SAME_002',
        commitSha: '2222222222222222222222222222222222222222',
      });
      const redeployDiff = diffSnapshots({
        previousState: store.readBaseline(),
        currentSnapshot: redeploySnap,
      });
      assert.equal(redeployDiff.submittable.length, 0);

      // Edit one regional page's body & preparationItems -> UPDATED=1
      const targetIdx = basePages.findIndex((p) => p.path === '/areas/seoul-gangnamgu-daechidong');
      assert.ok(targetIdx >= 0);
      const editedPages = basePages.map((p, i) =>
        i === targetIdx
          ? {
              ...p,
              preparationItems: ['대치동 커스텀 준비사항 1', '벽면 상세 사진', '희망 시공 일정'],
            }
          : p
      );
      const editedSnap = buildAllcareSnapshotFromPages({
        pages: editedPages,
        deploymentId: 'dpl_EDIT_PREP_003',
        commitSha: '3333333333333333333333333333333333333333',
      });
      const editedDiff = diffSnapshots({
        previousState: store.readBaseline(),
        currentSnapshot: editedSnap,
      });
      assert.equal(editedDiff.counts.UPDATED, 1);
      assert.equal(editedDiff.submittable[0].url, `${OFFICIAL_ORIGIN}/areas/seoul-gangnamgu-daechidong`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  // 8 & 16. Draft / Private / Preview blocked & Production commit vs local HEAD mismatch blocked
  await runTest('08 & 16. Preview target, Draft/Private, and Commit mismatch are strictly blocked', async () => {
    const { store, dir } = makeTempStateStore();
    try {
      await runIndexNowPipeline({
        mode: 'INITIALIZE_BASELINE',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: baseDeployment,
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
      });

      // Preview deployment -> global validation abort
      const previewRes = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: { ...baseDeployment, target: 'preview' },
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      assert.ok(previewRes.abortedReason?.includes('DEPLOYMENT_TARGET_NOT_PRODUCTION'));

      // Local HEAD commit != deployed production commit -> global abort
      const mismatchRes = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: { ...baseDeployment, commitSha: '9999999999999999999999999999999999999999' },
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      assert.ok(mismatchRes.abortedReason?.includes('PRODUCTION_COMMIT_MISMATCH'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  // 9 & 10 & 11. Approved REDIRECTED, Approved DELETED, 5xx NOT DELETED, Rollback A->B->A & Republish DELETED->NEW
  await runTest('09 & 10 & 11. Redirected, Deleted, 5xx guard, A->B->A rollback, and DELETED->NEW republish', async () => {
    const { store, dir } = makeTempStateStore();
    try {
      const targetUrl = `${OFFICIAL_ORIGIN}/areas/seoul-gangnamgu-daechidong`;
      await runIndexNowPipeline({
        mode: 'INITIALIZE_BASELINE',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: baseDeployment,
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
      });

      // A -> B edit and submit via mock 200
      const pagesB = basePages.map((p) =>
        p.path === '/areas/seoul-gangnamgu-daechidong' ? { ...p, h1: '대치동 탄성코트 B버전' } : p
      );
      const snapB = buildAllcareSnapshotFromPages({
        pages: pagesB,
        deploymentId: 'dpl_VER_B',
        commitSha: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      });
      const mock200: HttpFetcher = async () => ({ status: 200, headers: {}, bodyText: '' });
      const resB = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: snapB,
        deployment: { ...baseDeployment, deploymentId: 'dpl_VER_B', commitSha: snapB.commitSha },
        liveFetcher: makeMockLiveFetcher(snapB),
        indexNowTransport: mock200,
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      assert.equal(resB.historyEntry.actualSubmittedCount, 1);

      // Duplicate exact same deployment event -> 0 submitted
      const dupRes = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: snapB,
        deployment: { ...baseDeployment, deploymentId: 'dpl_VER_B', commitSha: snapB.commitSha },
        liveFetcher: makeMockLiveFetcher(snapB),
        indexNowTransport: mock200,
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      assert.equal(dupRes.historyEntry.actualSubmittedCount, 0);

      // B -> A rollback: must be detected as UPDATED again (changeGeneration incremented!)
      const snapA2 = buildAllcareSnapshotFromPages({
        pages: basePages,
        deploymentId: 'dpl_VER_A2',
        commitSha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      });
      const diffA2 = diffSnapshots({ previousState: store.readBaseline(), currentSnapshot: snapA2 });
      assert.equal(diffA2.counts.UPDATED, 1);

      // Approved DELETED + 5xx NOT treated as DELETED
      const pagesRemoved = basePages.filter((p) => p.path !== '/areas/seoul-gangnamgu-daechidong');
      const snapDel = buildAllcareSnapshotFromPages({
        pages: pagesRemoved,
        deploymentId: 'dpl_DEL_01',
        commitSha: 'dddddddddddddddddddddddddddddddddddddddd',
        approvedDeletions: [{ url: targetUrl, approvedAt: '2026-12-23' }],
      });

      // If live returns 500 instead of 404/410 -> validation fails (NOT submitted as DELETED!)
      const del5xxRes = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: snapDel,
        deployment: { ...baseDeployment, deploymentId: 'dpl_DEL_01', commitSha: snapDel.commitSha },
        liveFetcher: makeMockLiveFetcher(snapDel, {
          [targetUrl]: { status: 500, headers: {}, bodyText: 'Internal Error' },
        }),
        indexNowTransport: mock200,
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      assert.equal(del5xxRes.historyEntry.actualSubmittedCount, 0);
      assert.equal(del5xxRes.validation?.failedEvents.length, 1);

      // Now live returns 404 -> DELETED submitted
      const del404Res = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: snapDel,
        deployment: { ...baseDeployment, deploymentId: 'dpl_DEL_02', commitSha: snapDel.commitSha },
        liveFetcher: makeMockLiveFetcher(snapDel, {
          [targetUrl]: { status: 404, headers: {}, bodyText: 'Not Found' },
        }),
        indexNowTransport: mock200,
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      // Recovered from validation-failures.json after transient 500 resolved to 404
      assert.equal(del404Res.historyEntry.actualSubmittedCount, 1);
      assert.equal(store.readValidationFailures().length, 0);

      // DELETED -> NEW republish must be detected as NEW!
      const snapRepub = buildAllcareSnapshotFromPages({
        pages: basePages,
        deploymentId: 'dpl_REPUB_01',
        commitSha: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
      });
      const repubDiff = diffSnapshots({ previousState: store.readBaseline(), currentSnapshot: snapRepub });
      assert.equal(repubDiff.counts.NEW, 1);
      assert.equal(repubDiff.submittable[0].reason, 'REPUBLISHED_AFTER_DELETION');

      // Approved 301 Redirect
      const snapRedir = buildAllcareSnapshotFromPages({
        pages: pagesRemoved,
        deploymentId: 'dpl_REDIR_01',
        commitSha: 'ffffffffffffffffffffffffffffffffffffffff',
        extraRedirectRules: [
          {
            sourceUrl: targetUrl,
            targetUrl: `${OFFICIAL_ORIGIN}/areas/seoul`,
            statusCode: 301,
          },
        ],
      });
      const redirRes = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: snapRedir,
        deployment: { ...baseDeployment, deploymentId: 'dpl_REDIR_01', commitSha: snapRedir.commitSha },
        liveFetcher: makeMockLiveFetcher(snapRedir, {
          [targetUrl]: {
            status: 301,
            headers: { location: `${OFFICIAL_ORIGIN}/areas/seoul` },
            bodyText: '',
          },
        }),
        indexNowTransport: mock200,
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      assert.equal(redirRes.diff.counts.REDIRECTED, 1);
      assert.equal(redirRes.historyEntry.actualSubmittedCount, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  // 13, 14, 15, 17. API status codes (200/202/400/403/422/429/500/Timeout), WAL failure blocks API, validation failure recovery, live disabled guard
  await runTest('13 & 14 & 15 & 17. API response classification, retry queue, WAL failure guard, and live disabled guard', async () => {
    assert.equal(isValidIndexNowKey(MOCK_KEY), true);
    assert.equal(isValidIndexNowKey('invalid-key'), false);

    assert.equal(classifyIndexNowHttpStatus(200).status, 'ACCEPTED');
    assert.equal(classifyIndexNowHttpStatus(202).status, 'PENDING_KEY_VALIDATION');
    assert.equal(classifyIndexNowHttpStatus(400).status, 'INVALID_REQUEST');
    assert.equal(classifyIndexNowHttpStatus(403).status, 'INVALID_KEY');
    assert.equal(classifyIndexNowHttpStatus(422).status, 'HOST_OR_URL_MISMATCH');
    assert.equal(classifyIndexNowHttpStatus(429, '120').status, 'RATE_LIMITED');
    assert.equal(classifyIndexNowHttpStatus(429, '120').retryAfterSeconds, 120);
    assert.equal(classifyIndexNowHttpStatus(500).status, 'RETRYABLE_FAILURE');
    assert.equal(classifyIndexNowHttpStatus(null).status, 'UNKNOWN_DELIVERY');

    const payload = buildIndexNowPayload({
      host: 'www.allcaretan.co.kr',
      key: MOCK_KEY,
      officialOrigin: OFFICIAL_ORIGIN,
      urlList: [`${OFFICIAL_ORIGIN}/areas/seoul`, `${OFFICIAL_ORIGIN}/areas/seoul`],
    });
    assert.equal(payload.urlList.length, 1);
    assert.equal(payload.keyLocation, `${OFFICIAL_ORIGIN}/${MOCK_KEY}.txt`);

    // Live disabled guard throws
    await assert.rejects(
      () =>
        submitIndexNowChunks({
          host: 'www.allcaretan.co.kr',
          officialOrigin: OFFICIAL_ORIGIN,
          key: MOCK_KEY,
          urls: [`${OFFICIAL_ORIGIN}/areas/seoul`],
          liveEnabled: false,
          execute: false,
          transport: async () => ({ status: 200, headers: {}, bodyText: '' }),
        }),
      /LIVE_SUBMISSION_DISABLED/
    );

    // 429 queues retry & retry succeeds later; WAL failure blocks API call
    const { store, dir } = makeTempStateStore();
    try {
      await runIndexNowPipeline({
        mode: 'INITIALIZE_BASELINE',
        stateStore: store,
        snapshot: baseSnapshot,
        deployment: baseDeployment,
        liveFetcher: makeMockLiveFetcher(baseSnapshot),
      });

      const editedPages = basePages.map((p) =>
        p.path === '/areas/seoul' ? { ...p, h1: '서울 탄성코트 수정 테스트' } : p
      );
      const editedSnap = buildAllcareSnapshotFromPages({
        pages: editedPages,
        deploymentId: 'dpl_RETRY_TEST',
        commitSha: '1234567890abcdef1234567890abcdef12345678',
      });

      // Simulate WAL write failure -> API transport must NEVER be called!
      let apiCalled = false;
      const origWritePending = store.writePendingIntent.bind(store);
      store.writePendingIntent = () => {
        throw new Error('SIMULATED_WAL_DISK_FULL');
      };
      await assert.rejects(
        () =>
          runIndexNowPipeline({
            mode: 'SUBMIT',
            stateStore: store,
            snapshot: editedSnap,
            deployment: { ...baseDeployment, deploymentId: editedSnap.deploymentId, commitSha: editedSnap.commitSha },
            liveFetcher: makeMockLiveFetcher(editedSnap),
            indexNowTransport: async () => {
              apiCalled = true;
              return { status: 200, headers: {}, bodyText: '' };
            },
            liveEnabled: true,
            execute: true,
            indexNowKey: MOCK_KEY,
          }),
        /SIMULATED_WAL_DISK_FULL/
      );
      assert.equal(apiCalled, false);
      store.writePendingIntent = origWritePending;

      // Now simulate 429 -> queued in retry-queue.json
      const res429 = await runIndexNowPipeline({
        mode: 'SUBMIT',
        stateStore: store,
        snapshot: editedSnap,
        deployment: { ...baseDeployment, deploymentId: editedSnap.deploymentId, commitSha: editedSnap.commitSha },
        liveFetcher: makeMockLiveFetcher(editedSnap),
        indexNowTransport: async () => ({ status: 429, headers: { 'retry-after': '1' }, bodyText: '' }),
        liveEnabled: true,
        execute: true,
        indexNowKey: MOCK_KEY,
      });
      assert.equal(res429.historyEntry.actualSubmittedCount, 0);
      const queued = store.readRetryQueue();
      assert.equal(queued.length, 1);
      assert.equal(queued[0].lastStatus, 'RATE_LIMITED');

      // Force nextRetryAt to past and run retry queue with 202 response
      store.writeRetryQueue([{ ...queued[0], nextRetryAt: new Date(Date.now() - 1000).toISOString() }]);
      const retryRes = await runRetryQueue({
        stateStore: store,
        currentSnapshot: editedSnap,
        indexNowKey: MOCK_KEY,
        liveEnabled: true,
        execute: true,
        transport: async () => ({ status: 202, headers: {}, bodyText: '' }),
      });
      assert.equal(retryRes.processed, 1);
      assert.equal(retryRes.succeeded, 1);
      assert.equal(retryRes.remaining, 0);

      // Backup & restore verification
      const backupDir = path.join(dir, 'backup-copy');
      store.backupTo(backupDir);
      assert.ok(fs.existsSync(path.join(backupDir, 'baseline.json')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  // 18. Read-only git worktree load from actual Production Commit + Vercel CLI parser
  await runTest('18. Read-only git worktree loads exact Production Commit (a896ab73) & Vercel inspect parser works', () => {
    const prodPagesFromGit = loadPagesFromGitCommitReadOnly(PROD_COMMIT_BASELINE);
    assert.equal(prodPagesFromGit.length, 823);

    const parsed = parseVercelInspectOutput(
      `  General\n    id\t\tdpl_FMbYo8x9gDskN9V5THYLzGg567DF\n    target\tproduction\n    status\t● Ready\n  Aliases\n    ╶ https://www.allcaretan.co.kr\n`,
      PROD_COMMIT_BASELINE
    );
    assert.ok(parsed);
    assert.equal(parsed.deploymentId, PROD_DEPLOY_BASELINE);
    assert.equal(parsed.target, 'production');
    assert.equal(parsed.readyState, 'READY');
    assert.equal(parsed.aliasUrl, OFFICIAL_ORIGIN);
    assert.equal(parsed.commitSha, PROD_COMMIT_BASELINE);
    assert.equal(computeSitemapHash(['https://a.test/1', 'https://a.test/2']).length, 64);
  });

  console.log(`\n=== INDEXNOW TEST SUMMARY: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
