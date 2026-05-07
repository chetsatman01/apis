import { NextRequest } from "next/server";
import CryptoJS from "crypto-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Base64 encoded constants
const NX_BASE_B64 = "aHR0cHM6Ly93ZWIubnhzaGEuYXBw";
const XOR_KEY_B64 = "WjdxTDlwWDE4Yk1yVDU=";
const AES_KEY_B64 = "U2VjdXIzS2V5MjAyNiNBSQ==";
const CF_CLEARANCE = "_D_SH78PeWA3PsQNRNab77xK09Rzc5D8-1774377362-1.2.1.1-cJuqQTF.05migcnwIwKOYgR0rXe9v6HzP1MKg6HR6X6taQ6mZcdsqbtQOz08J1dxb55CEwBoDbwjdL.KBGLNEqv_N8wTdeNlmTwJx9DnquPONmJi6x6JO4IBK9SKayvH87gR7v3SDcNjGc6EPdf4.LPIyZUcmV4Dks7GX9ddebNYgaopEhFAQZkbg2LyAmIZyMWv2iQDLUWauuDHvUlDl4_Dme_AbZYgytRCWOwG3xc";

// Decode base64 constants
const NX_BASE = Buffer.from(NX_BASE_B64, "base64").toString("utf-8");
const XOR_KEY = Buffer.from(XOR_KEY_B64, "base64").toString("utf-8");
const AES_KEY = Buffer.from(AES_KEY_B64, "base64").toString("utf-8");

// Videasy providers to target
const VIDEASY_PROVIDERS = [
	"videasy-Neon",
	"videasy-Yoru",
	"videasy-Vyse",
	"videasy-Killjoy",
	"videasy-Harbor",
	"videasy-Chamber",
	"videasy-Fade",
	"videasy-Raze"
];

type NxApiPayload = {
	_hash?: string;
	[key: string]: unknown;
};

type NxServer = {
	id?: number;
	name?: string;
	scraper?: string;
	web_support?: boolean;
	[key: string]: unknown;
};

type NxSource = {
	url?: string;
	file?: string;
	quality?: string | number;
	language?: string;
	lang?: string;
	audio?: string;
	type?: string;
	[key: string]: unknown;
};

type DecodedData = {
	sources?: NxSource[];
	servers?: NxServer[];
	error?: string;
	[key: string]: unknown;
};

function randomStr(len: number): string {
	const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^*";
	let out = "";
	for (let i = 0; i < len; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
	return out;
}

function encodePayload(payload: Record<string, unknown>): string {
	try {
		const obj = { ...payload, _req_salt: randomStr(16), _req_ts: Date.now() };
		const json = JSON.stringify(obj);
		const encrypted = CryptoJS.AES.encrypt(json, AES_KEY).toString();
		const b64 = Buffer.from(encrypted).toString("base64");
		const salt = randomStr(6);
		const key = salt + XOR_KEY;
		let hex = "";
		for (let i = 0; i < b64.length; i++) {
			const t = b64.charCodeAt(i);
			const a = key.charCodeAt(i % key.length);
			const r = (t ^ a) + (i % 9);
			hex += r.toString(16).padStart(2, "0");
		}
		const combined = salt + "." + hex;
		const step1 = Buffer.from(combined).toString("base64");
		const step2 = step1.split("").reverse().join("");
		return Buffer.from(step2).toString("base64").replace(/=/g, "");
	} catch {
		return "";
	}
}

function decodeNxHash(hash?: string): DecodedData | null {
	if (!hash) return null;
	try {
		let t = hash;
		while (t.length % 4 !== 0) t += "=";
		const step1 = Buffer.from(t, "base64").toString("latin1");
		const step2 = step1.split("").reverse().join("");
		const step3 = Buffer.from(step2, "base64").toString("latin1");
		const dotIdx = step3.indexOf(".");
		if (dotIdx === -1) return null;
		const salt = step3.substring(0, dotIdx);
		const hexStr = step3.substring(dotIdx + 1);
		const key = salt + XOR_KEY;
		let decoded = "";
		for (let i = 0, pos = 0; i < hexStr.length; i += 2, pos++) {
			const byte = parseInt(hexStr.substring(i, i + 2), 16);
			const keyChar = key.charCodeAt(pos % key.length);
			decoded += String.fromCharCode((byte - (pos % 9)) ^ keyChar);
		}
		const cipherText = Buffer.from(decoded, "base64").toString("latin1");
		const plainText = CryptoJS.AES.decrypt(cipherText, AES_KEY).toString(CryptoJS.enc.Utf8);
		if (!plainText) return null;
		const obj = JSON.parse(plainText) as DecodedData;
		delete (obj as Record<string, unknown>)._req_salt;
		delete (obj as Record<string, unknown>)._req_ts;
		return obj;
	} catch {
		return null;
	}
}

async function fetchAndDecode(endpoint: string): Promise<{
	responseOk: boolean;
	status: number;
	decoded: DecodedData | null;
}> {
	const response = await fetch(endpoint, {
		headers: {
			"user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36",
			accept: "application/json, text/plain, */*",
			cookie: `cf_clearance=${CF_CLEARANCE}`,
		},
		cache: "no-store",
	});

	if (!response.ok) {
		return { responseOk: false, status: response.status, decoded: null };
	}
	const raw = (await response.json()) as NxApiPayload;
	return {
		responseOk: true,
		status: response.status,
		decoded: decodeNxHash(raw._hash),
	};
}

function buildEndpoint(
	kind: string,
	tmdbId: string,
	type: string,
	season: string,
	episode: string,
	provider?: string
): string {
	const payload: Record<string, unknown> = { tmdbId, type, season, episode };
	if (kind === "sources" && provider) payload.provider = provider;
	const q = encodeURIComponent(encodePayload(payload));
	return `${NX_BASE}/api/${kind}?q=${q}`;
}

function getFirstUrl(source: NxSource): string {
	return (source.url || source.file || Object.values(source).find(v => typeof v === 'string' && (v.includes('.m3u8') || v.includes('.mp4'))) || "") as string;
}

function extractLanguage(source: NxSource): string {
	const combined = `${source.language || ""} ${source.lang || ""} ${source.audio || ""} ${source.quality || ""}`.toLowerCase();
	if (combined.includes("hindi")) return "Hindi";
	if (combined.includes("english")) return "English";
	if (combined.includes("tamil")) return "Tamil";
	if (combined.includes("telugu")) return "Telugu";
	if (combined.includes("malayalam")) return "Malayalam";
	if (combined.includes("kannada")) return "Kannada";
	if (combined.includes("bengali")) return "Bengali";
	if (combined.includes("punjabi")) return "Punjabi";
	if (combined.includes("gujarati")) return "Gujarati";
	if (combined.includes("marathi")) return "Marathi";
	return "Original";
}

async function resolveVideasySources(
	tmdbId: string,
	type: string,
	season: string,
	episode: string
): Promise<Array<{
	id: string;
	url: string;
	quality: string;
	type: string;
	server: string;
}>> {
	const serversEndpoint = buildEndpoint("servers", tmdbId, type, season, episode);
	const serversRes = await fetchAndDecode(serversEndpoint);
	
	// Only target videasy scrapers
	const servers = (serversRes.decoded?.servers || []).filter(
		(server): server is NxServer => {
			const scraper = String(server?.scraper || "");
			return VIDEASY_PROVIDERS.includes(scraper);
		}
	);

	const allSources: Array<{
		id: string;
		url: string;
		quality: string;
		type: string;
		server: string;
	}> = [];

	let sourceCounter = 1;

	for (const server of servers) {
		const provider = String(server.scraper);
		const endpoint = buildEndpoint("sources", tmdbId, type, season, episode, provider);
		
		try {
			const candidate = await fetchAndDecode(endpoint);
			const rawSources: NxSource[] = Array.isArray(candidate.decoded?.sources)
				? (candidate.decoded.sources as NxSource[])
				: [];
			
			for (const item of rawSources) {
				const url = getFirstUrl(item);
				if (!url) continue;

				// Skip yasediv URLs (sources 1-6)
				if (url.includes("yasediv.")) continue;

				const language = extractLanguage(item);
				const quality = String(item.quality || "Auto");
				const streamType = String(item.type || (url.includes('.m3u8') ? 'hls' : 'mp4'));

				allSources.push({
					id: `videasy-${sourceCounter++}`,
					url: url,
					quality: quality,
					type: streamType,
					server: `Videasy ${language}`
				});
			}
		} catch (error) {
			// Skip failed providers
			continue;
		}
	}

	return allSources;
}

export async function GET(request: NextRequest) {
	try {
		const searchParams = request.nextUrl.searchParams;
		
		const tmdbId = searchParams.get("tmdb") || searchParams.get("tmdbId") || "";
		if (!tmdbId) {
			return Response.json(
				{ success: false, error: "tmdb parameter is required" },
				{ status: 400 }
			);
		}

		const season = searchParams.get("s") || searchParams.get("season") || "1";
		const episode = searchParams.get("e") || searchParams.get("episode") || "1";
		
		const type = (searchParams.has("s") || searchParams.has("season")) ? "tv" : "movie";

		const sources = await resolveVideasySources(tmdbId, type, season, episode);

		if (sources.length === 0) {
			return Response.json(
				{ success: false, error: "No sources found" },
				{ status: 404 }
			);
		}

		return Response.json({
			success: true,
			tmdbId,
			type,
			...(type === "tv" && { season, episode }),
			sources
		});
	} catch (error) {
		return Response.json(
			{
				success: false,
				error: "Failed to fetch sources",
				details: error instanceof Error ? error.message : String(error),
			},
			{ status: 500 }
		);
	}
}
