import { computeDeploymentEventKey, computeUrlChangeEventKey } from './hash';
import {
  BaselineStateFile,
  ChangeEvent,
  ChangeType,
  DiffResult,
  IndexNowSnapshotV1,
  SubmittableChangeType,
  UrlGenerationRecord,
} from './types';

function emptyCounts(): Record<ChangeType, number> {
  return {
    NEW: 0,
    UPDATED: 0,
    REDIRECTED: 0,
    DELETED: 0,
    UNCHANGED: 0,
    EXCLUDED: 0,
    FAILED_VALIDATION: 0,
  };
}

function isSubmittable(t: ChangeType): t is SubmittableChangeType {
  return t === 'NEW' || t === 'UPDATED' || t === 'REDIRECTED' || t === 'DELETED';
}

export function diffSnapshots(params: {
  readonly previousState: BaselineStateFile | null;
  readonly currentSnapshot: IndexNowSnapshotV1;
  readonly forceHashPolicyMigration?: boolean;
}): DiffResult {
  const { previousState, currentSnapshot } = params;
  const counts = emptyCounts();
  const events: ChangeEvent[] = [];
  const nextUrlGenerations: Record<string, UrlGenerationRecord> = {
    ...(previousState?.urlGenerations ?? {}),
  };

  // Record excluded URLs first (priority 1)
  for (const ex of currentSnapshot.excludedUrls ?? []) {
    counts.EXCLUDED++;
    events.push({
      url: ex.url,
      changeType: 'EXCLUDED',
      previousCombinedHash: null,
      currentCombinedHash: null,
      changeGeneration: 0,
      urlEventKey: computeUrlChangeEventKey({
        url: ex.url,
        changeType: 'EXCLUDED',
        previousCombinedHash: null,
        currentCombinedHash: null,
        changeGeneration: 0,
      }),
      reason: ex.reason,
    });
  }

  // Case 1: Initial BASELINE registration (0 IndexNow submissions)
  if (!previousState || !previousState.snapshot) {
    for (const [url, rec] of Object.entries(currentSnapshot.urls).sort(([a], [b]) => a.localeCompare(b))) {
      nextUrlGenerations[url] = {
        generation: 1,
        lastStatus: 'ACTIVE',
        lastCombinedHash: rec.combinedHash,
      };
      counts.UNCHANGED++;
      events.push({
        url,
        changeType: 'UNCHANGED',
        previousCombinedHash: rec.combinedHash,
        currentCombinedHash: rec.combinedHash,
        changeGeneration: 1,
        urlEventKey: computeUrlChangeEventKey({
          url,
          changeType: 'UNCHANGED',
          previousCombinedHash: rec.combinedHash,
          currentCombinedHash: rec.combinedHash,
          changeGeneration: 1,
        }),
        reason: 'INITIAL_BASELINE_SEED',
      });
    }

    const deploymentEventKey = computeDeploymentEventKey({
      deploymentId: currentSnapshot.deploymentId,
      commitSha: currentSnapshot.commitSha,
      submittableUrls: [],
    });

    return {
      isInitialBaseline: true,
      hashPolicyMigrated: false,
      deploymentEventKey,
      duplicateDeploymentSkipped: false,
      events,
      submittable: [],
      counts,
      nextUrlGenerations,
    };
  }

  const prevSnapshot = previousState.snapshot;
  const hashPolicyMigrated =
    prevSnapshot.hashPolicyVersion !== currentSnapshot.hashPolicyVersion &&
    !params.forceHashPolicyMigration;

  const submittedUrlKeys = new Set(previousState.submittedUrlEventKeys ?? []);
  const reportedRedirects = previousState.reportedRedirects ?? {};
  const reportedDeletions = new Set(previousState.reportedDeletions ?? []);

  const redirectMap = new Map(currentSnapshot.redirectRules.map((r) => [r.sourceUrl, r]));
  const approvedDeletionSet = new Set(currentSnapshot.approvedDeletions.map((d) => d.url));

  const handledUrls = new Set<string>();

  // Priority 3: Approved REDIRECTED rules (new or changed target only; never re-submit already-reported)
  for (const [sourceUrl, rule] of [...redirectMap.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const prevRec = prevSnapshot.urls[sourceUrl];
    const alreadyReportedTarget = reportedRedirects[sourceUrl];
    const isNewlyRedirected = Boolean(prevRec) || (alreadyReportedTarget !== rule.targetUrl && !alreadyReportedTarget);

    if (alreadyReportedTarget === rule.targetUrl) {
      // Already reported unchanged redirect; do not re-submit
      continue;
    }

    if (isNewlyRedirected && !currentSnapshot.urls[sourceUrl]) {
      const prevGen = nextUrlGenerations[sourceUrl];
      const nextGen = (prevGen?.generation ?? 0) + 1;
      nextUrlGenerations[sourceUrl] = {
        generation: nextGen,
        lastStatus: 'REDIRECTED',
        lastCombinedHash: null,
      };
      const urlEventKey = computeUrlChangeEventKey({
        url: sourceUrl,
        changeType: 'REDIRECTED',
        previousCombinedHash: prevRec?.combinedHash ?? null,
        currentCombinedHash: null,
        changeGeneration: nextGen,
      });

      handledUrls.add(sourceUrl);
      if (submittedUrlKeys.has(urlEventKey)) {
        counts.UNCHANGED++;
      } else {
        counts.REDIRECTED++;
        events.push({
          url: sourceUrl,
          changeType: 'REDIRECTED',
          previousCombinedHash: prevRec?.combinedHash ?? null,
          currentCombinedHash: null,
          changeGeneration: nextGen,
          urlEventKey,
          redirectTargetUrl: rule.targetUrl,
          reason: `APPROVED_${rule.statusCode}_REDIRECT`,
        });
      }
    }
  }

  // Priority 4: URLs removed from current snapshot (DELETED vs FAILED_VALIDATION)
  for (const [url, prevRec] of Object.entries(prevSnapshot.urls).sort(([a], [b]) => a.localeCompare(b))) {
    if (currentSnapshot.urls[url] || handledUrls.has(url)) continue;

    if (approvedDeletionSet.has(url)) {
      if (reportedDeletions.has(url)) {
        continue;
      }
      const prevGen = nextUrlGenerations[url];
      const nextGen = (prevGen?.generation ?? 1) + 1;
      nextUrlGenerations[url] = {
        generation: nextGen,
        lastStatus: 'DELETED',
        lastCombinedHash: null,
      };
      const urlEventKey = computeUrlChangeEventKey({
        url,
        changeType: 'DELETED',
        previousCombinedHash: prevRec.combinedHash,
        currentCombinedHash: null,
        changeGeneration: nextGen,
      });
      handledUrls.add(url);
      if (submittedUrlKeys.has(urlEventKey)) {
        counts.UNCHANGED++;
      } else {
        counts.DELETED++;
        events.push({
          url,
          changeType: 'DELETED',
          previousCombinedHash: prevRec.combinedHash,
          currentCombinedHash: null,
          changeGeneration: nextGen,
          urlEventKey,
          reason: 'APPROVED_DELETION',
        });
      }
    } else {
      // Disappeared from snapshot without explicit deletion approval or redirect rule -> FAILED_VALIDATION (never auto-DELETED)
      handledUrls.add(url);
      counts.FAILED_VALIDATION++;
      events.push({
        url,
        changeType: 'FAILED_VALIDATION',
        previousCombinedHash: prevRec.combinedHash,
        currentCombinedHash: null,
        changeGeneration: nextUrlGenerations[url]?.generation ?? 1,
        urlEventKey: computeUrlChangeEventKey({
          url,
          changeType: 'FAILED_VALIDATION',
          previousCombinedHash: prevRec.combinedHash,
          currentCombinedHash: null,
          changeGeneration: nextUrlGenerations[url]?.generation ?? 1,
        }),
        reason: 'UNAPPROVED_REMOVAL_FROM_SNAPSHOT',
      });
    }
  }

  // Priority 5, 6, 7: Active public URLs in current snapshot (NEW / UPDATED / UNCHANGED)
  for (const [url, currRec] of Object.entries(currentSnapshot.urls).sort(([a], [b]) => a.localeCompare(b))) {
    if (handledUrls.has(url)) continue;

    // Guard: non-public or non-approved or non-official host URLs must be EXCLUDED
    if (
      currRec.visibility !== 'PUBLIC' ||
      currRec.editorialStatus !== 'READY' ||
      !currRec.isOperatorApproved ||
      currRec.indexPolicy !== 'ALLOW' ||
      !url.startsWith(`${currentSnapshot.officialOrigin}/`)
    ) {
      counts.EXCLUDED++;
      events.push({
        url,
        changeType: 'EXCLUDED',
        previousCombinedHash: prevSnapshot.urls[url]?.combinedHash ?? null,
        currentCombinedHash: currRec.combinedHash,
        changeGeneration: nextUrlGenerations[url]?.generation ?? 0,
        urlEventKey: computeUrlChangeEventKey({
          url,
          changeType: 'EXCLUDED',
          previousCombinedHash: prevSnapshot.urls[url]?.combinedHash ?? null,
          currentCombinedHash: currRec.combinedHash,
          changeGeneration: nextUrlGenerations[url]?.generation ?? 0,
        }),
        reason: 'NON_ELIGIBLE_PUBLICATION_OR_HOST',
      });
      continue;
    }

    const prevRec = prevSnapshot.urls[url];
    const prevGen = nextUrlGenerations[url];

    if (!prevRec) {
      // NEW (including re-publication after previous DELETED / REDIRECTED)
      const nextGen = (prevGen?.generation ?? 0) + 1;
      nextUrlGenerations[url] = {
        generation: nextGen,
        lastStatus: 'ACTIVE',
        lastCombinedHash: currRec.combinedHash,
      };
      const urlEventKey = computeUrlChangeEventKey({
        url,
        changeType: 'NEW',
        previousCombinedHash: null,
        currentCombinedHash: currRec.combinedHash,
        changeGeneration: nextGen,
      });

      if (submittedUrlKeys.has(urlEventKey)) {
        counts.UNCHANGED++;
      } else {
        counts.NEW++;
        events.push({
          url,
          changeType: 'NEW',
          previousCombinedHash: null,
          currentCombinedHash: currRec.combinedHash,
          changeGeneration: nextGen,
          urlEventKey,
          reason: prevGen?.lastStatus === 'DELETED' ? 'REPUBLISHED_AFTER_DELETION' : 'NEW_PUBLIC_URL',
        });
      }
      continue;
    }

    if (prevRec.combinedHash !== currRec.combinedHash) {
      if (hashPolicyMigrated) {
        // Prevent mass automatic re-submission when hash policy itself changed
        const gen = prevGen?.generation ?? 1;
        nextUrlGenerations[url] = {
          generation: gen,
          lastStatus: 'ACTIVE',
          lastCombinedHash: currRec.combinedHash,
        };
        counts.UNCHANGED++;
        events.push({
          url,
          changeType: 'UNCHANGED',
          previousCombinedHash: prevRec.combinedHash,
          currentCombinedHash: currRec.combinedHash,
          changeGeneration: gen,
          urlEventKey: computeUrlChangeEventKey({
            url,
            changeType: 'UNCHANGED',
            previousCombinedHash: prevRec.combinedHash,
            currentCombinedHash: currRec.combinedHash,
            changeGeneration: gen,
          }),
          reason: 'HASH_POLICY_VERSION_MIGRATION_GUARD',
        });
        continue;
      }

      // UPDATED (including A -> B -> A rollback because generation increments on every transition)
      const nextGen = (prevGen?.generation ?? 1) + 1;
      nextUrlGenerations[url] = {
        generation: nextGen,
        lastStatus: 'ACTIVE',
        lastCombinedHash: currRec.combinedHash,
      };
      const urlEventKey = computeUrlChangeEventKey({
        url,
        changeType: 'UPDATED',
        previousCombinedHash: prevRec.combinedHash,
        currentCombinedHash: currRec.combinedHash,
        changeGeneration: nextGen,
      });

      if (submittedUrlKeys.has(urlEventKey)) {
        counts.UNCHANGED++;
      } else {
        counts.UPDATED++;
        events.push({
          url,
          changeType: 'UPDATED',
          previousCombinedHash: prevRec.combinedHash,
          currentCombinedHash: currRec.combinedHash,
          changeGeneration: nextGen,
          urlEventKey,
          reason: 'SUBSTANTIVE_CONTENT_CHANGED',
        });
      }
      continue;
    }

    // UNCHANGED
    const gen = prevGen?.generation ?? 1;
    nextUrlGenerations[url] = {
      generation: gen,
      lastStatus: 'ACTIVE',
      lastCombinedHash: currRec.combinedHash,
    };
    counts.UNCHANGED++;
    events.push({
      url,
      changeType: 'UNCHANGED',
      previousCombinedHash: prevRec.combinedHash,
      currentCombinedHash: currRec.combinedHash,
      changeGeneration: gen,
      urlEventKey: computeUrlChangeEventKey({
        url,
        changeType: 'UNCHANGED',
        previousCombinedHash: prevRec.combinedHash,
        currentCombinedHash: currRec.combinedHash,
        changeGeneration: gen,
      }),
    });
  }

  const rawSubmittable = events.filter((e) => isSubmittable(e.changeType));
  const deploymentEventKey = computeDeploymentEventKey({
    deploymentId: currentSnapshot.deploymentId,
    commitSha: currentSnapshot.commitSha,
    submittableUrls: rawSubmittable.map((e) => e.url),
  });

  const duplicateDeploymentSkipped =
    rawSubmittable.length > 0 &&
    (previousState.submittedDeploymentKeys ?? []).includes(deploymentEventKey);

  return {
    isInitialBaseline: false,
    hashPolicyMigrated,
    deploymentEventKey,
    duplicateDeploymentSkipped,
    events,
    submittable: duplicateDeploymentSkipped ? [] : rawSubmittable,
    counts,
    nextUrlGenerations,
  };
}
