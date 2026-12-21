import fs from 'fs';
import path from 'path';
import { PageDocument, PageType } from '../types/v2';
import { normalizePath } from '../routing/url-engine';

/**
 * M02. PAGE REGISTRY
 * Automatically discovers and loads all independent JSON page files from content/pages/.
 * Eliminates dual maintenance between manual lists and page files.
 * Supports dependency injection (custom pagesDir or pages array) for isolated testing.
 */

export const DEFAULT_PAGES_DIR = path.join(process.cwd(), 'content', 'pages');

export function isLocalPreviewEnabled(): boolean {
  return (
    process.env.NODE_ENV === 'development' ||
    process.env.ALLCARE_LOCAL_PREVIEW === 'true'
  );
}

/**
 * Strictly true ONLY inside a Vercel Preview deployment (never Production).
 * Cannot be activated by URL query params, cookies, or request headers.
 */
export function isVercelPreviewEnabled(): boolean {
  return process.env.VERCEL_ENV === 'preview';
}

const VERCEL_PREVIEW_ALLOWED_TYPES: ReadonlySet<PageType> = new Set([
  'HOME',
  'SERVICE_INDEX',
  'SERVICE',
  'SERVICE_AREA',
  'AREA_INDEX',
  'AREA',
  'ABOUT',
  'CONTACT',
]);

export function isPageAllowedInVercelPreview(page: PageDocument): boolean {
  return VERCEL_PREVIEW_ALLOWED_TYPES.has(page.pageType);
}

let cachedDefaultPages: PageDocument[] | null = null;

export function loadAllPages(pagesDir?: string): PageDocument[] {
  const qaOverride =
    process.env.VERCEL !== '1' && process.env.V2_QA_PAGES_DIR
      ? process.env.V2_QA_PAGES_DIR
      : undefined;
  const isDefaultLoad = !pagesDir && !qaOverride;
  if (isDefaultLoad && process.env.NODE_ENV !== 'development' && cachedDefaultPages) {
    return cachedDefaultPages;
  }

  const resolvedDir = pagesDir ?? qaOverride ?? DEFAULT_PAGES_DIR;
  if (!fs.existsSync(/*turbopackIgnore: true*/ resolvedDir)) {
    return [];
  }

  const files = fs
    .readdirSync(/*turbopackIgnore: true*/ resolvedDir)
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .sort();

  const pages: PageDocument[] = [];
  for (const file of files) {
    const fullPath = path.join(/*turbopackIgnore: true*/ resolvedDir, file);
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ fullPath, 'utf8');
    const parsed = JSON.parse(raw) as PageDocument;
    pages.push({
      ...parsed,
      path: normalizePath(parsed.path),
      _sourceFile: file,
    });
  }

  if (isDefaultLoad && process.env.NODE_ENV !== 'development') {
    cachedDefaultPages = pages;
  }

  return pages;
}

export function isPageAccessible(
  page: PageDocument,
  allowLocalPreview: boolean = isLocalPreviewEnabled()
): boolean {
  if (page.governance.visibility === 'PUBLIC') {
    return true;
  }
  if (page.governance.visibility === 'RETIRED') {
    return false;
  }
  // Local development preview: all draft pages accessible locally
  if (allowLocalPreview) {
    return true;
  }
  // Vercel Preview deployment ONLY: expose only externally reviewable page types
  // (unverified cases /cases and /cases/case-* remain blocked 404).
  if (isVercelPreviewEnabled() && isPageAllowedInVercelPreview(page)) {
    return true;
  }
  // Production runtime: PRIVATE / DRAFT pages return 404
  return false;
}

export function getPageByPath(
  targetPath: string,
  options?: {
    pages?: readonly PageDocument[];
    pagesDir?: string;
    includeUnpublished?: boolean;
  }
): PageDocument | null {
  const pages = options?.pages ?? loadAllPages(options?.pagesDir);
  const norm = normalizePath(targetPath);
  const found = pages.find((p) => normalizePath(p.path) === norm);
  if (!found) return null;

  const allowPreview = options?.includeUnpublished ?? isLocalPreviewEnabled();
  if (!isPageAccessible(found, allowPreview)) {
    return null;
  }
  return found;
}

export function getPageById(
  pageId: string,
  options?: { pages?: readonly PageDocument[]; pagesDir?: string }
): PageDocument | null {
  const pages = options?.pages ?? loadAllPages(options?.pagesDir);
  return pages.find((p) => p.pageId === pageId) ?? null;
}

export function getPagesByType(
  pageType: PageType,
  options?: {
    pages?: readonly PageDocument[];
    pagesDir?: string;
    onlyPublic?: boolean;
  }
): PageDocument[] {
  const pages = options?.pages ?? loadAllPages(options?.pagesDir);
  const onlyPublic = options?.onlyPublic ?? !isLocalPreviewEnabled();
  return pages.filter((p) => {
    if (p.pageType !== pageType) return false;
    if (onlyPublic && p.governance.visibility !== 'PUBLIC') return false;
    return true;
  });
}

export function getPublicPages(options?: {
  pages?: readonly PageDocument[];
  pagesDir?: string;
}): PageDocument[] {
  const pages = options?.pages ?? loadAllPages(options?.pagesDir);
  return pages.filter((p) => p.governance.visibility === 'PUBLIC');
}
