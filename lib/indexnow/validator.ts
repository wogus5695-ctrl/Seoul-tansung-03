import { isValidIndexNowKey } from './client';
import { computeSitemapHash } from './hash';
import {
  ChangeEvent,
  HttpFetcher,
  IndexNowSnapshotV1,
  LiveCheckConfig,
  LiveHttpResponse,
  LiveUrlValidationResult,
  ProductionDeploymentInfo,
  ProductionValidationResult,
  SubmittableChangeType,
} from './types';

export const DEFAULT_LIVE_CHECK_CONFIG: LiveCheckConfig = {
  concurrency: 5,
  timeoutMs: 10000,
  maxTransientChecks: 1,
  requireKeyFile: true,
};

export function createNodeHttpFetcher(): HttpFetcher {
  return async (url, options) => {
    const controller = new AbortController();
    const timeoutMs = options?.timeoutMs ?? 10000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        method: options?.method ?? 'GET',
        headers: options?.headers,
        body: options?.body,
        redirect: 'manual',
        signal: controller.signal,
      });
      const headers: Record<string, string> = {};
      resp.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      const bodyText = await resp.text();
      return { status: resp.status, headers, bodyText };
    } finally {
      clearTimeout(timer);
    }
  };
}

export function extractSitemapLocs(xml: string): string[] {
  const locs: string[] = [];
  const regex = /<loc>([^<]+)<\/loc>/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    locs.push(match[1].trim());
  }
  return locs;
}

export function extractCanonicalHref(html: string): string | null {
  const m1 = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
  if (m1) return m1[1].trim();
  const m2 = html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  return m2 ? m2[1].trim() : null;
}

export function hasNoindexDirective(headers: Readonly<Record<string, string>>, html: string): boolean {
  const xRobots = (headers['x-robots-tag'] ?? '').toLowerCase();
  if (xRobots.includes('noindex')) return true;
  const metaMatch = html.match(/<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)["']/i);
  if (metaMatch && metaMatch[1].toLowerCase().includes('noindex')) return true;
  const metaMatchRev = html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']robots["']/i);
  if (metaMatchRev && metaMatchRev[1].toLowerCase().includes('noindex')) return true;
  return false;
}

function normalizeCanonicalForCompare(raw: string): string {
  const parsed = new URL(raw);
  const path = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/+$/, '');
  return `${parsed.protocol}//${parsed.hostname}${path}`;
}

async function fetchWithRetry(
  fetcher: HttpFetcher,
  url: string,
  timeoutMs: number,
  maxRetries: number
): Promise<LiveHttpResponse> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fetcher(url, { method: 'GET', timeoutMs });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => next()));
  return results;
}

export async function validateProductionAndCandidates(params: {
  readonly deployment: ProductionDeploymentInfo | null;
  readonly snapshot: IndexNowSnapshotV1;
  readonly candidateEvents: readonly ChangeEvent[];
  readonly fetcher: HttpFetcher;
  readonly config?: Partial<LiveCheckConfig>;
}): Promise<ProductionValidationResult> {
  const cfg: LiveCheckConfig = { ...DEFAULT_LIVE_CHECK_CONFIG, ...params.config };
  const globalAbortReasons: string[] = [];

  const cleanOrigin = params.snapshot.officialOrigin.replace(/\/+$/, '');
  const officialHost = params.snapshot.officialHost;

  // 1. Multi-factor Production Deployment Gate (never rely on VERCEL_ENV alone)
  if (!params.deployment) {
    globalAbortReasons.push('PRODUCTION_DEPLOYMENT_UNVERIFIED');
  } else {
    if (params.deployment.target !== 'production') {
      globalAbortReasons.push(`DEPLOYMENT_TARGET_NOT_PRODUCTION:${params.deployment.target}`);
    }
    if (params.deployment.readyState !== 'READY') {
      globalAbortReasons.push(`DEPLOYMENT_NOT_READY:${params.deployment.readyState}`);
    }
    if (!params.deployment.deploymentId || !params.deployment.deploymentId.startsWith('dpl_')) {
      globalAbortReasons.push(`INVALID_DEPLOYMENT_ID:${params.deployment.deploymentId}`);
    }
    if (params.deployment.aliasUrl.replace(/\/+$/, '') !== cleanOrigin) {
      globalAbortReasons.push(`ALIAS_MISMATCH:${params.deployment.aliasUrl}`);
    }
    if (!params.deployment.commitSha || params.deployment.commitSha !== params.snapshot.commitSha) {
      globalAbortReasons.push(
        `PRODUCTION_COMMIT_MISMATCH:deployed=${params.deployment.commitSha},snapshot=${params.snapshot.commitSha}`
      );
    }
  }

  // Host whitelist guard
  if (
    officialHost.includes('vercel.app') ||
    officialHost.includes('localhost') ||
    officialHost.includes('127.0.0.1')
  ) {
    globalAbortReasons.push(`NON_OFFICIAL_HOST:${officialHost}`);
  }

  // 2. Live Sitemap verification
  let liveSitemapUrls: Set<string> = new Set();
  let liveSitemapUrlCount: number | null = null;
  let liveSitemapHash: string | null = null;

  try {
    const smResp = await fetchWithRetry(
      params.fetcher,
      `${cleanOrigin}/sitemap.xml`,
      cfg.timeoutMs,
      cfg.maxTransientChecks
    );
    if (smResp.status !== 200 || !smResp.bodyText.includes('<urlset')) {
      globalAbortReasons.push(`LIVE_SITEMAP_INVALID:HTTP_${smResp.status}`);
    } else {
      const locs = extractSitemapLocs(smResp.bodyText);
      liveSitemapUrls = new Set(locs);
      liveSitemapUrlCount = liveSitemapUrls.size;
      liveSitemapHash = computeSitemapHash([...liveSitemapUrls]);

      if (liveSitemapHash !== params.snapshot.sitemapHash) {
        globalAbortReasons.push(
          `LIVE_SITEMAP_MISMATCH:liveCount=${liveSitemapUrlCount},snapshotCount=${params.snapshot.publicUrlCount}`
        );
      }
    }
  } catch (err) {
    globalAbortReasons.push(
      `LIVE_SITEMAP_FETCH_ERROR:${err instanceof Error ? err.message : String(err)}`
    );
  }

  // 3. Key file verification (when required)
  let keyFileVerified = !cfg.requireKeyFile;
  if (cfg.requireKeyFile) {
    if (!isValidIndexNowKey(cfg.expectedKey)) {
      globalAbortReasons.push('INDEXNOW_KEY_MISSING_OR_INVALID');
    } else {
      try {
        const keyUrl = `${cleanOrigin}/${cfg.expectedKey}.txt`;
        const keyResp = await fetchWithRetry(params.fetcher, keyUrl, cfg.timeoutMs, cfg.maxTransientChecks);
        if (keyResp.status !== 200) {
          globalAbortReasons.push(`KEY_FILE_HTTP_ERROR:${keyResp.status}`);
        } else if (keyResp.bodyText.trim() !== cfg.expectedKey) {
          globalAbortReasons.push('KEY_FILE_CONTENT_MISMATCH');
        } else {
          keyFileVerified = true;
        }
      } catch (err) {
        globalAbortReasons.push(
          `KEY_FILE_FETCH_ERROR:${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  }

  if (globalAbortReasons.length > 0) {
    return {
      valid: false,
      globalAbortReasons,
      liveSitemapUrlCount,
      liveSitemapHash,
      keyFileVerified,
      validEvents: [],
      failedEvents: [],
    };
  }

  // 4. Per-URL live validation (isolated failures preserved, never abort valid URLs)
  const validEvents: ChangeEvent[] = [];
  const failedEvents: LiveUrlValidationResult[] = [];

  await runWithConcurrency(params.candidateEvents, cfg.concurrency, async (ev) => {
    const changeType = ev.changeType as SubmittableChangeType;
    try {
      const parsed = new URL(ev.url);
      if (parsed.protocol !== 'https:' || parsed.hostname !== officialHost) {
        failedEvents.push({
          url: ev.url,
          changeType,
          valid: false,
          httpStatus: null,
          reason: `NON_OFFICIAL_HOST:${parsed.hostname}`,
        });
        return;
      }

      const resp = await fetchWithRetry(params.fetcher, ev.url, cfg.timeoutMs, cfg.maxTransientChecks);

      if (changeType === 'NEW' || changeType === 'UPDATED') {
        if (resp.status !== 200) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: `EXPECTED_HTTP_200_GOT_${resp.status}`,
          });
          return;
        }
        const ct = (resp.headers['content-type'] ?? '').toLowerCase();
        if (ct && !ct.includes('text/html')) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: `NON_HTML_CONTENT_TYPE:${ct}`,
          });
          return;
        }
        if (hasNoindexDirective(resp.headers, resp.bodyText)) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: 'NOINDEX_DETECTED',
          });
          return;
        }
        const canonical = extractCanonicalHref(resp.bodyText);
        if (!canonical) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: 'MISSING_CANONICAL',
          });
          return;
        }
        const normCanonical = normalizeCanonicalForCompare(canonical);
        const normUrl = normalizeCanonicalForCompare(ev.url);
        if (normCanonical !== normUrl) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: `CANONICAL_MISMATCH:${canonical}`,
          });
          return;
        }
        const snapRec = params.snapshot.urls[ev.url];
        if (snapRec?.inSitemap && !liveSitemapUrls.has(ev.url)) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: 'MISSING_FROM_LIVE_SITEMAP',
          });
          return;
        }
        validEvents.push(ev);
        return;
      }

      if (changeType === 'REDIRECTED') {
        if (resp.status !== 301 && resp.status !== 308) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: `EXPECTED_301_OR_308_GOT_${resp.status}`,
          });
          return;
        }
        const loc = resp.headers['location'];
        if (!loc) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: 'MISSING_REDIRECT_LOCATION',
          });
          return;
        }
        const resolvedDest = new URL(loc, cleanOrigin).toString();
        const destParsed = new URL(resolvedDest);
        if (destParsed.hostname !== officialHost) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: `EXTERNAL_REDIRECT_TARGET:${destParsed.hostname}`,
          });
          return;
        }
        if (ev.redirectTargetUrl && normalizeCanonicalForCompare(resolvedDest) !== normalizeCanonicalForCompare(ev.redirectTargetUrl)) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: `REDIRECT_TARGET_MISMATCH:${resolvedDest}`,
          });
          return;
        }
        const destResp = await fetchWithRetry(params.fetcher, resolvedDest, cfg.timeoutMs, cfg.maxTransientChecks);
        if (destResp.status !== 200) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: destResp.status,
            reason: `REDIRECT_TARGET_NOT_200:${destResp.status}`,
          });
          return;
        }
        validEvents.push(ev);
        return;
      }

      if (changeType === 'DELETED') {
        if (resp.status !== 404 && resp.status !== 410) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: `EXPECTED_404_OR_410_GOT_${resp.status}`,
          });
          return;
        }
        if (liveSitemapUrls.has(ev.url)) {
          failedEvents.push({
            url: ev.url,
            changeType,
            valid: false,
            httpStatus: resp.status,
            reason: 'DELETED_URL_STILL_IN_SITEMAP',
          });
          return;
        }
        validEvents.push(ev);
        return;
      }
    } catch (err) {
      failedEvents.push({
        url: ev.url,
        changeType,
        valid: false,
        httpStatus: null,
        reason: `LIVE_FETCH_ERROR:${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });

  return {
    valid: true,
    globalAbortReasons: [],
    liveSitemapUrlCount,
    liveSitemapHash,
    keyFileVerified,
    validEvents,
    failedEvents,
  };
}
