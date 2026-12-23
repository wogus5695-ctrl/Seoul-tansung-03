import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BaselineStateFile,
  INDEXNOW_SCHEMA_VERSION,
  PendingIntentRecord,
  RetryQueueItem,
  SubmissionHistoryEntry,
  ValidationFailureRecord,
} from './types';

/**
 * Streamlined Local Persistent State Store (STEP INDEXNOW-03 V2.0)
 * - Atomic file writes (temp + rename)
 * - Same-machine advisory lock (.lock with stale detection)
 * - Write-Ahead Intent log (pending-intent.json) written BEFORE API calls
 * - Separated baseline.json, history.jsonl, retry-queue.json, validation-failures.json
 * - Independent backup & restore utilities
 */

export const STATE_FILES = {
  baseline: 'baseline.json',
  pendingIntent: 'pending-intent.json',
  history: 'history.jsonl',
  retryQueue: 'retry-queue.json',
  validationFailures: 'validation-failures.json',
  lock: '.lock',
} as const;

const STALE_LOCK_MS = 15 * 60 * 1000;

export function atomicWriteFile(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export class LocalIndexNowStateStore {
  readonly stateDir: string;

  constructor(stateDir: string) {
    this.stateDir = path.resolve(stateDir);
  }

  private filePath(name: keyof typeof STATE_FILES): string {
    return path.join(this.stateDir, STATE_FILES[name]);
  }

  ensureDir(): void {
    fs.mkdirSync(this.stateDir, { recursive: true });
  }

  acquireLock(): () => void {
    this.ensureDir();
    const lockPath = this.filePath('lock');
    const tryCreate = () => {
      const fd = fs.openSync(lockPath, 'wx');
      try {
        fs.writeFileSync(
          fd,
          JSON.stringify({ pid: process.pid, acquiredAt: new Date().toISOString() }),
          'utf8'
        );
      } finally {
        fs.closeSync(fd);
      }
    };

    try {
      tryCreate();
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EEXIST' && fs.existsSync(lockPath)) {
        const stat = fs.statSync(lockPath);
        if (Date.now() - stat.mtimeMs > STALE_LOCK_MS) {
          fs.unlinkSync(lockPath);
          tryCreate();
        } else {
          throw new Error(`STATE_LOCK_ACTIVE: another IndexNow process holds ${lockPath}`);
        }
      } else {
        throw err;
      }
    }

    return () => {
      if (fs.existsSync(lockPath)) {
        try {
          fs.unlinkSync(lockPath);
        } catch {
          // ignore cleanup race
        }
      }
    };
  }

  readBaseline(): BaselineStateFile | null {
    const p = this.filePath('baseline');
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8')) as BaselineStateFile;
  }

  writeBaseline(state: BaselineStateFile): void {
    atomicWriteFile(this.filePath('baseline'), `${JSON.stringify(state, null, 2)}\n`);
  }

  readPendingIntent(): PendingIntentRecord | null {
    const p = this.filePath('pendingIntent');
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8')) as PendingIntentRecord;
  }

  writePendingIntent(intent: PendingIntentRecord): void {
    atomicWriteFile(this.filePath('pendingIntent'), `${JSON.stringify(intent, null, 2)}\n`);
  }

  clearPendingIntent(): void {
    const p = this.filePath('pendingIntent');
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }

  /**
   * Crash recovery: if a previous run terminated while IN_FLIGHT (after API call, before save),
   * convert it into an UNKNOWN_DELIVERY item in retry-queue (requiring operator review)
   * and mark the intent recovered.
   */
  recoverInterruptedIntent(): RetryQueueItem | null {
    const pending = this.readPendingIntent();
    if (!pending || pending.status !== 'IN_FLIGHT') return null;

    const now = new Date();
    const expires = new Date(now.getTime() + 72 * 60 * 60 * 1000);
    const recoveredItem: RetryQueueItem = {
      queueId: `recovered-${pending.runId}`,
      sourceEventKey: pending.deploymentEventKey,
      changeType: 'UPDATED',
      urlList: pending.urlList,
      targetHashes: {},
      lastStatus: 'UNKNOWN_DELIVERY',
      attemptCount: 1,
      maxAttempts: 1,
      nextRetryAt: now.toISOString(),
      createdAt: pending.createdAt,
      expiresAt: expires.toISOString(),
      requiresOperatorReview: true,
      lastError: 'INTERRUPTED_IN_FLIGHT_WAL_RECOVERY',
    };

    const queue = this.readRetryQueue();
    if (!queue.some((q) => q.queueId === recoveredItem.queueId)) {
      this.writeRetryQueue([...queue, recoveredItem]);
    }
    this.writePendingIntent({ ...pending, status: 'RECOVERED_UNKNOWN' });
    return recoveredItem;
  }

  readRetryQueue(): RetryQueueItem[] {
    const p = this.filePath('retryQueue');
    if (!fs.existsSync(p)) return [];
    return JSON.parse(fs.readFileSync(p, 'utf8')) as RetryQueueItem[];
  }

  writeRetryQueue(items: readonly RetryQueueItem[]): void {
    atomicWriteFile(this.filePath('retryQueue'), `${JSON.stringify(items, null, 2)}\n`);
  }

  readValidationFailures(): ValidationFailureRecord[] {
    const p = this.filePath('validationFailures');
    if (!fs.existsSync(p)) return [];
    return JSON.parse(fs.readFileSync(p, 'utf8')) as ValidationFailureRecord[];
  }

  writeValidationFailures(items: readonly ValidationFailureRecord[]): void {
    atomicWriteFile(this.filePath('validationFailures'), `${JSON.stringify(items, null, 2)}\n`);
  }

  appendHistory(entry: SubmissionHistoryEntry): void {
    this.ensureDir();
    fs.appendFileSync(this.filePath('history'), `${JSON.stringify(entry)}\n`, 'utf8');
  }

  readHistory(): SubmissionHistoryEntry[] {
    const p = this.filePath('history');
    if (!fs.existsSync(p)) return [];
    return fs
      .readFileSync(p, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as SubmissionHistoryEntry);
  }

  backupTo(backupDir: string): string {
    const target = path.resolve(backupDir);
    fs.mkdirSync(target, { recursive: true });
    for (const key of ['baseline', 'pendingIntent', 'history', 'retryQueue', 'validationFailures'] as const) {
      const src = this.filePath(key);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(target, STATE_FILES[key]));
      }
    }
    return target;
  }

  restoreFrom(backupDir: string): void {
    const srcDir = path.resolve(backupDir);
    this.ensureDir();
    for (const key of ['baseline', 'pendingIntent', 'history', 'retryQueue', 'validationFailures'] as const) {
      const src = path.join(srcDir, STATE_FILES[key]);
      if (fs.existsSync(src)) {
        atomicWriteFile(this.filePath(key), fs.readFileSync(src, 'utf8'));
      }
    }
  }
}

export function createEmptyBaselineState(): BaselineStateFile {
  return {
    schemaVersion: INDEXNOW_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    snapshot: null,
    urlGenerations: {},
    submittedDeploymentKeys: [],
    submittedUrlEventKeys: [],
    reportedRedirects: {},
    reportedDeletions: [],
  };
}
