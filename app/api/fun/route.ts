import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VIDNEST_API_BASE ='https://new.vidnest.fun';
const ENC_DEC_BASE = 'https://enc-dec.app';
const VIDNEST_ALPHABET = 'RB0fpH8ZEyVLkv7c2i6MAJ5u3IKFDxlS1NTsnGaqmXYdUrtzjwObCgQP94hoeW+/=';
const FUN_WORKER_PROXY = 'https://quiet-snow-fdc3.animysticvortex.workers.dev/mp4-proxy';

interface Stream {
	name: string;
	title: string;
	url: string;
	quality: string;
	size: string;
	headers: Record<string, string>;
	provider: string;
	subServer?: string;
	language?: string;
	type?: string;
}

type VidnestPayload = {
	data?: unknown;
	encrypted?: boolean;
	[key: string]: unknown;
};

function toText(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

function maybeJsonParse(input: string): unknown | null {
	if (!input) return null;
	const t = input.trim();
	if (!(t.startsWith('{') || t.startsWith('['))) return null;
	try {
		return JSON.parse(t);
	} catch {
		return null;
	}
}

function safeBase64Decode(input: string): string {
	try {
		return Buffer.from(input, 'base64').toString('utf8');
	} catch {
		return '';
	}
}

function decodeVidnestCipherText(cipherText: string, alphabet: string): string {
	if (!cipherText) return '';

	const map: Record<string, number> = {};
	for (let i = 0; i < alphabet.length; i++) {
		map[alphabet[i]] = i;
	}

	const bytes: number[] = [];
	for (let i = 0; i < cipherText.length; i += 4) {
		let chunk = cipherText.slice(i, i + 4);
		while (chunk.length < 4) chunk += '=';

		const values: number[] = [];
		for (let j = 0; j < 4; j++) {
			const char = chunk[j];
			const value = map[char];
			values.push(value !== undefined ? value : 64);
		}

		bytes.push(((values[0] << 2) | (values[1] >> 4)) & 0xff);
		if (values[2] !== 64) {
			bytes.push((((values[1] & 0x0f) << 4) | (values[2] >> 2)) & 0xff);
		}
		if (values[3] !== 64) {
			bytes.push((((values[2] & 0x03) << 6) | values[3]) & 0xff);
		}
	}

	return new TextDecoder().decode(new Uint8Array(bytes));
}

function buildVidnestUrl(tmdbId: string, mediaType: 'movie' | 'tv', season?: number, episode?: number): string {
	if (mediaType === 'tv') {
		return `${VIDNEST_API_BASE}/moviebox/tv/${tmdbId}/${season ?? 1}/${episode ?? 1}`;
	}
	return `${VIDNEST_API_BASE}/moviebox/movie/${tmdbId}`;
}

function isPlayableMediaUrl(url: string): boolean {
	const lower = url.toLowerCase();

	if (lower.endsWith('.srt') || lower.endsWith('.vtt') || lower.endsWith('.ass') || lower.endsWith('.ssa')) {
		return false;
	}

	if (/\.(m3u8|mp4|mkv|webm)(\?|$)/i.test(url)) return true;
	if (lower.includes('/resource/') || lower.includes('/bt/')) return true;
	if (lower.includes('playlist') || lower.includes('manifest')) return true;

	return false;
}

function extractUrlsFromText(text: string): string[] {
	if (!text) return [];
	const regex = /https?:\/\/[^\s"'<>\\]+/gi;
	const out = new Set<string>();
	let m: RegExpExecArray | null = null;
	while ((m = regex.exec(text)) !== null) {
		const clean = m[0].replace(/[)\],]+$/, '');
		if (isPlayableMediaUrl(clean)) {
			out.add(clean);
		}
	}
	return Array.from(out);
}

function walkForUrls(value: unknown, urls: Set<string>) {
	if (typeof value === 'string') {
		extractUrlsFromText(value).forEach((u) => urls.add(u));
		return;
	}

	if (Array.isArray(value)) {
		for (const item of value) walkForUrls(item, urls);
		return;
	}

	if (!value || typeof value !== 'object') return;

	const record = value as Record<string, unknown>;

	const directCandidates = [record.url, record.file, record.src, record.stream, record.playUrl, record.play_url];
	for (const candidate of directCandidates) {
		const t = toText(candidate);
		if (t && t.startsWith('http') && isPlayableMediaUrl(t)) urls.add(t);
	}

	for (const nested of Object.values(record)) {
		walkForUrls(nested, urls);
	}
}

async function callEncDec(endpoint: string, body: Record<string, unknown>): Promise<unknown | null> {
	try {
		const res = await fetch(`${ENC_DEC_BASE}${endpoint}`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				accept: 'application/json',
			},
			body: JSON.stringify(body),
			cache: 'no-store',
		});

		if (!res.ok) return null;

		const json = (await res.json()) as { result?: unknown };
		if (json.result === undefined || json.result === null) return null;

		if (typeof json.result === 'string') {
			return maybeJsonParse(json.result) ?? json.result;
		}

		return json.result;
	} catch {
		return null;
	}
}

async function decodeVidnestData(encryptedData: string, tmdbId: string): Promise<{ value: unknown | null; method: string }> {
	try {
		const decodedText = decodeVidnestCipherText(encryptedData, VIDNEST_ALPHABET);
		if (decodedText) {
			const parsed = maybeJsonParse(decodedText);
			if (parsed) return { value: parsed, method: 'vidnest:custom-alphabet' };
			return { value: decodedText, method: 'vidnest:custom-alphabet-text' };
		}
	} catch {
		// Continue to fallback decoders.
	}

	const decVideasy = await callEncDec('/api/dec-videasy', { text: encryptedData, id: tmdbId });
	if (decVideasy) return { value: decVideasy, method: 'enc-dec:dec-videasy' };

	const decMoviesFlix = await callEncDec('/api/dec-movies-flix', { text: encryptedData });
	if (decMoviesFlix) return { value: decMoviesFlix, method: 'enc-dec:dec-movies-flix' };

	const candidates: Array<{ method: string; value: unknown | null }> = [];
	const raw = encryptedData;
	const reversed = raw.split('').reverse().join('');

	candidates.push({ method: 'json:raw', value: maybeJsonParse(raw) });
	candidates.push({ method: 'json:reverse', value: maybeJsonParse(reversed) });
	candidates.push({ method: 'b64:raw', value: maybeJsonParse(safeBase64Decode(raw)) });
	candidates.push({ method: 'b64:reverse', value: maybeJsonParse(safeBase64Decode(reversed)) });

	try {
		const uriDecoded = decodeURIComponent(raw);
		candidates.push({ method: 'uri:raw', value: maybeJsonParse(uriDecoded) ?? uriDecoded });
	} catch {
		candidates.push({ method: 'uri:raw', value: null });
	}

	for (const c of candidates) {
		if (c.value) return c;
	}

	return { value: null, method: 'none' };
}

function inferQuality(url: string): string {
	const m = url.match(/(2160|1440|1080|720|480|360)p?/i);
	if (m) return `${m[1]}p`;
	if (url.includes('.m3u8')) return 'Auto';
	return 'Unknown';
}

function inferType(url: string): string {
	if (/\.m3u8(\?|$)/i.test(url)) return 'hls';
	if (/\.(mp4|mkv)(\?|$)/i.test(url)) return 'mp4';
	return 'auto';
}

function extractProxyHeaders(value: unknown): Record<string, string> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
	const record = value as Record<string, unknown>;
	const rawHeaders = record.headers;
	if (!rawHeaders || typeof rawHeaders !== 'object' || Array.isArray(rawHeaders)) return {};

	const headers: Record<string, string> = {};
	for (const [k, v] of Object.entries(rawHeaders as Record<string, unknown>)) {
		if (typeof v !== 'string' || !v.trim()) continue;
		headers[k] = v;
	}

	return headers;
}

function buildWorkerProxyUrl(targetUrl: string, headers: Record<string, string>): string {
	const proxyUrl = new URL(FUN_WORKER_PROXY);
	proxyUrl.searchParams.set('url', targetUrl);
	proxyUrl.searchParams.set('headers', JSON.stringify(headers));
	return proxyUrl.toString();
}

function toStreams(urls: string[], title: string, proxyHeaders: Record<string, string>): Stream[] {
	return urls.map((url, index) => ({
		name: `Fun ${index + 1}`,
		title,
		url: buildWorkerProxyUrl(url, proxyHeaders),
		quality: inferQuality(url),
		size: 'Unknown',
		headers: proxyHeaders,
		provider: 'fun',
		subServer: 'VidNest',
		language: 'Original',
		type: inferType(url),
	}));
}

export async function GET(request: NextRequest) {
	try {
		const searchParams = request.nextUrl.searchParams;
		
		const tmdbId = searchParams.get("tmdb") || searchParams.get("tmdbId") || "";
		if (!tmdbId) {
			return Response.json(
				{ success: false, error: "tmdb parameter is required", streams: [] },
				{ status: 400 }
			);
		}

		const season = searchParams.get("s") || searchParams.get("season");
		const episode = searchParams.get("e") || searchParams.get("episode");
		
		const mediaType: 'movie' | 'tv' = (season && episode) ? 'tv' : 'movie';
		const seasonNum = season ? Number.parseInt(season, 10) : undefined;
		const episodeNum = episode ? Number.parseInt(episode, 10) : undefined;

		if (
			mediaType === 'tv' &&
			(!seasonNum || !episodeNum || Number.isNaN(seasonNum) || Number.isNaN(episodeNum))
		) {
			return Response.json(
				{ success: false, error: 'Invalid season or episode parameters', streams: [] },
				{ status: 400 }
			);
		}

		const upstreamUrl = buildVidnestUrl(tmdbId, mediaType, seasonNum, episodeNum);
		const upstreamRes = await fetch(upstreamUrl, {
			headers: {
				'user-agent':
					'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
				accept: 'application/json, text/plain, */*',
			},
			cache: 'no-store',
		});

		if (!upstreamRes.ok) {
			return Response.json(
				{
					success: false,
					error: `Upstream failed with ${upstreamRes.status}`,
					streams: [],
				},
				{ status: 502 }
			);
		}

		const payload = (await upstreamRes.json()) as VidnestPayload;
		const encrypted = Boolean(payload.encrypted);
		const rawDataText = toText(payload.data);

		let decodedValue: unknown = payload.data;

		if (encrypted && rawDataText) {
			const decoded = await decodeVidnestData(rawDataText, tmdbId);
			decodedValue = decoded.value;
		}

		const urlSet = new Set<string>();
		if (decodedValue) walkForUrls(decodedValue, urlSet);
		if (urlSet.size === 0 && rawDataText) {
			for (const candidate of extractUrlsFromText(rawDataText)) urlSet.add(candidate);
		}

		const proxyHeaders = extractProxyHeaders(decodedValue);
		const playableUrls = Array.from(urlSet).filter((url) => isPlayableMediaUrl(url));
		const streams = toStreams(playableUrls, tmdbId, proxyHeaders);

		return Response.json({
			success: true,
			tmdbId,
			type: mediaType,
			...(mediaType === 'tv' ? { season: seasonNum, episode: episodeNum } : {}),
			streamCount: streams.length,
			streams,
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Unknown error';
		return Response.json(
			{
				success: false,
				error: message,
				streams: [],
			},
			{ status: 500 }
		);
	}
}
