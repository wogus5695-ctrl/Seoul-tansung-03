import { execFileSync } from 'node:child_process';
import { runIndexNowPipeline } from '../../lib/indexnow/pipeline';
import { LocalIndexNowStateStore } from '../../lib/indexnow/state';
import { createNodeHttpFetcher } from '../../lib/indexnow/validator';
import {
  allcareIndexNowAdapter,
  DEFAULT_LOCAL_STATE_DIR,
  inspectLiveProductionViaVercelCli,
  loadLocalRuntimeConfig,
} from './allcare-adapter';

/**
 * Integrated Production Release + IndexNow Post-Deploy Pipeline (OPTION C)
 *
 * Flow:
 * 1. Verify approved V2 branch (rebuild/allcaretan-v2) & clean working tree
 * 2. Execute Vercel Production deployment (ONLY when --execute-deploy is explicitly passed)
 * 3. Verify Production deployment READY + official alias https://www.allcaretan.co.kr
 * 4. Build snapshot from exact verified commitSha (isolated read-only worktree)
 * 5. Compare against local BASELINE, validate live URLs, and submit changed URLs
 * 6. Never auto-rollback a healthy website if IndexNow fails (preserve retry queue/history)
 */

const ALLOWED_V2_BRANCH = 'rebuild/allcaretan-v2';

function getArg(args: readonly string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function hasFlag(args: readonly string[], name: string): boolean {
  return args.includes(name);
}

async function main() {
  const args = process.argv.slice(2);
  const localCfg = loadLocalRuntimeConfig();
  const executeDeploy = hasFlag(args, '--execute-deploy');
  const executeIndexNow = hasFlag(args, '--execute-indexnow');
  const liveEnabled =
    process.env.INDEXNOW_LIVE_ENABLED !== undefined
      ? process.env.INDEXNOW_LIVE_ENABLED === 'true'
      : Boolean(localCfg.liveEnabled);
  const indexNowKey = process.env.INDEXNOW_KEY ?? localCfg.key;
  const stateDir = getArg(args, '--state-dir') ?? localCfg.stateDir ?? DEFAULT_LOCAL_STATE_DIR;

  const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
  const commitSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const statusShort = execFileSync('git', ['status', '--short'], { encoding: 'utf8' }).trim();

  if (branch !== ALLOWED_V2_BRANCH) {
    throw new Error(`BRANCH_GUARD: expected ${ALLOWED_V2_BRANCH}, got ${branch} (main is protected)`);
  }
  if (executeDeploy && statusShort.length > 0) {
    throw new Error('WORKING_TREE_DIRTY: commit or clean working tree before Production release');
  }

  if (executeDeploy) {
    console.log(`[RELEASE] Deploying approved commit ${commitSha} to Vercel Production...`);
    const isWin = process.platform === 'win32';
    execFileSync(
      isWin ? 'cmd' : 'npx',
      isWin ? ['/c', 'npx vercel --prod --yes'] : ['vercel', '--prod', '--yes'],
      { stdio: 'inherit' }
    );
  } else {
    console.log('[RELEASE] Dry-run mode (--execute-deploy not passed). Skipping Vercel Production deployment.');
  }

  const verifiedCommit = getArg(args, '--commit') ?? commitSha;
  const deployment = inspectLiveProductionViaVercelCli(verifiedCommit);
  const snapshot = await allcareIndexNowAdapter.buildSnapshot({
    deploymentId: deployment?.deploymentId ?? 'UNVERIFIED_DEPLOYMENT',
    commitSha: verifiedCommit,
  });

  const store = new LocalIndexNowStateStore(stateDir);
  const fetcher = createNodeHttpFetcher();
  const shouldSubmit = executeDeploy && executeIndexNow && liveEnabled;

  const result = await runIndexNowPipeline({
    mode: shouldSubmit ? 'SUBMIT' : 'DRY_RUN',
    stateStore: store,
    snapshot,
    deployment,
    liveFetcher: fetcher,
    indexNowTransport: shouldSubmit ? fetcher : undefined,
    liveEnabled,
    execute: shouldSubmit,
    indexNowKey,
    liveCheckConfig: {
      requireKeyFile: shouldSubmit,
      expectedKey: indexNowKey,
    },
  });

  console.log(
    JSON.stringify(
      {
        pipeline: 'PRODUCTION_RELEASE_INDEXNOW',
        branch,
        commitSha: verifiedCommit,
        executeDeploy,
        shouldSubmit,
        deploymentId: deployment?.deploymentId ?? null,
        counts: result.diff.counts,
        plannedSubmitCount: result.historyEntry.plannedSubmitCount,
        actualSubmittedCount: result.historyEntry.actualSubmittedCount,
        abortedReason: result.abortedReason ?? null,
        websiteRollbackExecuted: false,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[PRODUCTION-RELEASE ERROR]', err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
