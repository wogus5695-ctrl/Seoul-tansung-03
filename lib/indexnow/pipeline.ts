import crypto from 'node:crypto';
import {
  formatKstTimestamp,
  isValidIndexNowKey,
  submitIndexNowChunks,
} from './client';
import { diffSnapshots } from './diff';
import { LocalIndexNowStateStore } from './state';
import {
  BaselineStateFile,
  ChangeEvent,
  DiffResult,
  HttpFetcher,
  INDEXNOW_DEFAULT_CHUNK_SIZE,
  INDEXNOW_SCHEMA_VERSION,
  IndexNowChunkSubmissionResult,
  IndexNowSnapshotV1,
  LiveCheckConfig,
  ProductionDeploymentInfo,
  ProductionValidationResult,
  RetryQueueItem,
  SubmissionHistoryEntry,
  SubmittableChangeType,
  ValidationFailureRecord,
} from './types';
import { validateProductionAndCandidates } from './validator';

export interface PipelineRunOptions {
  readonly mode: 'DRY_RUN' | 'INITIALIZE_BASELINE' | 'SUBMIT';
  readonly stateStore: LocalIndexNowStateStore;
  readonly snapshot: IndexNowSnapshotV1;
  readonly deployment: ProductionDeploymentInfo | null;
  readonly liveFetcher?: HttpFetcher;
  readonly indexNowTransport?: HttpFetcher;
  readonly liveCheckConfig?: Partial<LiveCheckConfig>;
  readonly liveEnabled?: boolean;
  readonly execute?: boolean;
  readonly indexNowKey?: string;
  readonly chunkSize?: number;
  readonly skipLiveValidationInDryRun?: boolean;
}

export interface PipelineRunResult {
  readonly runId: string;
  readonly diff: DiffResult;
  readonly validation: ProductionValidationResult | null;
  readonly chunkResults: readonly IndexNowChunkSubmissionResult[];
  readonly historyEntry: SubmissionHistoryEntry;
  readonly recoveredIntent: RetryQueueItem | null;
  readonly abortedReason?: string;
}

const BACKOFF_429_SEC = [60, 180, 600];
const BACKOFF_500_SEC = [30, 120, 300];
const MAX_RETRY_ATTEMPTS = 3;
const MAX_QUEUE_RETENTION_MS = 72 * 60 * 60 * 1000;

function computeNextRetryAt(
  status: IndexNowChunkSubmissionResult['responseStatus'],
  attemptCount: number,
  retryAfterSeconds: number | null
): string {
  let delaySec = 300;
  if (status === 'RATE_LIMITED') {
    delaySec = retryAfterSeconds ?? BACKOFF_429_SEC[Math.min(attemptCount - 1, BACKOFF_429_SEC.length - 1)];
  } else if (status === 'RETRYABLE_FAILURE') {
    delaySec = BACKOFF_500_SEC[Math.min(attemptCount - 1, BACKOFF_500_SEC.length - 1)];
  }
  return new Date(Date.now() + delaySec * 1000).toISOString();
}

export function reconcileRetryQueueWithSnapshot(
  queue: readonly RetryQueueItem[],
  snapshot: IndexNowSnapshotV1
): RetryQueueItem[] {
  const nowMs = Date.now();
  const kept: RetryQueueItem[] = [];

  for (const item of queue) {
    // Filter out URLs whose current production state has changed since the failure
    const validUrls = item.urlList.filter((u) => {
      const expectedHash = item.targetHashes[u];
      if (expectedHash === undefined) return true; // recovered unknown intent
      const curr = snapshot.urls[u];
      if (item.changeType === 'DELETED' || item.changeType === 'REDIRECTED') {
        return !curr;
      }
      return Boolean(curr && curr.combinedHash === expectedHash);
    });

    if (validUrls.length === 0) continue;

    const expired = Date.parse(item.expiresAt) <= nowMs;
    kept.push({
      ...item,
      urlList: validUrls,
      requiresOperatorReview: item.requiresOperatorReview || expired,
    });
  }

  return kept;
}

export async function runIndexNowPipeline(options: PipelineRunOptions): Promise<PipelineRunResult> {
  const runId = `run-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const isMutating = options.mode !== 'DRY_RUN';
  const releaseLock = isMutating ? options.stateStore.acquireLock() : () => {};

  try {
    const recoveredIntent = isMutating ? options.stateStore.recoverInterruptedIntent() : null;
    const prevState = options.stateStore.readBaseline();
    const prevValidationFailures = options.stateStore.readValidationFailures();

    // Re-include previously failed validation URLs if still present & matching in current snapshot
    const diff = diffSnapshots({
      previousState: prevState,
      currentSnapshot: options.snapshot,
    });

    const candidateByUrl = new Map<string, ChangeEvent>(diff.submittable.map((e) => [e.url, e]));
    const approvedDelSet = new Set(options.snapshot.approvedDeletions.map((d) => d.url));
    const redirectBySource = new Map(options.snapshot.redirectRules.map((r) => [r.sourceUrl, r]));
    for (const vf of prevValidationFailures) {
      if (candidateByUrl.has(vf.url)) continue;
      const curr = options.snapshot.urls[vf.url];
      if (curr && (vf.changeType === 'NEW' || vf.changeType === 'UPDATED')) {
        candidateByUrl.set(vf.url, {
          url: vf.url,
          changeType: vf.changeType,
          previousCombinedHash: null,
          currentCombinedHash: curr.combinedHash,
          changeGeneration: diff.nextUrlGenerations[vf.url]?.generation ?? 1,
          urlEventKey: `reverify-${vf.url}-${curr.combinedHash}`,
          reason: 'REVERIFY_PREVIOUS_VALIDATION_FAILURE',
        });
      } else if (!curr && vf.changeType === 'DELETED' && approvedDelSet.has(vf.url)) {
        candidateByUrl.set(vf.url, {
          url: vf.url,
          changeType: 'DELETED',
          previousCombinedHash: vf.targetCombinedHash,
          currentCombinedHash: null,
          changeGeneration: diff.nextUrlGenerations[vf.url]?.generation ?? 1,
          urlEventKey: `reverify-del-${vf.url}`,
          reason: 'REVERIFY_PREVIOUS_VALIDATION_FAILURE',
        });
      } else if (!curr && vf.changeType === 'REDIRECTED' && redirectBySource.has(vf.url)) {
        candidateByUrl.set(vf.url, {
          url: vf.url,
          changeType: 'REDIRECTED',
          previousCombinedHash: vf.targetCombinedHash,
          currentCombinedHash: null,
          changeGeneration: diff.nextUrlGenerations[vf.url]?.generation ?? 1,
          urlEventKey: `reverify-redir-${vf.url}`,
          redirectTargetUrl: redirectBySource.get(vf.url)?.targetUrl,
          reason: 'REVERIFY_PREVIOUS_VALIDATION_FAILURE',
        });
      }
    }
    const allCandidates = [...candidateByUrl.values()];

    // Validate production & candidates (when fetcher provided, or mandatory for INITIALIZE_BASELINE / SUBMIT)
    let validation: ProductionValidationResult | null = null;
    if (options.liveFetcher && !(options.mode === 'DRY_RUN' && options.skipLiveValidationInDryRun)) {
      validation = await validateProductionAndCandidates({
        deployment: options.deployment,
        snapshot: options.snapshot,
        candidateEvents: options.mode === 'INITIALIZE_BASELINE' ? [] : allCandidates,
        fetcher: options.liveFetcher,
        config: {
          ...options.liveCheckConfig,
          requireKeyFile:
            options.mode === 'SUBMIT'
              ? (options.liveCheckConfig?.requireKeyFile ?? true)
              : (options.liveCheckConfig?.requireKeyFile ?? false),
          expectedKey: options.indexNowKey ?? options.liveCheckConfig?.expectedKey,
        },
      });
    }

    const baseHistory = (overrides: Partial<SubmissionHistoryEntry>): SubmissionHistoryEntry => ({
      runId,
      executedAtKst: formatKstTimestamp(),
      mode: options.mode,
      officialOrigin: options.snapshot.officialOrigin,
      previousDeploymentId: prevState?.snapshot?.deploymentId ?? null,
      currentDeploymentId: options.snapshot.deploymentId,
      previousCommit: prevState?.snapshot?.commitSha ?? null,
      currentCommit: options.snapshot.commitSha,
      previousSitemapCount: prevState?.snapshot?.publicUrlCount ?? 0,
      currentSitemapCount: options.snapshot.publicUrlCount,
      counts: diff.counts,
      plannedSubmitCount: allCandidates.length,
      actualSubmittedCount: 0,
      chunkResults: [],
      stateSaved: false,
      ...overrides,
    });

    // Global validation failure -> abort immediately, protect existing BASELINE
    if (validation && !validation.valid) {
      const entry = baseHistory({
        notes: [`GLOBAL_VALIDATION_FAILED:${validation.globalAbortReasons.join(',')}`],
      });
      if (isMutating) {
        options.stateStore.appendHistory(entry);
      }
      return {
        runId,
        diff,
        validation,
        chunkResults: [],
        historyEntry: entry,
        recoveredIntent,
        abortedReason: validation.globalAbortReasons.join(', '),
      };
    }

    // Mode 1: DRY_RUN (zero API calls, zero state writes)
    if (options.mode === 'DRY_RUN') {
      const entry = baseHistory({
        plannedSubmitCount: validation ? validation.validEvents.length : allCandidates.length,
        notes: [
          diff.isInitialBaseline ? 'INITIAL_BASELINE_DRY_RUN' : 'CHANGE_DIFF_DRY_RUN',
          'NO_REAL_API_CALL',
        ],
      });
      return {
        runId,
        diff,
        validation,
        chunkResults: [],
        historyEntry: entry,
        recoveredIntent,
      };
    }

    // Mode 2: INITIALIZE_BASELINE (0 IndexNow submissions enforced)
    if (options.mode === 'INITIALIZE_BASELINE') {
      const nextBaseline: BaselineStateFile = {
        schemaVersion: INDEXNOW_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        snapshot: options.snapshot,
        urlGenerations: diff.nextUrlGenerations,
        submittedDeploymentKeys: [],
        submittedUrlEventKeys: [],
        reportedRedirects: Object.fromEntries(
          options.snapshot.redirectRules.map((r) => [r.sourceUrl, r.targetUrl])
        ),
        reportedDeletions: options.snapshot.approvedDeletions.map((d) => d.url),
      };
      options.stateStore.writeBaseline(nextBaseline);
      const entry = baseHistory({
        plannedSubmitCount: 0,
        actualSubmittedCount: 0,
        stateSaved: true,
        notes: ['INITIAL_BASELINE_REGISTERED_ZERO_SUBMISSIONS'],
      });
      options.stateStore.appendHistory(entry);
      return {
        runId,
        diff,
        validation,
        chunkResults: [],
        historyEntry: entry,
        recoveredIntent,
      };
    }

    // Mode 3: SUBMIT (strictly gated)
    if (!prevState || !prevState.snapshot) {
      return {
        runId,
        diff,
        validation,
        chunkResults: [],
        historyEntry: baseHistory({ notes: ['ABORTED:NO_BASELINE_EXISTS'] }),
        recoveredIntent,
        abortedReason: 'NO_BASELINE_EXISTS',
      };
    }

    if (!options.liveEnabled || !options.execute) {
      return {
        runId,
        diff,
        validation,
        chunkResults: [],
        historyEntry: baseHistory({ notes: ['ABORTED:LIVE_SUBMISSION_DISABLED'] }),
        recoveredIntent,
        abortedReason: 'LIVE_SUBMISSION_DISABLED',
      };
    }

    if (!isValidIndexNowKey(options.indexNowKey)) {
      return {
        runId,
        diff,
        validation,
        chunkResults: [],
        historyEntry: baseHistory({ notes: ['ABORTED:INVALID_INDEXNOW_KEY'] }),
        recoveredIntent,
        abortedReason: 'INVALID_INDEXNOW_KEY',
      };
    }

    const readyEvents = validation ? validation.validEvents : allCandidates;
    const failedValidations: ValidationFailureRecord[] = (validation?.failedEvents ?? []).map((f) => ({
      url: f.url,
      changeType: f.changeType,
      failedAt: new Date().toISOString(),
      deploymentId: options.snapshot.deploymentId,
      reason: f.reason ?? 'VALIDATION_FAILED',
      targetCombinedHash: options.snapshot.urls[f.url]?.combinedHash ?? null,
    }));

    // Reconcile existing retry queue against current snapshot
    const existingQueue = reconcileRetryQueueWithSnapshot(
      options.stateStore.readRetryQueue(),
      options.snapshot
    );

    if (readyEvents.length === 0) {
      // Save validation failures & advance baseline even when 0 ready URLs to submit
      options.stateStore.writeValidationFailures(failedValidations);
      options.stateStore.writeRetryQueue(existingQueue);
      const nextBaseline: BaselineStateFile = {
        ...prevState,
        updatedAt: new Date().toISOString(),
        snapshot: options.snapshot,
        urlGenerations: diff.nextUrlGenerations,
      };
      options.stateStore.writeBaseline(nextBaseline);
      const entry = baseHistory({
        plannedSubmitCount: 0,
        actualSubmittedCount: 0,
        stateSaved: true,
        notes: [diff.duplicateDeploymentSkipped ? 'DUPLICATE_DEPLOYMENT_SKIPPED' : 'NO_ELIGIBLE_URLS'],
      });
      options.stateStore.appendHistory(entry);
      return {
        runId,
        diff,
        validation,
        chunkResults: [],
        historyEntry: entry,
        recoveredIntent,
      };
    }

    // Write-Ahead Intent BEFORE calling IndexNow API (if this throws, API is NEVER called!)
    options.stateStore.writePendingIntent({
      runId,
      deploymentEventKey: diff.deploymentEventKey,
      deploymentId: options.snapshot.deploymentId,
      commitSha: options.snapshot.commitSha,
      createdAt: new Date().toISOString(),
      status: 'IN_FLIGHT',
      urlList: readyEvents.map((e) => e.url),
      eventKeys: readyEvents.map((e) => e.urlEventKey),
    });

    const chunkResults = await submitIndexNowChunks({
      host: options.snapshot.officialHost,
      officialOrigin: options.snapshot.officialOrigin,
      key: options.indexNowKey,
      urls: readyEvents.map((e) => e.url),
      chunkSize: options.chunkSize ?? INDEXNOW_DEFAULT_CHUNK_SIZE,
      liveEnabled: options.liveEnabled,
      execute: options.execute,
      transport: options.indexNowTransport,
    });

    const acceptedUrlSet = new Set<string>();
    const newRetryItems: RetryQueueItem[] = [];
    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + MAX_QUEUE_RETENTION_MS).toISOString();

    for (const chunk of chunkResults) {
      if (chunk.responseStatus === 'ACCEPTED' || chunk.responseStatus === 'PENDING_KEY_VALIDATION') {
        for (const u of chunk.urlList) acceptedUrlSet.add(u);
      } else if (
        chunk.responseStatus === 'RATE_LIMITED' ||
        chunk.responseStatus === 'RETRYABLE_FAILURE' ||
        chunk.responseStatus === 'UNKNOWN_DELIVERY'
      ) {
        const isUnknown = chunk.responseStatus === 'UNKNOWN_DELIVERY';
        const targetHashes: Record<string, string | null> = {};
        for (const u of chunk.urlList) {
          targetHashes[u] = options.snapshot.urls[u]?.combinedHash ?? null;
        }
        newRetryItems.push({
          queueId: `${runId}-chunk-${chunk.chunkIndex}`,
          sourceEventKey: diff.deploymentEventKey,
          changeType: (readyEvents.find((e) => e.url === chunk.urlList[0])?.changeType ?? 'UPDATED') as SubmittableChangeType,
          urlList: chunk.urlList,
          targetHashes,
          lastStatus: chunk.responseStatus,
          attemptCount: 1,
          maxAttempts: isUnknown ? 1 : MAX_RETRY_ATTEMPTS,
          nextRetryAt: computeNextRetryAt(chunk.responseStatus, 1, chunk.retryAfterSeconds),
          createdAt: nowIso,
          expiresAt: expiresIso,
          requiresOperatorReview: isUnknown,
          lastError: chunk.errorMessage ?? chunk.responseStatus,
        });
      }
      // 400 / 403 / 422 -> do NOT auto-retry; preserved in history & operator alert
    }

    const acceptedEventKeys = readyEvents
      .filter((e) => acceptedUrlSet.has(e.url))
      .map((e) => e.urlEventKey);

    const nextReportedRedirects = { ...(prevState.reportedRedirects ?? {}) };
    const nextReportedDeletions = new Set(prevState.reportedDeletions ?? []);
    for (const ev of readyEvents) {
      if (!acceptedUrlSet.has(ev.url)) continue;
      if (ev.changeType === 'REDIRECTED' && ev.redirectTargetUrl) {
        nextReportedRedirects[ev.url] = ev.redirectTargetUrl;
      } else if (ev.changeType === 'DELETED') {
        nextReportedDeletions.add(ev.url);
      }
    }

    const nextBaseline: BaselineStateFile = {
      schemaVersion: INDEXNOW_SCHEMA_VERSION,
      updatedAt: nowIso,
      snapshot: options.snapshot,
      urlGenerations: diff.nextUrlGenerations,
      submittedDeploymentKeys:
        newRetryItems.length === 0 && failedValidations.length === 0
          ? [...new Set([...(prevState.submittedDeploymentKeys ?? []), diff.deploymentEventKey])]
          : (prevState.submittedDeploymentKeys ?? []),
      submittedUrlEventKeys: [
        ...new Set([...(prevState.submittedUrlEventKeys ?? []), ...acceptedEventKeys]),
      ],
      reportedRedirects: nextReportedRedirects,
      reportedDeletions: [...nextReportedDeletions],
    };

    options.stateStore.writeRetryQueue([...existingQueue, ...newRetryItems]);
    options.stateStore.writeValidationFailures(failedValidations);
    options.stateStore.writeBaseline(nextBaseline);
    options.stateStore.clearPendingIntent();

    const entry = baseHistory({
      plannedSubmitCount: readyEvents.length,
      actualSubmittedCount: acceptedUrlSet.size,
      chunkResults,
      stateSaved: true,
    });
    options.stateStore.appendHistory(entry);

    return {
      runId,
      diff,
      validation,
      chunkResults,
      historyEntry: entry,
      recoveredIntent,
    };
  } finally {
    releaseLock();
  }
}

export async function runRetryQueue(params: {
  readonly stateStore: LocalIndexNowStateStore;
  readonly currentSnapshot: IndexNowSnapshotV1;
  readonly indexNowKey: string;
  readonly liveEnabled: boolean;
  readonly execute: boolean;
  readonly transport: HttpFetcher;
}): Promise<{
  readonly processed: number;
  readonly succeeded: number;
  readonly remaining: number;
  readonly operatorReviewCount: number;
}> {
  const releaseLock = params.stateStore.acquireLock();
  try {
    const queue = reconcileRetryQueueWithSnapshot(
      params.stateStore.readRetryQueue(),
      params.currentSnapshot
    );
    const nowMs = Date.now();
    const remaining: RetryQueueItem[] = [];
    let processed = 0;
    let succeeded = 0;

    for (const item of queue) {
      if (item.requiresOperatorReview || item.attemptCount >= item.maxAttempts) {
        remaining.push({ ...item, requiresOperatorReview: true });
        continue;
      }
      if (Date.parse(item.nextRetryAt) > nowMs) {
        remaining.push(item);
        continue;
      }

      processed++;
      const [res] = await submitIndexNowChunks({
        host: params.currentSnapshot.officialHost,
        officialOrigin: params.currentSnapshot.officialOrigin,
        key: params.indexNowKey,
        urls: item.urlList,
        liveEnabled: params.liveEnabled,
        execute: params.execute,
        transport: params.transport,
      });

      if (res && (res.responseStatus === 'ACCEPTED' || res.responseStatus === 'PENDING_KEY_VALIDATION')) {
        succeeded++;
      } else {
        const nextAttempts = item.attemptCount + 1;
        const fatal =
          res?.responseStatus === 'INVALID_KEY' ||
          res?.responseStatus === 'INVALID_REQUEST' ||
          res?.responseStatus === 'HOST_OR_URL_MISMATCH';
        remaining.push({
          ...item,
          attemptCount: nextAttempts,
          lastStatus: res?.responseStatus ?? 'UNKNOWN_DELIVERY',
          nextRetryAt: computeNextRetryAt(
            res?.responseStatus ?? 'RETRYABLE_FAILURE',
            nextAttempts,
            res?.retryAfterSeconds ?? null
          ),
          requiresOperatorReview: fatal || nextAttempts >= item.maxAttempts,
          lastError: res?.errorMessage ?? res?.responseStatus,
        });
      }
    }

    params.stateStore.writeRetryQueue(remaining);
    return {
      processed,
      succeeded,
      remaining: remaining.length,
      operatorReviewCount: remaining.filter((r) => r.requiresOperatorReview).length,
    };
  } finally {
    releaseLock();
  }
}
