import {
  HttpFetcher,
  INDEXNOW_DEFAULT_CHUNK_SIZE,
  INDEXNOW_NAVER_ENDPOINT,
  INDEXNOW_OFFICIAL_MAX_URLS,
  IndexNowChunkSubmissionResult,
  IndexNowRequestPayload,
  IndexNowResponseStatus,
} from './types';

const VALID_KEY_REGEX = /^[0-9a-f]{32}$/;

export function isValidIndexNowKey(key: string | undefined | null): key is string {
  return typeof key === 'string' && VALID_KEY_REGEX.test(key);
}

export function chunkUrls(
  urls: readonly string[],
  chunkSize: number = INDEXNOW_DEFAULT_CHUNK_SIZE
): string[][] {
  const safeSize = Math.max(1, Math.min(chunkSize, INDEXNOW_OFFICIAL_MAX_URLS));
  const unique = [...new Set(urls)];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += safeSize) {
    chunks.push(unique.slice(i, i + safeSize));
  }
  return chunks;
}

export function buildIndexNowPayload(params: {
  readonly host: string;
  readonly key: string;
  readonly officialOrigin: string;
  readonly urlList: readonly string[];
}): IndexNowRequestPayload {
  if (!isValidIndexNowKey(params.key)) {
    throw new Error('INVALID_INDEXNOW_KEY_FORMAT: must match ^[0-9a-f]{32}$');
  }
  const cleanOrigin = params.officialOrigin.replace(/\/+$/, '');
  const deduped = [...new Set(params.urlList)];
  if (deduped.length === 0) {
    throw new Error('EMPTY_URL_LIST: refusing to build empty IndexNow payload');
  }
  if (deduped.length > INDEXNOW_OFFICIAL_MAX_URLS) {
    throw new Error(`URL_LIST_EXCEEDS_MAX: ${deduped.length} > ${INDEXNOW_OFFICIAL_MAX_URLS}`);
  }
  for (const u of deduped) {
    const parsed = new URL(u);
    if (parsed.hostname !== params.host || parsed.protocol !== 'https:') {
      throw new Error(`HOST_MISMATCH_IN_PAYLOAD: ${u} does not match https://${params.host}`);
    }
  }

  return {
    host: params.host,
    key: params.key,
    keyLocation: `${cleanOrigin}/${params.key}.txt`,
    urlList: deduped,
  };
}

export function parseRetryAfterSeconds(headerValue?: string): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(1, Math.ceil((dateMs - Date.now()) / 1000));
  }
  return null;
}

export function classifyIndexNowHttpStatus(
  httpStatus: number | null,
  retryAfterHeader?: string
): { readonly status: IndexNowResponseStatus; readonly retryAfterSeconds: number | null } {
  if (httpStatus === null) {
    return { status: 'UNKNOWN_DELIVERY', retryAfterSeconds: null };
  }
  if (httpStatus === 200) return { status: 'ACCEPTED', retryAfterSeconds: null };
  if (httpStatus === 202) return { status: 'PENDING_KEY_VALIDATION', retryAfterSeconds: null };
  if (httpStatus === 400) return { status: 'INVALID_REQUEST', retryAfterSeconds: null };
  if (httpStatus === 403) return { status: 'INVALID_KEY', retryAfterSeconds: null };
  if (httpStatus === 422) return { status: 'HOST_OR_URL_MISMATCH', retryAfterSeconds: null };
  if (httpStatus === 429) {
    return {
      status: 'RATE_LIMITED',
      retryAfterSeconds: parseRetryAfterSeconds(retryAfterHeader),
    };
  }
  if (httpStatus >= 500 && httpStatus <= 599) {
    return { status: 'RETRYABLE_FAILURE', retryAfterSeconds: null };
  }
  return { status: 'UNKNOWN_DELIVERY', retryAfterSeconds: null };
}

export function formatKstTimestamp(date: Date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().replace('Z', '+09:00');
}

export interface SubmitChunksOptions {
  readonly host: string;
  readonly officialOrigin: string;
  readonly key: string;
  readonly urls: readonly string[];
  readonly chunkSize?: number;
  readonly endpoint?: string;
  readonly timeoutMs?: number;
  readonly liveEnabled: boolean;
  readonly execute: boolean;
  readonly transport?: HttpFetcher;
}

export async function submitIndexNowChunks(
  options: SubmitChunksOptions
): Promise<IndexNowChunkSubmissionResult[]> {
  if (!options.liveEnabled || !options.execute) {
    throw new Error(
      'LIVE_SUBMISSION_DISABLED: both liveEnabled=true and execute=true are required to send IndexNow requests'
    );
  }
  if (!isValidIndexNowKey(options.key)) {
    throw new Error('INVALID_INDEXNOW_KEY: valid 32-char lowercase hex key required');
  }
  if (!options.transport) {
    throw new Error('TRANSPORT_REQUIRED: explicit HTTP transport must be provided');
  }

  const endpoint = options.endpoint ?? INDEXNOW_NAVER_ENDPOINT;
  const chunks = chunkUrls(options.urls, options.chunkSize ?? INDEXNOW_DEFAULT_CHUNK_SIZE);
  const results: IndexNowChunkSubmissionResult[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const urlList = chunks[i];
    const payload = buildIndexNowPayload({
      host: options.host,
      key: options.key,
      officialOrigin: options.officialOrigin,
      urlList,
    });

    try {
      const resp = await options.transport(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify(payload),
        timeoutMs: options.timeoutMs ?? 15000,
      });

      const retryAfterHeader =
        resp.headers['retry-after'] ?? resp.headers['Retry-After'];
      const classified = classifyIndexNowHttpStatus(resp.status, retryAfterHeader);

      results.push({
        chunkIndex: i,
        urlList,
        httpStatus: resp.status,
        responseStatus: classified.status,
        retryAfterSeconds: classified.retryAfterSeconds,
        timestampKst: formatKstTimestamp(),
      });

      // Halt immediately on fatal auth/request errors (do not spam remaining chunks)
      if (
        classified.status === 'INVALID_KEY' ||
        classified.status === 'INVALID_REQUEST' ||
        classified.status === 'HOST_OR_URL_MISMATCH'
      ) {
        break;
      }
    } catch (err) {
      results.push({
        chunkIndex: i,
        urlList,
        httpStatus: null,
        responseStatus: 'UNKNOWN_DELIVERY',
        retryAfterSeconds: null,
        errorMessage: err instanceof Error ? err.message : String(err),
        timestampKst: formatKstTimestamp(),
      });
    }
  }

  return results;
}
