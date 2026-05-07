import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const TMDB_BASE = "https://api.themoviedb.org";
export const API_KEY = "439c478a771f35c05022f9feabcca01c";

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const FALLBACK_BACKEND_BASE = 'https://mznxiwqjdiq00239q.space';
const FORCED_PROXY_BASE = 'https://xp.dipanshudwive09.workers.dev/';
const DEFAULT_TMDB_API_KEY = '439c478a771f35c05022f9feabcca01c';
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const FETCH_TIMEOUT_MS = 5_500;
const FETCH_RETRIES = 0;
const ENABLE_BACKEND_DISCOVERY = false;
const MAX_SERVERS_TO_PROBE = 100; // Increased to fetch from all available servers
const SERVER_PROBE_CONCURRENCY = 6; // Increased concurrency for faster processing
const MAX_EMBED_SOURCES_PER_SERVER = 4;
const EMBED_SOURCE_PROBE_CONCURRENCY = 2;
const STREAM_HELPER_JS_URL = 'https://xprime.su/_app/immutable/chunks/CZ6AO76J.js';
const STREAM_HELPER_WASM_URL = 'https://xprime.su/_app/immutable/assets/streamhelper_bg.B6MCtTbq.wasm';

type MediaType = 'movie' | 'tv';

interface WatchInfo {
  watchUrl: string;
  tmdbId: number;
  season?: number;
  episode?: number;
  mediaTypeHint: MediaType;
}

interface TmdbDetails {
  mediaType: MediaType;
  id: number;
  title: string;
  year?: number;
  imdbId?: string;
}

interface ServerRow {
  name: string;
  status?: string;
  language?: string;
  embed?: boolean;
}

interface EmbedSourceRow {
  name: string;
  language?: string;
  dl?: boolean;
}

interface ProbeStreamCandidate {
  url: string;
  subServer: string;
  qualityHint?: string;
  typeHint?: string;
  headers?: Record<string, string>;
  languageHint?: string;
}

interface ServerProbeResult {
  name: string;
  status: number;
  ok: boolean;
  requestUrl: string;
  requiresVerification: boolean;
  error?: string;
  language?: string;
  streams: ProbeStreamCandidate[];
}

interface AltchaChallenge {
  algorithm: string;
  challenge: string;
  maxnumber: number;
  salt: string;
  signature: string;
}

interface AltchaSolveResult {
  ok: boolean;
  token?: string;
  error?: string;
  tookMs?: number;
  foundNumber?: number;
}

interface FetchTextResult {
  ok: boolean;
  status: number;
  body: string;
  error?: string;
}

interface Stream {
  name: string;
  title: string;
  url: string;
  quality: string;
  size: string;
  headers?: Record<string, string>;
  subServer?: string;
  language?: string;
  provider: string;
}

const FLAG_CODE_TO_LANGUAGE: Record<string, string> = {
  AE: 'Arabic',
  AR: 'Spanish',
  AU: 'English',
  BR: 'Portuguese',
  CA: 'English',
  CN: 'Chinese',
  DE: 'German',
  ES: 'Spanish',
  FR: 'French',
  GB: 'English',
  IN: 'Hindi',
  IT: 'Italian',
  JP: 'Japanese',
  KR: 'Korean',
  MX: 'Spanish',
  PT: 'Portuguese',
  RU: 'Russian',
  SA: 'Arabic',
  TR: 'Turkish',
  US: 'English',
};

const GENERIC_CONTEXT_KEYS = new Set([
  'url',
  'src',
  'file',
  'link',
  'links',
  'stream',
  'streams',
  'source',
  'sources',
  'quality',
  'qualities',
  'result',
  'results',
  'data',
  'payload',
  'type',
  'headers',
]);

const SUBTITLE_CONTEXT_KEYS = ['subtitle', 'captions', 'caption', 'tracks', 'track', 'vtt', 'srt'];

interface StreamHelperModule {
  f: (input: string) => string;
  k: () => void;
  _: (moduleOrPath?: unknown) => Promise<unknown>;
}

let streamHelperPromise: Promise<StreamHelperModule | null> | null = null;

function toPositiveInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.floor(n);
}

function parseWatchUrl(input: string): WatchInfo {
  const url = new URL(input);
  const segments = url.pathname.split('/').filter(Boolean);
  const watchIdx = segments.indexOf('watch');

  if (watchIdx === -1 || !segments[watchIdx + 1]) {
    throw new Error('Invalid watch URL: expected /watch/<id>');
  }

  const tmdbId = Number(segments[watchIdx + 1]);
  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    throw new Error('Invalid watch URL: id must be numeric');
  }

  const season = toPositiveInt(segments[watchIdx + 2] ?? null);
  const episode = toPositiveInt(segments[watchIdx + 3] ?? null);
  const mediaTypeHint: MediaType = season && episode ? 'tv' : 'movie';

  return {
    watchUrl: url.toString(),
    tmdbId,
    season,
    episode,
    mediaTypeHint,
  };
}

function sha256Hex(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

function maxnumberToTargetHex(maxnumber: number): string {
  const max256 = (BigInt(1) << BigInt(256)) - BigInt(1);
  return (max256 / BigInt(maxnumber + 1)).toString(16).padStart(64, '0');
}

function solveAltchaPow(challenge: AltchaChallenge): { number: number; tookMs: number } {
  const target = maxnumberToTargetHex(challenge.maxnumber);
  const startedAt = Date.now();
  const maxIterations = Math.min(challenge.maxnumber * 10, 2_000_000);

  for (let n = 0; n <= maxIterations; n += 1) {
    const hash = sha256Hex(`${challenge.algorithm}:${challenge.challenge}:${challenge.salt}:${n}`);
    if (hash <= target) {
      return { number: n, tookMs: Date.now() - startedAt };
    }
  }

  throw new Error('No PoW solution found within iteration limit');
}

async function generateAltchaToken(backendBase: string): Promise<AltchaSolveResult> {
  try {
    const response = await fetch(`${backendBase}/altcha/challenge`, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json,text/plain,*/*',
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Challenge endpoint failed: ${response.status}`,
      };
    }

    const challenge = (await response.json()) as AltchaChallenge;
    if (!challenge || !challenge.challenge || !challenge.salt || !challenge.signature) {
      return {
        ok: false,
        error: 'Invalid challenge payload',
      };
    }

    const solved = solveAltchaPow(challenge);
    const tokenPayload = {
      algorithm: challenge.algorithm,
      challenge: challenge.challenge,
      maxnumber: challenge.maxnumber,
      number: solved.number,
      salt: challenge.salt,
      signature: challenge.signature,
      took: solved.tookMs,
    };

    return {
      ok: true,
      token: Buffer.from(JSON.stringify(tokenPayload)).toString('base64'),
      tookMs: solved.tookMs,
      foundNumber: solved.number,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to generate altcha token',
    };
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];

  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(concurrency, items.length));

  const runners = Array.from({ length: workerCount }, async () => {
    while (true) {
      const currentIndex = nextIndex;
      nextIndex += 1;

      if (currentIndex >= items.length) {
        return;
      }

      results[currentIndex] = await worker(items[currentIndex], currentIndex);
    }
  });

  await Promise.all(runners);
  return results;
}

async function fetchText(url: string, accept = '*/*'): Promise<FetchTextResult> {
  let lastError: string | undefined;

  for (let attempt = 0; attempt <= FETCH_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: accept,
        },
        cache: 'no-store',
        redirect: 'follow',
        signal: controller.signal,
      });

      const body = await response.text();
      const shouldRetryHttp = (response.status === 429 || response.status >= 500) && attempt < FETCH_RETRIES;
      if (shouldRetryHttp) {
        await wait(200 * (attempt + 1));
        continue;
      }

      return {
        ok: response.ok,
        status: response.status,
        body,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < FETCH_RETRIES) {
        await wait(200 * (attempt + 1));
        continue;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    ok: false,
    status: 0,
    body: '',
    error: lastError || 'fetch failed',
  };
}

function extractAppEntryUrl(html: string, pageUrl: string): string | null {
  const match = html.match(/(?:import\(\s*["']|src=["']|href=["'])([^"']*_app\/immutable\/entry\/app\.[^"']+\.js)/i);
  if (!match?.[1]) return null;

  const raw = match[1].trim();
  const page = new URL(pageUrl);

  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }

  if (raw.startsWith('../') || raw.startsWith('./') || raw.startsWith('/')) {
    return new URL(raw, pageUrl).toString();
  }

  if (raw.startsWith('_app/')) {
    return new URL(`/${raw}`, page.origin).toString();
  }

  return new URL(raw, pageUrl).toString();
}

function extractChunkPaths(appBundle: string): string[] {
  const found = appBundle.match(/\.\.\/chunks\/[A-Za-z0-9_-]+\.js/g) ?? [];
  const unique = new Set<string>();

  for (const item of found) {
    unique.add(item.replace('../', '/_app/immutable/'));
  }

  return Array.from(unique);
}

function discoverBackendBase(chunkText: string): string | null {
  if (!chunkText.includes('SERVERS:"/servers"')) {
    return null;
  }

  const match = chunkText.match(/https?:\/\/[^"']+/);
  return match ? match[0] : null;
}

async function discoverXprimeBackend(watchUrl: string): Promise<{
  backendBase: string;
  appEntryUrl: string | null;
  analyzedChunk: string | null;
}> {
  const page = await fetchText(watchUrl, 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8');
  if (!page.ok) {
    return {
      backendBase: FALLBACK_BACKEND_BASE,
      appEntryUrl: null,
      analyzedChunk: null,
    };
  }

  const appEntryUrl = extractAppEntryUrl(page.body, watchUrl);
  if (!appEntryUrl) {
    return {
      backendBase: FALLBACK_BACKEND_BASE,
      appEntryUrl: null,
      analyzedChunk: null,
    };
  }

  const appEntry = await fetchText(appEntryUrl);
  if (!appEntry.ok || !appEntry.body) {
    return {
      backendBase: FALLBACK_BACKEND_BASE,
      appEntryUrl,
      analyzedChunk: null,
    };
  }

  const chunkPaths = extractChunkPaths(appEntry.body).slice(0, 30);
  const origin = new URL(watchUrl).origin;

  for (const chunkPath of chunkPaths) {
    const chunkUrl = new URL(chunkPath, origin).toString();
    const chunk = await fetchText(chunkUrl);
    if (!chunk.ok || !chunk.body) {
      continue;
    }

    const backend = discoverBackendBase(chunk.body);
    if (backend) {
      return {
        backendBase: backend,
        appEntryUrl,
        analyzedChunk: chunkUrl,
      };
    }
  }

  return {
    backendBase: FALLBACK_BACKEND_BASE,
    appEntryUrl,
    analyzedChunk: null,
  };
}

async function fetchTmdbDetails(tmdbId: number, mediaTypeHint: MediaType): Promise<TmdbDetails | null> {
  if (!DEFAULT_TMDB_API_KEY) {
    return null;
  }

  const tryTypes: MediaType[] = mediaTypeHint === 'tv' ? ['tv', 'movie'] : ['movie', 'tv'];

  for (const mediaType of tryTypes) {
    const url = `${TMDB_BASE_URL}/${mediaType}/${tmdbId}?api_key=${DEFAULT_TMDB_API_KEY}&append_to_response=external_ids`;
    const response = await fetchText(url, 'application/json,text/plain,*/*');

    if (!response.ok) continue;

    let data: {
      title?: string;
      name?: string;
      release_date?: string;
      first_air_date?: string;
      external_ids?: { imdb_id?: string };
    };

    try {
      data = JSON.parse(response.body) as {
        title?: string;
        name?: string;
        release_date?: string;
        first_air_date?: string;
        external_ids?: { imdb_id?: string };
      };
    } catch {
      continue;
    }

    const title = (data.title || data.name || '').trim();
    if (!title) continue;

    const date = data.release_date || data.first_air_date;
    const year = date ? Number(date.slice(0, 4)) : undefined;

    return {
      mediaType,
      id: tmdbId,
      title,
      year: Number.isFinite(year) ? year : undefined,
      imdbId: data.external_ids?.imdb_id,
    };
  }

  return null;
}

async function fetchServerList(backendBase: string): Promise<ServerRow[]> {
  const result = await fetchText(`${backendBase}/servers`, 'application/json,text/plain,*/*');
  if (!result.ok) return [];

  try {
    const parsed = JSON.parse(result.body) as { servers?: ServerRow[] };
    return Array.isArray(parsed.servers) ? parsed.servers : [];
  } catch {
    return [];
  }
}

function maybeJsonParse(input: string): unknown | null {
  try {
    return JSON.parse(input);
  } catch {
    return null;
  }
}

function decodeMaybeBase64(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length % 4 !== 0) return null;
  if (!/^[A-Za-z0-9+/=]+$/.test(trimmed)) return null;

  try {
    return Buffer.from(trimmed, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

async function getStreamHelperModule(): Promise<StreamHelperModule | null> {
  if (!streamHelperPromise) {
    streamHelperPromise = (async () => {
      const helperScript = await fetchText(STREAM_HELPER_JS_URL, 'text/javascript,application/javascript,*/*');
      if (!helperScript.ok || !helperScript.body) {
        return null;
      }

      try {
        const patchedScript = helperScript.body.replace('../assets/streamhelper_bg.B6MCtTbq.wasm', STREAM_HELPER_WASM_URL);
        const moduleUrl = `data:text/javascript;base64,${Buffer.from(patchedScript, 'utf8').toString('base64')}`;
        const streamHelper = (await import(/* webpackIgnore: true */ moduleUrl)) as StreamHelperModule;

        if (typeof streamHelper._ === 'function') {
          await streamHelper._();
        }
        if (typeof streamHelper.k === 'function') {
          streamHelper.k();
        }

        if (typeof streamHelper.f !== 'function') {
          return null;
        }

        return streamHelper;
      } catch {
        return null;
      }
    })();
  }

  return streamHelperPromise;
}

async function decodeWithStreamHelper(rawText: string): Promise<string | null> {
  const helper = await getStreamHelperModule();
  if (!helper) return null;

  try {
    const decoded = helper.f(rawText);
    if (!decoded || typeof decoded !== 'string') return null;
    return decoded;
  } catch {
    return null;
  }
}

function inferLanguageFromServerFlag(value?: string): string | undefined {
  if (!value) return undefined;

  const raw = value.trim();
  if (!raw) return undefined;

  const directLanguage = raw.toLowerCase();
  for (const language of [
    'english',
    'hindi',
    'german',
    'italian',
    'spanish',
    'french',
    'portuguese',
    'russian',
    'japanese',
    'korean',
    'chinese',
    'arabic',
    'turkish',
  ]) {
    if (directLanguage.includes(language)) {
      return language[0].toUpperCase() + language.slice(1);
    }
  }

  let countryCode: string | undefined;
  const flagApiMatch = raw.match(/flagsapi\.com\/([a-z]{2})\//i);
  if (flagApiMatch) {
    countryCode = flagApiMatch[1].toUpperCase();
  } else if (/^[A-Za-z]{2}$/.test(raw)) {
    countryCode = raw.toUpperCase();
  }

  if (!countryCode) return undefined;
  return FLAG_CODE_TO_LANGUAGE[countryCode];
}

function normalizeSubServerName(value: string | undefined, fallback: string): string {
  const raw = (value || '').trim();
  if (!raw) return fallback;

  if (/^[A-Z0-9]{2,6}$/.test(raw)) {
    return raw;
  }

  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toStringRecord(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;

  const out: Record<string, string> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (typeof nested === 'string' && nested.trim()) {
      out[key] = nested;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

async function parseServerPayload(rawText: string): Promise<unknown> {
  const direct = maybeJsonParse(rawText);
  if (direct !== null) return direct;

  const unescaped = rawText.replace(/\\\//g, '/');
  const unescapedParsed = maybeJsonParse(unescaped);
  if (unescapedParsed !== null) return unescapedParsed;

  const decoded = decodeMaybeBase64(rawText);
  if (decoded) {
    const decodedParsed = maybeJsonParse(decoded);
    if (decodedParsed !== null) return decodedParsed;
  }

  const helperDecoded = await decodeWithStreamHelper(rawText);
  if (helperDecoded) {
    const helperParsed = maybeJsonParse(helperDecoded);
    if (helperParsed !== null) return helperParsed;

    const helperUnescaped = helperDecoded.replace(/\\\//g, '/');
    const helperUnescapedParsed = maybeJsonParse(helperUnescaped);
    if (helperUnescapedParsed !== null) return helperUnescapedParsed;
  }

  return { raw: rawText };
}

function isLikelyStreamUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;

  const lower = url.toLowerCase();
  if (/\.(vtt|srt|ass|ssa|sub)(\?|$)/i.test(lower)) return false;
  if (/\.(jpg|jpeg|png|gif|webp|svg|css|js|woff2?|ttf|ico)(\?|$)/i.test(lower)) return false;

  return true;
}

function normalizeStreamUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const hasProxyPayload = parsed.searchParams.has('v');
    if (hasProxyPayload) {
      const forced = new URL(FORCED_PROXY_BASE);
      const rewritten = new URL(forced.toString());

      // Force the request to our proxy endpoint path; keep the original payload/query.
      rewritten.pathname = forced.pathname || '/';
      rewritten.search = parsed.search;

      return rewritten.toString();
    }
    return url;
  } catch {
    return url;
  }
}

function shouldSkipContext(path: string[]): boolean {
  return path.some((segment) => {
    const lower = segment.toLowerCase();
    return SUBTITLE_CONTEXT_KEYS.some((key) => lower.includes(key));
  });
}

function contextToSubServer(path: string[], fallback: string): string {
  for (let i = path.length - 1; i >= 0; i -= 1) {
    const segment = path[i].trim();
    if (!segment) continue;
    if (/^\d+$/.test(segment)) continue;
    if (GENERIC_CONTEXT_KEYS.has(segment.toLowerCase())) continue;

    return normalizeSubServerName(segment, fallback);
  }

  return fallback;
}

function pushCandidate(
  out: ProbeStreamCandidate[],
  seen: Set<string>,
  url: string,
  subServer: string,
  qualityHint?: string,
  typeHint?: string,
  headers?: Record<string, string>
) {
  const normalizedUrl = normalizeStreamUrl(url);
  if (!isLikelyStreamUrl(normalizedUrl)) return;
  if (seen.has(normalizedUrl)) return;

  seen.add(normalizedUrl);
  out.push({
    url: normalizedUrl,
    subServer: normalizeSubServerName(subServer, 'Source'),
    qualityHint,
    typeHint,
    headers,
  });
}

function extractStreamCandidates(parsed: unknown, fallbackSubServer: string): ProbeStreamCandidate[] {
  const out: ProbeStreamCandidate[] = [];
  const seen = new Set<string>();

  const visit = (value: unknown, label: string, path: string[]) => {
    if (!value || shouldSkipContext(path)) return;

    if (typeof value === 'string') {
      pushCandidate(out, seen, value, label);
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, label, [...path, String(index)]));
      return;
    }

    if (typeof value !== 'object') {
      return;
    }

    const obj = value as Record<string, unknown>;
    const itemName =
      (typeof obj.subServer === 'string' && obj.subServer) ||
      (typeof obj.server === 'string' && obj.server) ||
      (typeof obj.name === 'string' && obj.name) ||
      (typeof obj.label === 'string' && obj.label) ||
      label;

    if (typeof obj.url === 'string') {
      const qualityHint =
        typeof obj.quality === 'string'
          ? obj.quality
          : typeof obj.label === 'string'
            ? obj.label
            : undefined;

      pushCandidate(
        out,
        seen,
        obj.url,
        itemName,
        qualityHint,
        typeof obj.type === 'string' ? obj.type : undefined,
        toStringRecord(obj.headers)
      );
    }

    const groupedKeys = ['streams', 'sources', 'qualities', 'links'];
    for (const key of groupedKeys) {
      const block = obj[key];
      if (!block) continue;

      if (Array.isArray(block)) {
        block.forEach((item, index) => {
          let nextLabel = `${label} ${index + 1}`;
          if (item && typeof item === 'object') {
            const row = item as Record<string, unknown>;
            if (typeof row.name === 'string' && row.name.trim()) {
              nextLabel = row.name;
            } else if (typeof row.label === 'string' && row.label.trim()) {
              nextLabel = row.label;
            }
          }

          visit(item, normalizeSubServerName(nextLabel, label), [...path, key, String(index)]);
        });
      } else if (typeof block === 'object') {
        for (const [nestedKey, nestedValue] of Object.entries(block as Record<string, unknown>)) {
          let nestedLabel = nestedKey;
          if (nestedValue && typeof nestedValue === 'object') {
            const row = nestedValue as Record<string, unknown>;
            if (typeof row.name === 'string' && row.name.trim()) {
              nestedLabel = row.name;
            } else if (typeof row.label === 'string' && row.label.trim()) {
              nestedLabel = row.label;
            }
          }

          visit(nestedValue, normalizeSubServerName(nestedLabel, label), [...path, key, nestedKey]);
        }
      }
    }

    // Fallback path walk for uncommon payload layouts.
    for (const [key, nested] of Object.entries(obj)) {
      if (groupedKeys.includes(key)) continue;
      if (SUBTITLE_CONTEXT_KEYS.some((token) => key.toLowerCase().includes(token))) continue;
      if (key === 'url') continue;

      visit(nested, contextToSubServer([...path, key], label), [...path, key]);
    }
  };

  visit(parsed, fallbackSubServer, [fallbackSubServer]);
  return out;
}

function getPayloadError(parsed: unknown): string | undefined {
  if (!parsed || typeof parsed !== 'object') return undefined;
  const obj = parsed as Record<string, unknown>;

  const error =
    (typeof obj.error === 'string' && obj.error) ||
    (typeof obj.message === 'string' && obj.message) ||
    (typeof obj.status === 'string' && obj.status === 'error' ? 'status:error' : undefined);

  return error || undefined;
}

function buildServerRequestUrl(
  backendBase: string,
  serverName: string,
  tmdb: TmdbDetails,
  watch: WatchInfo,
  token: string | null
): string {
  const params = new URLSearchParams();

  if (tmdb.title) params.set('name', tmdb.title);
  if (tmdb.year) params.set('year', String(tmdb.year));
  params.set('id', String(watch.tmdbId));
  if (tmdb.imdbId) params.set('imdb', tmdb.imdbId);
  if (watch.season) params.set('season', String(watch.season));
  if (watch.episode) params.set('episode', String(watch.episode));
  if (token) params.set('altcha', token);

  return `${backendBase}/${serverName}?${params.toString()}`;
}

function looksLikeVerificationBlock(status: number, rawText: string, parsed: unknown): boolean {
  if (status === 403) return true;

  const blob = [rawText, JSON.stringify(parsed)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return blob.includes('verification token') || blob.includes('turnstile');
}

async function probeServer(
  backendBase: string,
  serverName: string,
  tmdb: TmdbDetails,
  watch: WatchInfo,
  token: string | null,
  serverLanguageHint?: string
): Promise<ServerProbeResult> {
  const requestUrl = buildServerRequestUrl(backendBase, serverName, tmdb, watch, token);
  const response = await fetchText(requestUrl, 'application/json,text/plain,*/*');
  const parsed = await parseServerPayload(response.body);
  const streamCandidates = extractStreamCandidates(parsed, serverName);

  const payloadError = getPayloadError(parsed);
  const requiresVerification = looksLikeVerificationBlock(response.status, response.body, parsed);

  return {
    name: serverName,
    status: response.status,
    ok: response.ok && streamCandidates.length > 0,
    requestUrl,
    requiresVerification,
    error: payloadError || response.error,
    language: inferLanguageFromServerFlag(serverLanguageHint),
    streams: streamCandidates,
  };
}

function buildEmbedListUrl(backendBase: string, serverName: string, watch: WatchInfo): string {
  const params = new URLSearchParams({ id: String(watch.tmdbId) });
  if (watch.season) params.set('season', String(watch.season));
  if (watch.episode) params.set('episode', String(watch.episode));
  return `${backendBase}/embed/${encodeURIComponent(serverName)}?${params.toString()}`;
}

function buildEmbedResolveUrl(
  backendBase: string,
  serverName: string,
  sourceName: string,
  tmdb: TmdbDetails,
  watch: WatchInfo,
  token: string | null
): string {
  const params = new URLSearchParams({
    id: String(watch.tmdbId),
    media_type: tmdb.mediaType,
    name: tmdb.title,
  });

  if (tmdb.year) params.set('year', String(tmdb.year));
  if (tmdb.imdbId) params.set('imdb', tmdb.imdbId);
  if (watch.season) params.set('season', String(watch.season));
  if (watch.episode) params.set('episode', String(watch.episode));
  if (token) params.set('altcha', token);

  return `${backendBase}/embed/${encodeURIComponent(serverName)}/${encodeURIComponent(sourceName)}?${params.toString()}`;
}

async function fetchEmbedSources(backendBase: string, serverName: string, watch: WatchInfo): Promise<EmbedSourceRow[]> {
  const listUrl = buildEmbedListUrl(backendBase, serverName, watch);
  const listResponse = await fetchText(listUrl, 'application/json,text/plain,*/*');
  if (!listResponse.ok || !listResponse.body) return [];

  const parsed = maybeJsonParse(listResponse.body);
  if (!Array.isArray(parsed)) return [];

  const out: EmbedSourceRow[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (typeof row.name !== 'string' || !row.name.trim()) continue;
    out.push({
      name: row.name,
      language: typeof row.language === 'string' ? row.language : undefined,
      dl: Boolean(row.dl),
    });
  }

  return out;
}

async function probeEmbedServer(
  backendBase: string,
  serverName: string,
  tmdb: TmdbDetails,
  watch: WatchInfo,
  token: string | null,
  serverLanguageHint?: string
): Promise<ServerProbeResult> {
  const listUrl = buildEmbedListUrl(backendBase, serverName, watch);
  const sources = (await fetchEmbedSources(backendBase, serverName, watch)).slice(0, MAX_EMBED_SOURCES_PER_SERVER);

  const streamCandidates: ProbeStreamCandidate[] = [];
  let requiresVerification = false;
  let lastError: string | undefined;

  const resolved = await runWithConcurrency(sources, EMBED_SOURCE_PROBE_CONCURRENCY, async (source) => {
    const resolveUrl = buildEmbedResolveUrl(backendBase, serverName, source.name, tmdb, watch, token);
    const resolveResponse = await fetchText(resolveUrl, 'application/json,text/plain,*/*');
    const parsed = await parseServerPayload(resolveResponse.body);
    const needsVerification = looksLikeVerificationBlock(resolveResponse.status, resolveResponse.body, parsed);

    if (!resolveResponse.ok) {
      return {
        source,
        candidates: [] as ProbeStreamCandidate[],
        requiresVerification: needsVerification,
        error: `resolve:${resolveResponse.status}`,
      };
    }

    return {
      source,
      candidates: extractStreamCandidates(parsed, source.name),
      requiresVerification: needsVerification,
      error: undefined as string | undefined,
    };
  });

  for (const item of resolved) {
    requiresVerification ||= item.requiresVerification;
    if (item.error) {
      lastError = item.error;
    }

    const sourceLanguage =
      inferLanguageFromServerFlag(item.source.language) || inferLanguageFromServerFlag(serverLanguageHint);

    for (const candidate of item.candidates) {
      streamCandidates.push({
        ...candidate,
        subServer: item.source.name,
        languageHint: sourceLanguage,
      });
    }
  }

  return {
    name: serverName,
    status: streamCandidates.length > 0 ? 200 : 404,
    ok: streamCandidates.length > 0,
    requestUrl: listUrl,
    requiresVerification,
    error: streamCandidates.length > 0 ? undefined : lastError,
    language: inferLanguageFromServerFlag(serverLanguageHint),
    streams: streamCandidates,
  };
}

function qualityFromHint(value?: string): string | null {
  if (!value) return null;

  const raw = value.trim();
  if (!raw) return null;

  const normalized = raw.toUpperCase();
  if (normalized === 'AUTO') return 'Adaptive';
  if (normalized === 'ORG' || normalized === 'SOURCE') return 'Source';
  if (normalized === 'FHD') return '1080p';
  if (normalized === 'HD') return '720p';

  const match = normalized.match(/(2160|1440|1080|720|480|360|240)/);
  if (match) {
    return `${match[1]}p`;
  }

  return null;
}

function inferQualityFromUrl(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('2160') || lower.includes('4k')) return '2160p';
  if (lower.includes('1440')) return '1440p';
  if (lower.includes('1080')) return '1080p';
  if (lower.includes('720')) return '720p';
  if (lower.includes('480')) return '480p';
  if (lower.includes('360')) return '360p';
  if (lower.includes('.m3u8')) return 'Adaptive';
  return 'Unknown';
}

function buildStreamTitle(tmdb: TmdbDetails, watch: WatchInfo): string {
  if (watch.season && watch.episode) {
    return `${tmdb.title} S${String(watch.season).padStart(2, '0')}E${String(watch.episode).padStart(2, '0')}`;
  }

  if (tmdb.year) {
    return `${tmdb.title} (${tmdb.year})`;
  }

  return tmdb.title;
}

function mapProbeResultsToStreams(results: ServerProbeResult[], tmdb: TmdbDetails, watch: WatchInfo): Stream[] {
  const out: Stream[] = [];
  const seen = new Set<string>();
  const title = buildStreamTitle(tmdb, watch);

  for (const row of results) {
    for (const candidate of row.streams) {
      const subServer = normalizeSubServerName(candidate.subServer, row.name);
      const dedupeKey = `${row.name}|${subServer}|${candidate.url}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const quality = qualityFromHint(candidate.qualityHint) || inferQualityFromUrl(candidate.url);

      out.push({
        name: `XPrime ${row.name} • ${subServer} - ${quality}`,
        title,
        url: candidate.url,
        quality,
        size: 'Unknown',
        headers: candidate.headers,
        subServer: `${row.name} • ${subServer}`,
        language: candidate.languageHint || row.language,
        provider: 'xprime',
      });
    }
  }

  return out;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  const tmdbParam = searchParams.get('tmdb') || searchParams.get('tmdbId');
  const tmdbId = toPositiveInt(tmdbParam);

  const seasonParam = searchParams.get('s') || searchParams.get('season');
  const episodeParam = searchParams.get('e') || searchParams.get('episode');

  const season = toPositiveInt(seasonParam);
  const episode = toPositiveInt(episodeParam);
  const inputToken = searchParams.get('token') || searchParams.get('altcha');

  if (!tmdbId) {
    return NextResponse.json({ success: false, error: 'Invalid or missing tmdb parameter' }, { status: 400 });
  }

  if ((season && !episode) || (!season && episode)) {
    return NextResponse.json(
      { success: false, error: 'Both season and episode are required for series requests' },
      { status: 400 }
    );
  }

  const watchUrl =
    season && episode
      ? `https://xprime.su/watch/${tmdbId}/${season}/${episode}`
      : `https://xprime.su/watch/${tmdbId}`;

  const watchInfo = parseWatchUrl(watchUrl);

  try {
    const backendDiscovery = ENABLE_BACKEND_DISCOVERY
      ? await discoverXprimeBackend(watchInfo.watchUrl)
      : {
          backendBase: FALLBACK_BACKEND_BASE,
          appEntryUrl: null,
          analyzedChunk: null,
        };
    const tmdb = await fetchTmdbDetails(watchInfo.tmdbId, watchInfo.mediaTypeHint);

    if (!tmdb) {
      return NextResponse.json(
        {
          success: false,
          error: 'Could not resolve TMDB metadata for this watch id',
          watch: watchInfo,
          backend: backendDiscovery,
          streams: [],
        },
        { status: 422 }
      );
    }

    const servers = await fetchServerList(backendDiscovery.backendBase);
    const activeServers = servers.filter((s) => (s.status || 'ok').toLowerCase() === 'ok');
    const activeServerMap = new Map(activeServers.map((server) => [server.name, server]));
    const probeTargetsRaw = activeServers.length ? activeServers : [{ name: 'primenet' } as ServerRow];
    // Fetch from all available servers, prioritizing non-embed servers first
    const probeTargets = [...probeTargetsRaw]
      .sort((a, b) => Number(Boolean(a.embed)) - Number(Boolean(b.embed)))
      .slice(0, Math.min(MAX_SERVERS_TO_PROBE, probeTargetsRaw.length));

    // Generate altcha token BEFORE probing servers (most servers require it)
    let autoTokenResult: AltchaSolveResult | null = null;
    let tokenToUse = inputToken;
    
    if (!inputToken) {
      autoTokenResult = await generateAltchaToken(backendDiscovery.backendBase);
      if (autoTokenResult.ok && autoTokenResult.token) {
        tokenToUse = autoTokenResult.token;
      }
    }

    const probeResults = await runWithConcurrency(
      probeTargets,
      SERVER_PROBE_CONCURRENCY,
      async (serverTarget): Promise<ServerProbeResult> => {
        const serverName = serverTarget.name;
        const serverMeta = activeServerMap.get(serverName) || serverTarget;

        try {
          return serverMeta.embed
            ? await probeEmbedServer(
                backendDiscovery.backendBase,
                serverName,
                tmdb,
                watchInfo,
                tokenToUse,
                serverMeta?.language
              )
            : await probeServer(
                backendDiscovery.backendBase,
                serverName,
                tmdb,
                watchInfo,
                tokenToUse,
                serverMeta?.language
              );
        } catch (error) {
          const requestUrl = serverMeta.embed
            ? buildEmbedListUrl(backendDiscovery.backendBase, serverName, watchInfo)
            : buildServerRequestUrl(backendDiscovery.backendBase, serverName, tmdb, watchInfo, tokenToUse);

          return {
            name: serverName,
            status: 0,
            ok: false,
            requestUrl,
            requiresVerification: false,
            error: error instanceof Error ? error.message : 'Probe failed',
            language: inferLanguageFromServerFlag(serverMeta?.language),
            streams: [],
          };
        }
      }
    );

    // Remove the old retry logic since we now use token from the start
    const streams = mapProbeResultsToStreams(probeResults, tmdb, watchInfo);
    const serversWithStreams = probeResults.filter((p) => p.streams.length > 0);

    return NextResponse.json({
      success: streams.length > 0,
      tmdbId: String(watchInfo.tmdbId),
      type: tmdb.mediaType,
      ...(watchInfo.season && watchInfo.episode
        ? { season: watchInfo.season, episode: watchInfo.episode }
        : {}),
      streams,
      serversTried: probeResults.length,
      streamsFound: streams.length,
      backend: backendDiscovery,
      serverResults: serversWithStreams,
      autoToken: autoTokenResult
        ? {
            ok: autoTokenResult.ok,
            tookMs: autoTokenResult.tookMs,
            foundNumber: autoTokenResult.foundNumber,
            error: autoTokenResult.error,
          }
        : null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to extract XPrime streams',
        message: error instanceof Error ? error.message : String(error),
        streams: [],
      },
      { status: 500 }
    );
  }
}
