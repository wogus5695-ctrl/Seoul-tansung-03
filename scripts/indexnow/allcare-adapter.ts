import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { REGION_REGISTRY } from '../../content/regions/regions.registry';
import { SERVICE_REGISTRY } from '../../content/services/services.registry';
import { resolveRegionalTemplateSections } from '../../content/shared/regional-page-templates';
import { OFFICIAL_SITE_HOST, OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../content/site/site.config';
import { getApprovedMediaAsset } from '../../lib/content/image-engine';
import { loadAllPages } from '../../lib/content/page-registry';
import { buildUrlSnapshotRecord, computeSitemapHash } from '../../lib/indexnow/hash';
import {
  ApprovedDeletionRecord,
  INDEXNOW_HASH_POLICY_VERSION,
  INDEXNOW_SCHEMA_VERSION,
  IndexNowSiteAdapter,
  IndexNowSnapshotV1,
  ProductionDeploymentInfo,
  RedirectRuleRecord,
  UrlContentPayload,
  UrlSnapshotRecord,
} from '../../lib/indexnow/types';
import { getAllGuideSlugs, getAnyGuideBySlug } from '../../lib/legacy/keyword-guides-data';
import { LEGACY_REDIRECT_301_RULES } from '../../lib/routing/legacy-migration';
import { buildBreadcrumbs } from '../../lib/routing/link-engine';
import { buildCanonicalUrl, normalizePath } from '../../lib/routing/url-engine';
import { evaluatePageIndexing } from '../../lib/seo/indexing-engine';
import { buildPageMetadata } from '../../lib/seo/meta-engine';
import { buildPageJsonLd } from '../../lib/seo/schema-engine';
import { ContentSection, PageDocument } from '../../lib/types/v2';

export const ALLCARE_SITE_ID = 'allcaretan-v2' as const;
export const DEFAULT_LOCAL_STATE_DIR = path.join(process.cwd(), '.indexnow-state');
export const DEFAULT_LOCAL_CONFIG_PATH = path.join(process.cwd(), '.indexnow-config.json');

export interface LocalIndexNowRuntimeConfig {
  readonly siteId?: string;
  readonly officialOrigin?: string;
  readonly key?: string;
  readonly keyLocation?: string;
  readonly liveEnabled?: boolean;
  readonly stateDir?: string;
  readonly backupDir?: string;
}

export function loadLocalRuntimeConfig(
  configPath: string = DEFAULT_LOCAL_CONFIG_PATH
): LocalIndexNowRuntimeConfig {
  if (!fs.existsSync(configPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as LocalIndexNowRuntimeConfig;
  } catch {
    return {};
  }
}

function collectSectionImages(sections: readonly ContentSection[]): { filePath: string; alt: string }[] {
  const images: { filePath: string; alt: string }[] = [];
  const pushAsset = (imageId?: string | null, customAlt?: string) => {
    if (!imageId) return;
    const asset = getApprovedMediaAsset(imageId, MEDIA_REGISTRY);
    if (!asset) return;
    images.push({
      filePath: asset.filePath,
      alt: customAlt?.trim() || asset.defaultAlt,
    });
  };

  for (const sec of sections) {
    if ('imageId' in sec) {
      pushAsset(sec.imageId, 'imageAlt' in sec ? sec.imageAlt : undefined);
    }
    if (sec.type === 'before_after') {
      for (const item of sec.items) {
        pushAsset(item.beforeImageId, item.beforeAlt);
        pushAsset(item.afterImageId, item.afterAlt);
      }
    } else if (sec.type === 'process') {
      for (const step of sec.steps) {
        pushAsset(step.imageId, step.imageAlt);
      }
    } else if (sec.type === 'gallery') {
      for (const item of sec.items) {
        pushAsset(item.imageId, item.alt ?? item.caption);
      }
    } else if (sec.type === 'comparison') {
      for (const item of sec.items) {
        pushAsset(item.imageId, item.imageAlt);
      }
    } else if (sec.type === 'wall_prep_diagram') {
      pushAsset(sec.diagram.imageId, sec.diagram.imageAlt);
    } else if (sec.type === 'bento_grid') {
      for (const item of sec.items) {
        pushAsset(item.imageId, item.imageAlt);
      }
    }
  }
  return images;
}

function buildPayloadForPage(page: PageDocument, allPages: readonly PageDocument[]): UrlContentPayload {
  const canonicalUrl = buildCanonicalUrl(page.path, OFFICIAL_SITE_ORIGIN);
  const idx = evaluatePageIndexing(page);
  const resolvedSections = resolveRegionalTemplateSections(page, allPages, false);
  const meta = buildPageMetadata(page, { siteConfig: SITE_CONFIG_V2, media: MEDIA_REGISTRY });
  const breadcrumbs = buildBreadcrumbs(page, allPages, false);
  const jsonLd = buildPageJsonLd({
    page,
    breadcrumbs,
    siteConfig: SITE_CONFIG_V2,
    media: MEDIA_REGISTRY,
    regions: REGION_REGISTRY,
    services: SERVICE_REGISTRY,
  });

  const ogAsset =
    getApprovedMediaAsset(page.seo.ogImageId, MEDIA_REGISTRY) ??
    getApprovedMediaAsset(SITE_CONFIG_V2.defaultOgImageId, MEDIA_REGISTRY);

  const faqSection = resolvedSections.find((s) => s.type === 'faq');
  const faqItems =
    page.faq && page.faq.length > 0
      ? page.faq
      : faqSection && faqSection.type === 'faq'
        ? faqSection.items
        : undefined;

  const estSection = resolvedSections.find((s) => s.type === 'estimate_guide');
  const resolvedPrepItems =
    estSection && estSection.type === 'estimate_guide' && estSection.preparation
      ? estSection.preparation.items.map((it) => `${it.step}:${it.title}:${it.description}`)
      : page.preparationItems;

  return {
    url: canonicalUrl,
    normalizedPath: normalizePath(page.path),
    pageId: page.pageId,
    pageType: page.pageType,
    canonicalUrl,
    visibility: page.governance.visibility,
    editorialStatus: page.governance.editorialStatus,
    isOperatorApproved: page.governance.isOperatorApproved,
    indexPolicy: page.governance.indexPolicy,
    inSitemap: idx.isSitemapEligible,
    meta: {
      title: typeof meta.title === 'string' ? meta.title : page.seo.title,
      description: meta.description ?? page.seo.description,
      ogTitle: page.seo.ogTitle,
      ogDescription: page.seo.ogDescription,
      ogImagePath: ogAsset?.filePath,
      ogImageAlt: ogAsset?.defaultAlt,
      canonicalUrl,
      robots: idx.robotsDirective,
    },
    content: {
      h1: page.h1,
      sections: resolvedSections,
      preparationItems: resolvedPrepItems,
      faq: faqItems,
      images: collectSectionImages(resolvedSections),
    },
    structuredData: jsonLd,
  };
}

function buildLegacyGuidePayloads(): UrlContentPayload[] {
  const payloads: UrlContentPayload[] = [];

  // Legacy Guide Index (/guide)
  const indexCanonical = buildCanonicalUrl('/guide', OFFICIAL_SITE_ORIGIN);
  const slugs = getAllGuideSlugs();
  payloads.push({
    url: indexCanonical,
    normalizedPath: '/guide',
    pageId: 'legacy-guide-index',
    pageType: 'LEGACY_GUIDE_INDEX',
    canonicalUrl: indexCanonical,
    visibility: 'PUBLIC',
    editorialStatus: 'READY',
    isOperatorApproved: true,
    indexPolicy: 'ALLOW',
    inSitemap: true,
    meta: {
      title: '탄성코트 시공 가이드 | 올케어',
      description: '베란다·세탁실 탄성코트 시공 전 확인 기준과 관리 가이드를 정리했습니다.',
      canonicalUrl: indexCanonical,
      robots: { index: true, follow: true },
    },
    content: {
      h1: '탄성코트 시공 가이드',
      sections: [{ id: 'guide-index-count', type: 'guide_index', guideCount: slugs.length }],
    },
    structuredData: [],
  });

  // 32 Preserved Legacy Guides (/guide/[slug])
  for (const slug of slugs) {
    const guide = getAnyGuideBySlug(slug, OFFICIAL_SITE_ORIGIN);
    if (!guide) continue;
    const relPath = `/guide/${guide.slug}`;
    const canonicalUrl = buildCanonicalUrl(relPath, OFFICIAL_SITE_ORIGIN);
    payloads.push({
      url: canonicalUrl,
      normalizedPath: relPath,
      pageId: `legacy-guide-${guide.slug}`,
      pageType: 'LEGACY_GUIDE',
      canonicalUrl,
      visibility: 'PUBLIC',
      editorialStatus: 'READY',
      isOperatorApproved: true,
      indexPolicy: 'ALLOW',
      inSitemap: true,
      meta: {
        title: guide.title,
        description: guide.description,
        canonicalUrl,
        robots: { index: true, follow: true },
      },
      content: {
        h1: guide.h1,
        sections: guide.sections,
      },
      structuredData: [
        {
          '@type': 'Article',
          headline: guide.h1,
          description: guide.description,
          datePublished: guide.publishedAt,
          mainEntityOfPage: canonicalUrl,
        },
      ],
    });
  }

  return payloads;
}

export function buildAllcareSnapshotFromPages(params: {
  readonly pages: readonly PageDocument[];
  readonly deploymentId: string;
  readonly commitSha: string;
  readonly includeLegacyGuides?: boolean;
  readonly approvedDeletions?: readonly ApprovedDeletionRecord[];
  readonly extraRedirectRules?: readonly RedirectRuleRecord[];
}): IndexNowSnapshotV1 {
  const urls: Record<string, UrlSnapshotRecord> = {};
  const excludedUrls: { url: string; reason: string }[] = [];

  for (const page of params.pages) {
    const idx = evaluatePageIndexing(page);
    const canonicalUrl = buildCanonicalUrl(page.path, OFFICIAL_SITE_ORIGIN);
    if (!idx.isSitemapEligible) {
      excludedUrls.push({
        url: canonicalUrl,
        reason: idx.exclusionReasons.join(',') || 'NOT_ELIGIBLE',
      });
      continue;
    }
    const payload = buildPayloadForPage(page, params.pages);
    urls[canonicalUrl] = buildUrlSnapshotRecord(payload);
  }

  if (params.includeLegacyGuides !== false) {
    for (const gp of buildLegacyGuidePayloads()) {
      urls[gp.url] = buildUrlSnapshotRecord(gp);
    }
  }

  const redirectRules: RedirectRuleRecord[] = LEGACY_REDIRECT_301_RULES.filter(
    (r) => r.sourceQueryK === null
  ).map((r) => ({
    sourceUrl: buildCanonicalUrl(r.sourcePath, OFFICIAL_SITE_ORIGIN),
    targetUrl: buildCanonicalUrl(r.targetPath, OFFICIAL_SITE_ORIGIN),
    statusCode: 301 as const,
  }));

  if (params.extraRedirectRules) {
    redirectRules.push(...params.extraRedirectRules);
  }

  const sitemapUrls = Object.values(urls)
    .filter((u) => u.inSitemap)
    .map((u) => u.url);

  return {
    schemaVersion: INDEXNOW_SCHEMA_VERSION,
    hashPolicyVersion: INDEXNOW_HASH_POLICY_VERSION,
    siteId: ALLCARE_SITE_ID,
    officialOrigin: OFFICIAL_SITE_ORIGIN,
    officialHost: OFFICIAL_SITE_HOST,
    deploymentId: params.deploymentId,
    commitSha: params.commitSha,
    capturedAt: new Date().toISOString(),
    sitemapHash: computeSitemapHash(sitemapUrls),
    publicUrlCount: sitemapUrls.length,
    redirectRules,
    approvedDeletions: params.approvedDeletions ?? [],
    urls,
    excludedUrls,
  };
}

/**
 * Loads PageDocuments from an isolated temporary read-only git worktree at an exact commitSha
 * without modifying or checking out the main working tree.
 */
export function loadPagesFromGitCommitReadOnly(
  commitSha: string,
  repoDir: string = process.cwd()
): PageDocument[] {
  const tmpWorktree = fs.mkdtempSync(path.join(os.tmpdir(), 'allcare-indexnow-wt-'));
  try {
    execFileSync('git', ['worktree', 'add', '--detach', tmpWorktree, commitSha], {
      cwd: repoDir,
      stdio: 'pipe',
    });
    const pagesDir = path.join(tmpWorktree, 'content', 'pages');
    return loadAllPages(pagesDir);
  } finally {
    try {
      execFileSync('git', ['worktree', 'remove', '--force', tmpWorktree], {
        cwd: repoDir,
        stdio: 'pipe',
      });
    } catch {
      fs.rmSync(tmpWorktree, { recursive: true, force: true });
    }
  }
}

/**
 * Parses `vercel inspect https://www.allcaretan.co.kr` output (read-only).
 */
export function parseVercelInspectOutput(
  stdout: string,
  commitShaOverride?: string
): ProductionDeploymentInfo | null {
  const idMatch = stdout.match(/\bid\s+(dpl_[A-Za-z0-9]+)/);
  const targetMatch = stdout.match(/\btarget\s+(\S+)/);
  const statusMatch = stdout.match(/\bstatus\s+[^\w]*(\w+)/);
  const aliasMatch = stdout.match(/https:\/\/www\.allcaretan\.co\.kr/);
  if (!idMatch) return null;

  const targetRaw = (targetMatch?.[1] ?? '').toLowerCase();
  const statusRaw = (statusMatch?.[1] ?? '').toUpperCase();

  return {
    deploymentId: idMatch[1],
    target: targetRaw === 'production' ? 'production' : targetRaw === 'preview' ? 'preview' : 'unknown',
    readyState: statusRaw === 'READY' ? 'READY' : 'UNKNOWN',
    commitSha: commitShaOverride ?? '',
    aliasUrl: aliasMatch ? OFFICIAL_SITE_ORIGIN : '',
    verifiedSource: 'vercel-cli-inspect',
  };
}

export function inspectLiveProductionViaVercelCli(
  commitShaOverride?: string,
  cwd: string = process.cwd()
): ProductionDeploymentInfo | null {
  try {
    const isWin = process.platform === 'win32';
    const cmd = isWin ? 'cmd' : 'npx';
    const args = isWin
      ? ['/c', `npx vercel inspect ${OFFICIAL_SITE_ORIGIN} 2>&1`]
      : ['vercel', 'inspect', OFFICIAL_SITE_ORIGIN];
    const out = execFileSync(cmd, args, {
      cwd,
      encoding: 'utf8',
      timeout: 30000,
    });
    return parseVercelInspectOutput(out, commitShaOverride);
  } catch {
    return null;
  }
}

export const allcareIndexNowAdapter: IndexNowSiteAdapter = {
  siteId: ALLCARE_SITE_ID,
  officialOrigin: OFFICIAL_SITE_ORIGIN,
  officialHost: OFFICIAL_SITE_HOST,

  buildSnapshot(options) {
    const pages = options.rootDir
      ? loadAllPages(path.join(options.rootDir, 'content', 'pages'))
      : options.commitSha && options.commitSha !== 'LOCAL_HEAD'
        ? loadPagesFromGitCommitReadOnly(options.commitSha)
        : loadAllPages();

    return buildAllcareSnapshotFromPages({
      pages,
      deploymentId: options.deploymentId,
      commitSha: options.commitSha,
      approvedDeletions: options.approvedDeletions,
    });
  },

  async inspectLiveProductionDeployment() {
    return inspectLiveProductionViaVercelCli();
  },
};
