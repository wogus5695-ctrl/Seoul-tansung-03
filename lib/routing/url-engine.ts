import { OFFICIAL_SITE_ORIGIN, SITE_CONFIG_V2 } from '../../content/site/site.config';
import { PageDocument } from '../types/v2';

/**
 * M01. URL ENGINE
 * - Canonical URL generation locked to production origin
 * - Path normalization and format validation
 * - Collision detection across pageId and path
 */

const VALID_PATH_REGEX = /^\/$|^(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+$/;

export function normalizePath(rawPath: string): string {
  if (!rawPath || rawPath.trim() === '' || rawPath.trim() === '/') {
    return '/';
  }
  const cleaned = rawPath.trim().replace(/\/+/g, '/').replace(/\/$/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

export function isValidV2Path(pathStr: string): boolean {
  const normalized = normalizePath(pathStr);
  return VALID_PATH_REGEX.test(normalized);
}

export function buildCanonicalUrl(
  relativePath: string,
  siteOrigin: string = SITE_CONFIG_V2.siteOrigin || OFFICIAL_SITE_ORIGIN
): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const normalized = normalizePath(relativePath);
  if (normalized === '/') {
    return `${cleanOrigin}/`;
  }
  return `${cleanOrigin}${normalized}`;
}

export function detectPathCollisions(pages: readonly PageDocument[]): {
  readonly duplicatePageIds: readonly string[];
  readonly duplicatePaths: readonly string[];
} {
  const seenIds = new Set<string>();
  const dupIds = new Set<string>();
  const seenPaths = new Set<string>();
  const dupPaths = new Set<string>();

  for (const page of pages) {
    if (seenIds.has(page.pageId)) {
      dupIds.add(page.pageId);
    }
    seenIds.add(page.pageId);

    const norm = normalizePath(page.path);
    if (seenPaths.has(norm)) {
      dupPaths.add(norm);
    }
    seenPaths.add(norm);
  }

  return {
    duplicatePageIds: Array.from(dupIds),
    duplicatePaths: Array.from(dupPaths),
  };
}
