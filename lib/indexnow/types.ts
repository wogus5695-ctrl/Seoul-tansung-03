/**
 * IndexNow Common Core — Brand-Agnostic Data Contracts
 * Designed for reuse across Allcare, TeumsaeCare, RainGuard, and future sites.
 */

export const INDEXNOW_SCHEMA_VERSION = '1.0.0' as const;
export const INDEXNOW_HASH_POLICY_VERSION = '1.0.0' as const;
export const INDEXNOW_NAVER_ENDPOINT = 'https://searchadvisor.naver.com/indexnow' as const;
export const INDEXNOW_OFFICIAL_MAX_URLS = 10000;
export const INDEXNOW_DEFAULT_CHUNK_SIZE = 500;

export type ChangeType =
  | 'NEW'
  | 'UPDATED'
  | 'REDIRECTED'
  | 'DELETED'
  | 'UNCHANGED'
  | 'EXCLUDED'
  | 'FAILED_VALIDATION';

export type SubmittableChangeType = 'NEW' | 'UPDATED' | 'REDIRECTED' | 'DELETED';

export type IndexNowResponseStatus =
  | 'ACCEPTED'
  | 'PENDING_KEY_VALIDATION'
  | 'INVALID_REQUEST'
  | 'INVALID_KEY'
  | 'HOST_OR_URL_MISMATCH'
  | 'RATE_LIMITED'
  | 'RETRYABLE_FAILURE'
  | 'UNKNOWN_DELIVERY';

export interface RedirectRuleRecord {
  readonly sourceUrl: string;
  readonly targetUrl: string;
  readonly statusCode: 301 | 308;
}

export interface ApprovedDeletionRecord {
  readonly url: string;
  readonly approvedAt: string;
  readonly reason?: string;
}

export interface UrlContentPayload {
  readonly url: string;
  readonly normalizedPath: string;
  readonly pageId: string;
  readonly pageType: string;
  readonly canonicalUrl: string;
  readonly visibility: 'PUBLIC' | 'PRIVATE' | 'RETIRED';
  readonly editorialStatus: 'READY' | 'DRAFT' | 'REVIEW';
  readonly isOperatorApproved: boolean;
  readonly indexPolicy: 'ALLOW' | 'NOINDEX';
  readonly inSitemap: boolean;
  readonly meta: {
    readonly title: string;
    readonly description: string;
    readonly ogTitle?: string;
    readonly ogDescription?: string;
    readonly ogImagePath?: string;
    readonly ogImageAlt?: string;
    readonly canonicalUrl: string;
    readonly robots: { readonly index: boolean; readonly follow: boolean };
  };
  readonly content: {
    readonly h1: string;
    readonly sections: readonly unknown[];
    readonly preparationItems?: readonly string[];
    readonly faq?: readonly { readonly question: string; readonly answer: string }[];
    readonly images?: readonly { readonly filePath: string; readonly alt: string }[];
  };
  readonly structuredData: readonly unknown[];
}

export interface UrlSnapshotRecord {
  readonly url: string;
  readonly normalizedPath: string;
  readonly pageId: string;
  readonly pageType: string;
  readonly canonicalUrl: string;
  readonly visibility: 'PUBLIC' | 'PRIVATE' | 'RETIRED';
  readonly editorialStatus: 'READY' | 'DRAFT' | 'REVIEW';
  readonly isOperatorApproved: boolean;
  readonly indexPolicy: 'ALLOW' | 'NOINDEX';
  readonly inSitemap: boolean;
  readonly contentHash: string;
  readonly metaHash: string;
  readonly schemaHash: string;
  readonly combinedHash: string;
}

export interface IndexNowSnapshotV1 {
  readonly schemaVersion: typeof INDEXNOW_SCHEMA_VERSION;
  readonly hashPolicyVersion: typeof INDEXNOW_HASH_POLICY_VERSION;
  readonly siteId: string;
  readonly officialOrigin: string;
  readonly officialHost: string;
  readonly deploymentId: string;
  readonly commitSha: string;
  readonly capturedAt: string;
  readonly sitemapHash: string;
  readonly publicUrlCount: number;
  readonly redirectRules: readonly RedirectRuleRecord[];
  readonly approvedDeletions: readonly ApprovedDeletionRecord[];
  readonly urls: Readonly<Record<string, UrlSnapshotRecord>>;
  readonly excludedUrls?: readonly { readonly url: string; readonly reason: string }[];
}

export interface UrlGenerationRecord {
  readonly generation: number;
  readonly lastStatus: 'ACTIVE' | 'DELETED' | 'REDIRECTED';
  readonly lastCombinedHash: string | null;
}

export interface ChangeEvent {
  readonly url: string;
  readonly changeType: ChangeType;
  readonly previousCombinedHash: string | null;
  readonly currentCombinedHash: string | null;
  readonly changeGeneration: number;
  readonly urlEventKey: string;
  readonly reason?: string;
  readonly redirectTargetUrl?: string;
}

export interface DiffResult {
  readonly isInitialBaseline: boolean;
  readonly hashPolicyMigrated: boolean;
  readonly deploymentEventKey: string;
  readonly duplicateDeploymentSkipped: boolean;
  readonly events: readonly ChangeEvent[];
  readonly submittable: readonly ChangeEvent[];
  readonly counts: Readonly<Record<ChangeType, number>>;
  readonly nextUrlGenerations: Readonly<Record<string, UrlGenerationRecord>>;
}

export interface ProductionDeploymentInfo {
  readonly deploymentId: string;
  readonly target: 'production' | 'preview' | 'unknown';
  readonly readyState: 'READY' | 'BUILDING' | 'ERROR' | 'CANCELED' | 'UNKNOWN';
  readonly commitSha: string;
  readonly aliasUrl: string;
  readonly verifiedSource: string;
}

export interface LiveHttpResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly bodyText: string;
}

export type HttpFetcher = (
  url: string,
  options?: { readonly method?: 'GET' | 'POST'; readonly headers?: Record<string, string>; readonly body?: string; readonly timeoutMs?: number }
) => Promise<LiveHttpResponse>;

export interface LiveCheckConfig {
  readonly concurrency: number;
  readonly timeoutMs: number;
  readonly maxTransientChecks: number;
  readonly requireKeyFile: boolean;
  readonly expectedKey?: string;
}

export interface LiveUrlValidationResult {
  readonly url: string;
  readonly changeType: SubmittableChangeType;
  readonly valid: boolean;
  readonly httpStatus: number | null;
  readonly reason?: string;
}

export interface ProductionValidationResult {
  readonly valid: boolean;
  readonly globalAbortReasons: readonly string[];
  readonly liveSitemapUrlCount: number | null;
  readonly liveSitemapHash: string | null;
  readonly keyFileVerified: boolean;
  readonly validEvents: readonly ChangeEvent[];
  readonly failedEvents: readonly LiveUrlValidationResult[];
}

export interface IndexNowRequestPayload {
  readonly host: string;
  readonly key: string;
  readonly keyLocation: string;
  readonly urlList: readonly string[];
}

export interface IndexNowChunkSubmissionResult {
  readonly chunkIndex: number;
  readonly urlList: readonly string[];
  readonly httpStatus: number | null;
  readonly responseStatus: IndexNowResponseStatus;
  readonly retryAfterSeconds: number | null;
  readonly errorMessage?: string;
  readonly timestampKst: string;
}

export interface RetryQueueItem {
  readonly queueId: string;
  readonly sourceEventKey: string;
  readonly changeType: SubmittableChangeType;
  readonly urlList: readonly string[];
  readonly targetHashes: Readonly<Record<string, string | null>>;
  readonly lastStatus: IndexNowResponseStatus;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly nextRetryAt: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly requiresOperatorReview: boolean;
  readonly lastError?: string;
}

export interface PendingIntentRecord {
  readonly runId: string;
  readonly deploymentEventKey: string;
  readonly deploymentId: string;
  readonly commitSha: string;
  readonly createdAt: string;
  readonly status: 'IN_FLIGHT' | 'COMPLETED' | 'RECOVERED_UNKNOWN';
  readonly urlList: readonly string[];
  readonly eventKeys: readonly string[];
}

export interface ValidationFailureRecord {
  readonly url: string;
  readonly changeType: SubmittableChangeType;
  readonly failedAt: string;
  readonly deploymentId: string;
  readonly reason: string;
  readonly targetCombinedHash: string | null;
}

export interface BaselineStateFile {
  readonly schemaVersion: typeof INDEXNOW_SCHEMA_VERSION;
  readonly updatedAt: string;
  readonly snapshot: IndexNowSnapshotV1 | null;
  readonly urlGenerations: Readonly<Record<string, UrlGenerationRecord>>;
  readonly submittedDeploymentKeys: readonly string[];
  readonly submittedUrlEventKeys: readonly string[];
  readonly reportedRedirects: Readonly<Record<string, string>>;
  readonly reportedDeletions: readonly string[];
}

export interface SubmissionHistoryEntry {
  readonly runId: string;
  readonly executedAtKst: string;
  readonly mode: 'DRY_RUN' | 'INITIALIZE_BASELINE' | 'SUBMIT' | 'RETRY';
  readonly officialOrigin: string;
  readonly previousDeploymentId: string | null;
  readonly currentDeploymentId: string;
  readonly previousCommit: string | null;
  readonly currentCommit: string;
  readonly previousSitemapCount: number;
  readonly currentSitemapCount: number;
  readonly counts: Readonly<Record<ChangeType, number>>;
  readonly plannedSubmitCount: number;
  readonly actualSubmittedCount: number;
  readonly chunkResults: readonly IndexNowChunkSubmissionResult[];
  readonly stateSaved: boolean;
  readonly notes?: readonly string[];
}

export interface IndexNowSiteAdapter {
  readonly siteId: string;
  readonly officialOrigin: string;
  readonly officialHost: string;
  buildSnapshot(options: {
    readonly deploymentId: string;
    readonly commitSha: string;
    readonly rootDir?: string;
    readonly approvedDeletions?: readonly ApprovedDeletionRecord[];
  }): Promise<IndexNowSnapshotV1> | IndexNowSnapshotV1;
  inspectLiveProductionDeployment?(): Promise<ProductionDeploymentInfo | null>;
}
