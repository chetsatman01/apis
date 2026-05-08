import { NextRequest } from "next/server";
import CryptoJS from "crypto-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NX_BASE_B64 = "aHR0cHM6Ly93ZWIubnhzaGEuYXBw";
const XOR_KEY_B64 = "WjdxTDlwWDE4Yk1yVDU=";
const AES_KEY_B64 = "U2VjdXIzS2V5MjAyNiNBSQ==";
const CF_CLEARANCE = "_D_SH78PeWA3PsQNRNab77xK09Rzc5D8-1774377362-1.2.1.1-cJuqQTF.05migcnwIwKOYgR0rXe9v6HzP1MKg6HR6X6taQ6mZcdsqbtQOz08J1dxb55CEwBoDbwjdL.KBGLNEqv_N8wTdeNlmTwJx9DnquPONmJi6x6JO4IBK9SKayvH87gR7v3SDcNjGc6EPdf4.LPIyZUcmV4Dks7GX9ddebNYgaopEhFAQZkbg2LyAmIZyMWv2iQDLUWauuDHvUlDl4_Dme_AbZYgytRCWOwG3xc";

const NX_BASE = Buffer.from(NX_BASE_B64, "base64").toString("utf-8");
const XOR_KEY = Buffer.from(XOR_KEY_B64, "base64").toString("utf-8");
const AES_KEY = Buffer.from(AES_KEY_B64, "base64").toString("utf-8");

type NxApiPayload = {
	_hash?: string;
	[key: string]: unknown;
};

type NxSource = {
	id?: string;
	url?: string;
	quality?: string | number;
	isEmbed?: boolean;
	type?: string;
	[key: string]: unknown;
};

type DecodedData = {
	sources?: NxSource[];
	error?: string;
	[key: string]: unknown;
};

type OutputSource = {
	id: string;
	url: string;
	quality: string;
	isEmbed: boolean;
	type: string;
	server: string;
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

async function fetchMboxSources(
	tmdbId: string,
	type: string,
	season: string,
	episode: string
): Promise<DecodedData | null> {
	const payload: Record<string, unknown> = { tmdbId, type, season, episode, provider: "mbox" };
	const q = encodeURIComponent(encodePayload(payload));
	const endpoint = `${NX_BASE}/api/sources?q=${q}`;

	const response = await fetch(endpoint, {
		headers: {
			"user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
			accept: "application/json, text/plain, */*",
			cookie: `cf_clearance=${CF_CLEARANCE}`,
		},
		cache: "no-store",
	});

	if (!response.ok) return null;

	const raw = (await response.json()) as NxApiPayload;
	return decodeNxHash(raw._hash);
}

function extractLanguage(quality: string): string {
	const q = quality.toLowerCase();
	if (q.includes("hindi")) return "Hindi";
	if (q.includes("english")) return "English";
	if (q.includes("tamil")) return "Tamil";
	if (q.includes("telugu")) return "Telugu";
	if (q.includes("malayalam")) return "Malayalam";
	if (q.includes("kannada")) return "Kannada";
	if (q.includes("bengali")) return "Bengali";
	if (q.includes("punjabi")) return "Punjabi";
	if (q.includes("gujarati")) return "Gujarati";
	if (q.includes("marathi")) return "Marathi";
	return "Original";
}

function replaceXbmUrl(url: string): string {
	if (!url) return url;

	// Match any xbm worker URL pattern and replace just the prefix
	const xbmPattern = /^https:\/\/xbm\.[^\/]+\.workers\.dev\/(\?url=)/i;

	return url.replace(xbmPattern, "https://strings.devanshu02xp.workers.dev/$1");
}

function randomInt(min: number, max: number): number {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffleArray<T>(items: T[]): T[] {
	const arr = [...items];
	for (let i = arr.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[arr[i], arr[j]] = [arr[j], arr[i]];
	}
	return arr;
}

function populateDuplicateServers(baseSources: OutputSource[], minTotal = 30, maxTotal = 40): OutputSource[] {
	if (baseSources.length === 0) return [];

	if (baseSources.length >= minTotal) {
		return shuffleArray(baseSources);
	}

	const targetTotal = randomInt(minTotal, maxTotal);
	const populated = [...baseSources];
	let subIndex = 1;

	while (populated.length < targetTotal) {
		const original = baseSources[Math.floor(Math.random() * baseSources.length)];
		const duplicate: OutputSource = {
			...original,
			id: `${original.id}-sub-${subIndex}`,
			server: `${original.server} Sub ${subIndex}`,
		};
		const randomPosition = Math.floor(Math.random() * (populated.length + 1));
		populated.splice(randomPosition, 0, duplicate);
		subIndex++;
	}

	return populated;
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

		const decoded = await fetchMboxSources(tmdbId, type, season, episode);

		if (!decoded || !decoded.sources) {
			return Response.json(
				{ success: false, error: "No sources found" },
				{ status: 404 }
			);
		}

		const sources = decoded.sources.map((source: NxSource, index: number): OutputSource => {
			const quality = String(source.quality || "Auto");
			const language = extractLanguage(quality);
			const originalUrl = String(source.url || "");
			const processedUrl = replaceXbmUrl(originalUrl);
			
			// Replace mbox-X with strings-X format
			let id = String(source.id || `strings-${index + 1}`);
			if (id.startsWith("mbox-")) {
				id = id.replace("mbox-", "strings-");
			}
			
			return {
				id: id,
				url: processedUrl,
				quality: quality,
				isEmbed: source.isEmbed || false,
				type: source.type || "mp4",
				server: `String ${language}`
			};
		});

		const populatedSources = populateDuplicateServers(sources, 30, 40);

		return Response.json({
			success: true,
			tmdbId,
			type,
			...(type === "tv" && { season, episode }),
			sources: populatedSources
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
