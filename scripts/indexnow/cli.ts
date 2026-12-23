import { execFileSync } from 'node:child_process';
import { runIndexNowPipeline, runRetryQueue } from '../../lib/indexnow/pipeline';
import { LocalIndexNowStateStore } from '../../lib/indexnow/state';
import { createNodeHttpFetcher } from '../../lib/indexnow/validator';
import {
  allcareIndexNowAdapter,
  DEFAULT_LOCAL_STATE_DIR,
  inspectLiveProductionViaVercelCli,
  loadLocalRuntimeConfig,
} from './allcare-adapter';

function getArg(args: readonly string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function hasFlag(args: readonly string[], name: string): boolean {
  return args.includes(name);
}

function resolveGitHead(): string {
  return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] && !args[0].startsWith('--') ? args[0] : 'dry-run';
  const localCfg = loadLocalRuntimeConfig();
  const stateDir = getArg(args, '--state-dir') ?? localCfg.stateDir ?? DEFAULT_LOCAL_STATE_DIR;
  const store = new LocalIndexNowStateStore(stateDir);
  const liveEnabled =
    process.env.INDEXNOW_LIVE_ENABLED !== undefined
      ? process.env.INDEXNOW_LIVE_ENABLED === 'true'
      : Boolean(localCfg.liveEnabled);
  const indexNowKey = process.env.INDEXNOW_KEY ?? localCfg.key;

  if (command === 'status') {
    const baseline = store.readBaseline();
    const queue = store.readRetryQueue();
    const failures = store.readValidationFailures();
    const history = store.readHistory();
    const pending = store.readPendingIntent();
    console.log(
      JSON.stringify(
        {
          stateDir: store.stateDir,
          backupDir: localCfg.backupDir ?? null,
          liveEnabled,
          hasBaseline: Boolean(baseline?.snapshot),
          baselineDeploymentId: baseline?.snapshot?.deploymentId ?? null,
          baselineCommitSha: baseline?.snapshot?.commitSha ?? null,
          baselinePublicUrlCount: baseline?.snapshot?.publicUrlCount ?? 0,
          retryQueueCount: queue.length,
          validationFailureCount: failures.length,
          pendingIntentStatus: pending?.status ?? null,
          historyRuns: history.length,
          lastRun: history.length > 0 ? history[history.length - 1] : null,
        },
        null,
        2
      )
    );
    return;
  }

  if (command === 'backup') {
    const target = getArg(args, '--to');
    if (!target) {
      throw new Error('Missing --to <backupDir>');
    }
    const saved = store.backupTo(target);
    console.log(JSON.stringify({ action: 'BACKUP_OK', backupDir: saved }, null, 2));
    return;
  }

  if (command === 'restore') {
    const src = getArg(args, '--from');
    if (!src) {
      throw new Error('Missing --from <backupDir>');
    }
    store.restoreFrom(src);
    console.log(JSON.stringify({ action: 'RESTORE_OK', stateDir: store.stateDir }, null, 2));
    return;
  }

  const commitSha = getArg(args, '--commit') ?? resolveGitHead();
  const explicitDeploymentId = getArg(args, '--deployment-id');
  const skipLiveCheck = hasFlag(args, '--skip-live-check');
  const execute = hasFlag(args, '--execute');

  const deployment = explicitDeploymentId
    ? {
        deploymentId: explicitDeploymentId,
        target: 'production' as const,
        readyState: 'READY' as const,
        commitSha,
        aliasUrl: allcareIndexNowAdapter.officialOrigin,
        verifiedSource: 'cli-arg',
      }
    : inspectLiveProductionViaVercelCli(commitSha);

  const snapshot = await allcareIndexNowAdapter.buildSnapshot({
    deploymentId: deployment?.deploymentId ?? 'UNVERIFIED_DEPLOYMENT',
    commitSha,
  });

  if (command === 'snapshot') {
    console.log(
      JSON.stringify(
        {
          siteId: snapshot.siteId,
          officialOrigin: snapshot.officialOrigin,
          deploymentId: snapshot.deploymentId,
          commitSha: snapshot.commitSha,
          publicUrlCount: snapshot.publicUrlCount,
          sitemapHash: snapshot.sitemapHash,
          excludedCount: snapshot.excludedUrls?.length ?? 0,
        },
        null,
        2
      )
    );
    return;
  }

  const fetcher = createNodeHttpFetcher();

  if (command === 'retry') {
    if (!liveEnabled || !execute) {
      console.log(
        JSON.stringify(
          {
            mode: 'RETRY_DRY_RUN',
            liveEnabled,
            execute,
            queuedItems: store.readRetryQueue().length,
            message: 'Set INDEXNOW_LIVE_ENABLED=true and pass --execute to submit retries.',
          },
          null,
          2
        )
      );
      return;
    }
    const res = await runRetryQueue({
      stateStore: store,
      currentSnapshot: snapshot,
      indexNowKey: indexNowKey ?? '',
      liveEnabled,
      execute,
      transport: fetcher,
    });
    console.log(JSON.stringify({ mode: 'RETRY_EXECUTED', ...res }, null, 2));
    return;
  }

  const mode =
    command === 'initialize-baseline'
      ? 'INITIALIZE_BASELINE'
      : command === 'submit'
        ? 'SUBMIT'
        : 'DRY_RUN';

  const result = await runIndexNowPipeline({
    mode,
    stateStore: store,
    snapshot,
    deployment,
    liveFetcher: skipLiveCheck ? undefined : fetcher,
    indexNowTransport: liveEnabled && execute ? fetcher : undefined,
    liveEnabled,
    execute,
    indexNowKey,
    skipLiveValidationInDryRun: skipLiveCheck,
    liveCheckConfig: {
      requireKeyFile: mode === 'SUBMIT',
      expectedKey: indexNowKey,
    },
  });

  console.log(
    JSON.stringify(
      {
        runId: result.runId,
        mode,
        abortedReason: result.abortedReason ?? null,
        isInitialBaseline: result.diff.isInitialBaseline,
        deploymentId: snapshot.deploymentId,
        commitSha: snapshot.commitSha,
        publicUrlCount: snapshot.publicUrlCount,
        counts: result.diff.counts,
        plannedSubmitCount: result.historyEntry.plannedSubmitCount,
        actualSubmittedCount: result.historyEntry.actualSubmittedCount,
        validationValid: result.validation?.valid ?? null,
        validationGlobalErrors: result.validation?.globalAbortReasons ?? [],
        validationFailedUrls: result.validation?.failedEvents.length ?? 0,
        stateSaved: result.historyEntry.stateSaved,
      },
      null,
      2
    )
  );

  if (result.abortedReason) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[INDEXNOW CLI ERROR]', err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
