import crypto from 'node:crypto';
import {
  ChangeType,
  INDEXNOW_HASH_POLICY_VERSION,
  UrlContentPayload,
  UrlSnapshotRecord,
} from './types';

/**
 * Deterministic normalization & SHA-256 hashing for substantive content change detection.
 * Excludes build timestamps, deployment IDs, bundle hashes, object key order,
 * insignificant whitespace, and auto-expanded regional directory link lists.
 */

export function normalizeTextValue(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .trim();
}

const EXCLUDED_OBJECT_KEYS = new Set([
  '_sourceFile',
  'contentUpdatedAt',
  'dateModified',
  'reviewStatus',
  'candidateQueries',
  'buildId',
  'deploymentId',
  'capturedAt',
]);

export function canonicalizeValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string') {
    return normalizeTextValue(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sortedKeys = Object.keys(record).sort();
    const out: Record<string, unknown> = {};
    for (const key of sortedKeys) {
      if (EXCLUDED_OBJECT_KEYS.has(key)) continue;
      const val = record[key];
      if (val === undefined) continue;
      out[key] = canonicalizeValue(val);
    }
    return out;
  }
  return String(value);
}

/**
 * Strips dynamically auto-expanded regional link lists from `region_links` sections
 * while preserving authored static copy (heading, subtitle, coverageNote, metroCards).
 */
export function sanitizeSectionForHash(section: unknown): unknown {
  if (!section || typeof section !== 'object') {
    return canonicalizeValue(section);
  }
  const sec = section as Record<string, unknown>;
  if (sec.type === 'region_links') {
    return canonicalizeValue({
      id: sec.id,
      type: sec.type,
      variant: sec.variant,
      mode: sec.mode,
      eyebrow: sec.eyebrow,
      heading: sec.heading,
      subtitle: sec.subtitle,
      coverageNote: sec.coverageNote,
      metroCards: sec.metroCards,
      allLinkLabel: sec.allLinkLabel,
      allLinkHref: sec.allLinkHref,
    });
  }
  return canonicalizeValue(sec);
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

export function buildUrlSnapshotRecord(payload: UrlContentPayload): UrlSnapshotRecord {
  const sanitizedSections = payload.content.sections.map((s) => sanitizeSectionForHash(s));

  const contentHash = sha256Hex(
    canonicalJson({
      policy: INDEXNOW_HASH_POLICY_VERSION,
      h1: payload.content.h1,
      sections: sanitizedSections,
      preparationItems: payload.content.preparationItems ?? null,
      faq: payload.content.faq ?? null,
      images: payload.content.images ?? null,
    })
  );

  const metaHash = sha256Hex(
    canonicalJson({
      policy: INDEXNOW_HASH_POLICY_VERSION,
      meta: payload.meta,
    })
  );

  const schemaHash = sha256Hex(
    canonicalJson({
      policy: INDEXNOW_HASH_POLICY_VERSION,
      structuredData: payload.structuredData,
    })
  );

  const combinedHash = sha256Hex(`${contentHash}|${metaHash}|${schemaHash}`);

  return {
    url: payload.url,
    normalizedPath: payload.normalizedPath,
    pageId: payload.pageId,
    pageType: payload.pageType,
    canonicalUrl: payload.canonicalUrl,
    visibility: payload.visibility,
    editorialStatus: payload.editorialStatus,
    isOperatorApproved: payload.isOperatorApproved,
    indexPolicy: payload.indexPolicy,
    inSitemap: payload.inSitemap,
    contentHash,
    metaHash,
    schemaHash,
    combinedHash,
  };
}

export function computeSitemapHash(urls: readonly string[]): string {
  const uniqueSorted = [...new Set(urls)].sort();
  return sha256Hex(uniqueSorted.join('\n'));
}

export function computeDeploymentEventKey(params: {
  readonly deploymentId: string;
  readonly commitSha: string;
  readonly submittableUrls: readonly string[];
}): string {
  const sortedUrls = [...new Set(params.submittableUrls)].sort().join('\n');
  const sortedUrlHash = sha256Hex(sortedUrls);
  return sha256Hex(`${params.deploymentId}|${params.commitSha}|${sortedUrlHash}`);
}

export function computeUrlChangeEventKey(params: {
  readonly url: string;
  readonly changeType: ChangeType;
  readonly previousCombinedHash: string | null;
  readonly currentCombinedHash: string | null;
  readonly changeGeneration: number;
}): string {
  return sha256Hex(
    [
      params.url,
      params.changeType,
      params.previousCombinedHash ?? 'NONE',
      params.currentCombinedHash ?? 'NONE',
      String(params.changeGeneration),
    ].join('|')
  );
}
