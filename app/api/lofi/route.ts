import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const TMDB_BASE = "https://api.themoviedb.org";
export const API_KEY = "439c478a771f35c05022f9feabcca01c";

const RIVESTREAM_API_BASE = 'https://rivestream.org/api/backendfetch';
const REFERER = 'https://rivestream.org/';
const ORIGIN = 'https://rivestream.org';

const SECRET_TOKENS = [
  '4Z7lUo', 'gwIVSMD', 'PLmz2elE2v', 'Z4OFV0', 'SZ6RZq6Zc', 'zhJEFYxrz8', 'FOm7b0', 'axHS3q4KDq',
  'o9zuXQ', '4Aebt', 'wgjjWwKKx', 'rY4VIxqSN', 'kfjbnSo', '2DyrFA1M', 'YUixDM9B', 'JQvgEj0',
  'mcuFx6JIek', 'eoTKe26gL', 'qaI9EVO1rB', '0xl33btZL', '1fszuAU', 'a7jnHzst6P', 'wQuJkX',
  'cBNhTJlEOf', 'KNcFWhDvgT', 'XipDGjST', 'PCZJlbHoyt', '2AYnMZkqd', 'HIpJh', 'KH0C3iztrG',
  'W81hjts92', 'rJhAT', 'NON7LKoMQ', 'NMdY3nsKzI', 't4En5v', 'Qq5cOQ9H', 'Y9nwrp', 'VX5FYVfsf',
  'cE5SJG', 'x1vj1', 'HegbLe', 'zJ3nmt4OA', 'gt7rxW57dq', 'clIE9b', 'jyJ9g', 'B5jXjMCSx',
  'cOzZBZTV', 'FTXGy', 'Dfh1q1', 'ny9jqZ2POI', 'X2NnMn', 'MBtoyD', 'qz4Ilys7wB', '68lbOMye',
  '3YUJnmxp', '1fv5Imona', 'PlfvvXD7mA', 'ZarKfHCaPR', 'owORnX', 'dQP1YU', 'dVdkx', 'qgiK0E',
  'cx9wQ', '5F9bGa', '7UjkKrp', 'Yvhrj', 'wYXez5Dg3', 'pG4GMU', 'MwMAu', 'rFRD5wlM',
] as const;

const TV_SERVICES = ['flowcast', 'hindicast', 'guru', 'asiacloud', 'primevids'] as const;
const MOVIE_SERVICES = ['flowcast', 'hindicast', 'guru', 'asiacloud', 'primevids'] as const;

function hashStageOne(value: string): string {
  const input = String(value);
  let hash = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    const seeded = (ch + (hash << 6) + (hash << 16) - hash) >>> 0;
    const rotate = i % 5;
    const rotated = ((seeded << rotate) | (seeded >>> (32 - rotate))) >>> 0;
    hash = seeded;
    hash ^= (rotated ^ ((ch << (i % 7)) | (ch >>> (8 - (i % 7))))) >>> 0;
    hash = (hash + ((hash >>> 11) ^ (hash << 3))) >>> 0;
  }

  hash ^= hash >>> 15;
  hash = (((65535 & hash) * 49842) + ((((hash >>> 16) * 49842) & 65535) << 16)) >>> 0;
  hash ^= hash >>> 13;
  hash = (((65535 & hash) * 40503) + ((((hash >>> 16) * 40503) & 65535) << 16)) >>> 0;
  hash ^= hash >>> 16;

  return hash.toString(16).padStart(8, '0');
}

function hashStageTwo(value: string): string {
  const input = String(value);
  let hash = 3735928559 ^ input.length;

  for (let i = 0; i < input.length; i++) {
    let ch = input.charCodeAt(i);
    ch ^= (131 * i + 89 ^ (ch << (i % 5))) & 255;
    hash = (((hash << 7) | (hash >>> 25)) >>> 0) ^ ch;

    const lo = (65535 & hash) * 60205;
    const hi = (hash >>> 16) * 60205 << 16;
    hash = (lo + hi) >>> 0;
    hash ^= hash >>> 11;
  }

  hash ^= hash >>> 15;
  hash = (((65535 & hash) * 49842) + ((hash >>> 16) * 49842 << 16)) >>> 0;
  hash ^= hash >>> 13;
  hash = (((65535 & hash) * 40503) + ((hash >>> 16) * 40503 << 16)) >>> 0;
  hash ^= hash >>> 16;
  hash = (((65535 & hash) * 10196) + ((hash >>> 16) * 10196 << 16)) >>> 0;
  hash ^= hash >>> 15;

  return hash.toString(16).padStart(8, '0');
}

function generateSecretKey(id: string): string {
  try {
    const raw = String(id);
    if (!raw) return 'rive';

    let token: string;
    let insertIdx: number;

    if (Number.isNaN(Number(raw))) {
      const sum = raw.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      token = SECRET_TOKENS[sum % SECRET_TOKENS.length] ?? Buffer.from(raw).toString('base64');
      insertIdx = Math.floor((sum % raw.length) / 2);
    } else {
      const numeric = Number(raw);
      token = SECRET_TOKENS[numeric % SECRET_TOKENS.length] ?? Buffer.from(raw).toString('base64');
      insertIdx = Math.floor((numeric % raw.length) / 2);
    }

    const mixed = raw.slice(0, insertIdx) + token + raw.slice(insertIdx);
    const stage1 = hashStageOne(mixed);
    const stage2 = hashStageTwo(stage1);
    return Buffer.from(stage2).toString('base64');
  } catch {
    return 'topSecret';
  }
}

interface RiverStreamSource {
  quality?: string | number;
  url?: string;
  source?: string;
  format?: string;
}

interface RiverStreamPayload {
  data?: {
    sources?: RiverStreamSource[];
  };
}

interface Stream {
  name: string;
  title: string;
  url: string;
  quality: string;
  size: string;
  type?: string;
  headers: Record<string, string>;
  provider: string;
  subServer?: string;
}

function getRandomizedProxyWorkers() {
  return ['https://themovie.yashthe52.workers.dev/'];
}

function rewriteLegacyProxyToWorker(proxyBaseUrl: string, rawUrl: string): string | null {
  try {
    const legacy = new URL(rawUrl);
    const isLegacyProxy = legacy.hostname === 'proxy.valhallastream.dpdns.org';
    const targetUrl = legacy.searchParams.get('url')?.trim();
    if (!isLegacyProxy || !targetUrl) {
      return null;
    }

    const rewritten = new URL(proxyBaseUrl);
    rewritten.search = legacy.searchParams.toString();
    return rewritten.toString();
  } catch {
    return null;
  }
}

function buildStreamUrlCandidates(rawUrl: string) {
  try {
    const parsed = new URL(rawUrl);
    const isLegacyProxy = parsed.hostname === 'proxy.valhallastream.dpdns.org';
    if (!isLegacyProxy || !parsed.searchParams.get('url')) {
      return [rawUrl];
    }
  } catch {
    return [rawUrl];
  }

  const workers = getRandomizedProxyWorkers();
  const rewritten = workers
    .map((worker) => rewriteLegacyProxyToWorker(worker, rawUrl))
    .filter((value): value is string => Boolean(value));

  return rewritten.length > 0 ? rewritten : [rawUrl];
}

function inferType(url: string, format?: string): string {
  if (format === 'hls' || /\.m3u8(\?|$)/i.test(url)) return 'hls';
  if (/\.(mp4|mkv|webm)(\?|$)/i.test(url)) return 'mp4';
  return 'auto';
}

function normalizeQuality(value?: string | number): string {
  if (value === undefined || value === null) return 'Unknown';
  const quality = String(value).trim();
  if (!quality) return 'Unknown';
  return quality;
}

function buildTitle(
  tmdbId: string,
  mediaType: 'movie' | 'tv',
  seasonNum?: number,
  episodeNum?: number
): string {
  if (mediaType === 'tv') {
    return `TMDB ${tmdbId} S${String(seasonNum ?? 1).padStart(2, '0')}E${String(episodeNum ?? 1).padStart(2, '0')}`;
  }
  return `TMDB ${tmdbId}`;
}

function buildRequestUrl(
  tmdbId: string,
  mediaType: 'movie' | 'tv',
  service: string,
  seasonNum?: number,
  episodeNum?: number
): string {
  const secretKey = generateSecretKey(tmdbId);
  const url = new URL(RIVESTREAM_API_BASE);
  url.searchParams.set('requestID', mediaType === 'tv' ? 'tvVideoProvider' : 'movieVideoProvider');
  url.searchParams.set('id', tmdbId);
  url.searchParams.set('service', service);
  url.searchParams.set('secretKey', secretKey);
  url.searchParams.set('proxyMode', 'noProxy');

  if (mediaType === 'tv') {
    url.searchParams.set('season', String(seasonNum ?? 1));
    url.searchParams.set('episode', String(episodeNum ?? 1));
  }

  return url.toString();
}

async function fetchServiceStreams(
  tmdbId: string,
  mediaType: 'movie' | 'tv',
  service: string,
  seasonNum?: number,
  episodeNum?: number
): Promise<Stream[]> {
  const requestUrl = buildRequestUrl(tmdbId, mediaType, service, seasonNum, episodeNum);
  const response = await fetch(requestUrl, {
    method: 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: 'application/json',
      Referer: REFERER,
      Origin: ORIGIN,
      'User-Agent': 'Mozilla/5.0',
    },
  });

  if (!response.ok) {
    throw new Error(`RiveStream upstream failed for ${service}: ${response.status}`);
  }

  const payload = (await response.json()) as RiverStreamPayload;
  const sources = payload.data?.sources ?? [];
  const title = buildTitle(tmdbId, mediaType, seasonNum, episodeNum);

  const streamHeaders: Record<string, string> = {
    Referer: REFERER,
    Origin: ORIGIN,
  };

  const streams: Stream[] = [];
  for (const source of sources) {
    const url = typeof source.url === 'string' ? source.url.trim() : '';
    if (!url) continue;

    const urlCandidates = buildStreamUrlCandidates(url);

    const subServer = typeof source.source === 'string' && source.source.trim()
      ? source.source.trim()
      : service;

    const quality = normalizeQuality(source.quality);

    urlCandidates.forEach((candidateUrl, index) => {
      streams.push({
        name:
          index === 0
            ? `RiveStream ${subServer} ${quality}`
            : `RiveStream ${subServer} ${quality} Fallback ${index}`,
        title,
        url: candidateUrl,
        quality,
        size: 'Unknown',
        type: inferType(candidateUrl, source.format),
        headers: streamHeaders,
        provider: 'rivestream',
        subServer,
      });
    });
  }

  return streams;
}

async function fetchRiverStream(
  tmdbId: string,
  mediaType: 'movie' | 'tv',
  seasonNum?: number,
  episodeNum?: number
): Promise<Stream[]> {
  const services = mediaType === 'tv' ? TV_SERVICES : MOVIE_SERVICES;

  const settled = await Promise.allSettled(
    services.map((service) => fetchServiceStreams(tmdbId, mediaType, service, seasonNum, episodeNum))
  );

  const merged: Stream[] = [];
  const seen = new Set<string>();

  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const stream of result.value) {
      const key = `${stream.url}|${stream.subServer ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(stream);
    }
  }

  merged.sort((a, b) => {
    const aAsia = `${a.subServer ?? ''} ${a.name}`.toLowerCase().includes('asiacloud') ? 0 : 1;
    const bAsia = `${b.subServer ?? ''} ${b.name}`.toLowerCase().includes('asiacloud') ? 0 : 1;
    return aAsia - bAsia;
  });

  return merged;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const tmdbId = searchParams.get('id');
  const season = searchParams.get('s');
  const episode = searchParams.get('e');

  if (!tmdbId) {
    return NextResponse.json({ error: 'Missing id parameter' }, { status: 400 });
  }

  const mediaType: 'movie' | 'tv' = season && episode ? 'tv' : 'movie';
  const seasonNum = season ? Number.parseInt(season, 10) : undefined;
  const episodeNum = episode ? Number.parseInt(episode, 10) : undefined;

  if (
    mediaType === 'tv' &&
    (
      seasonNum === undefined ||
      episodeNum === undefined ||
      Number.isNaN(seasonNum) ||
      Number.isNaN(episodeNum)
    )
  ) {
    return NextResponse.json({ error: 'Invalid season or episode parameters for TV show' }, { status: 400 });
  }

  try {
    const streams = await fetchRiverStream(tmdbId, mediaType, seasonNum, episodeNum);

    return NextResponse.json({
      success: true,
      tmdbId,
      mediaType,
      ...(mediaType === 'tv' ? { season: seasonNum, episode: episodeNum } : {}),
      streams,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[RiveStream API] Error:', errorMessage);
    return NextResponse.json({ success: false, error: errorMessage, streams: [] }, { status: 500 });
  }
}