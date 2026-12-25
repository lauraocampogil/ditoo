import type { Answer, PlanetType, Prompt, Result, Tier } from './types';

/** Lower-case, strip accents and punctuation, collapse spaces. */
export function norm(s: string): string {
	return s
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9ñ\s-]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

const ARTICLES = /^(un|una|unos|unas|el|la|los|las|le|les|des|du|de la|a|an|the)\s+/;

export function clean(s: string): string {
	return norm(s).replace(ARTICLES, '').trim();
}

/** Small edit distance, used to forgive one typo in longer words. */
function lev(a: string, b: string): number {
	if (Math.abs(a.length - b.length) > 3) return 9;
	const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
	for (let j = 1; j <= b.length; j++) d[0][j] = j;
	for (let i = 1; i <= a.length; i++)
		for (let j = 1; j <= b.length; j++)
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
	return d[a.length][b.length];
}

function forms(a: string): string[] {
	return [a, a.replace(/es$/, ''), a.replace(/s$/, ''), a.replace(/x$/, '')];
}

export function findAnswer(prompt: Prompt, input: string): Answer | null {
	const a = clean(input);
	if (!a) return null;
	// Compare with and without articles ("El Rey León" ↔ "rey leon")
	const f = [...new Set([...forms(a), ...forms(norm(input))])];
	const all = prompt.answers.map((x) => ({ x, words: [...new Set([x.w, ...(x.alt ?? [])].flatMap((w) => [norm(w), clean(w)]))] }));
	const exact = all.find(({ words }) => words.some((w) => f.includes(w)));
	if (exact) return exact.x;
	// "un plátano maduro" still counts as plátano
	const tokens = a.split(' ');
	if (tokens.length > 1) {
		const inside = all.find(({ words }) => words.some((w) => w.length >= 4 && (tokens.includes(w) || a.includes(w))));
		if (inside) return inside.x;
	}
	if (a.length >= 6) {
		const near = all.find(({ words }) => words.some((w) => w.length >= 6 && lev(w, a) <= 1));
		if (near) return near.x;
	}
	return null;
}

/** Every answer Ditoo knows in any prompt (filled in once by the game). */
const KNOWN = new Set<string>();
export function addKnownWords(words: Iterable<string>) {
	for (const w of words) KNOWN.add(clean(w));
}
export function knownWord(input: string): boolean {
	return KNOWN.has(clean(input));
}

/** Closest correct answer for a misspelt one ("platno" → "plátano"), or null. */
export function suggest(prompt: Prompt, input: string): string | null {
	const a = clean(input);
	if (a.length < 3) return null;
	// A real word spelt right (e.g. "Mongolia" for an African country) is simply wrong: no suggestion.
	if (knownWord(input)) return null;
	const max = a.length <= 5 ? 1 : 2;
	let best: { w: string; d: number; p: number } | null = null;
	for (const x of prompt.answers) {
		for (const w of [x.w, ...(x.alt ?? [])]) {
			const n = clean(w);
			const d = n.startsWith(a) && a.length >= 4 ? 1 : lev(n, a);
			// beyond one typo, the word must at least start the same way
			if (d > 1 && n[0] !== a[0]) continue;
			if (d <= max && (!best || d < best.d || (d === best.d && x.p > best.p))) best = { w: x.w, d, p: x.p };
		}
	}
	return best?.w ?? null;
}

export function isBanned(prompt: Prompt, input: string): boolean {
	const a = clean(input);
	return (prompt.ban ?? []).some((b) => norm(b) === a);
}

/** Rarity used for answers we have not seen: rare but not proven. */
export const UNKNOWN_SHARE = 0.3;

export function tierOf(pts: number): Tier {
	if (pts >= 100) return 'ditoo';
	if (pts >= 80) return 'luna';
	if (pts >= 60) return 'orbita';
	if (pts >= 40) return 'estratosfera';
	if (pts >= 20) return 'nubes';
	return 'tierra';
}

/** Players needed on a prompt before real counts start to shape rarity. */
export const LIVE_MIN = 30;
/** How many "virtual players" the estimate is worth when blended with real counts. */
const LIVE_WEIGHT = 40;

/** Share (in %) of players who gave this answer: our estimate, corrected by real players when we have enough. */
export function liveShare(prompt: Prompt, word: string, estimate: number): number {
	const live = prompt.live;
	if (!live || live.total < LIVE_MIN) return estimate;
	const seen = live.n[word.toLowerCase()] ?? 0;
	const blended = ((seen + (LIVE_WEIGHT * estimate) / 100) / (live.total + LIVE_WEIGHT)) * 100;
	return Math.max(0.01, blended);
}

export function score(prompt: Prompt, input: string): Result {
	const answer = input.trim();
	const base = { promptId: prompt.id, type: prompt.type, answer };
	if (!clean(answer) || isBanned(prompt, answer)) {
		return { ...base, hit: null, share: null, pts: 0, tier: 'tierra', valid: false };
	}
	const hit = findAnswer(prompt, answer);
	// An answer Ditoo does not know earns nothing (it goes to review instead of giving free points)
	if (!hit) return { ...base, hit: null, share: null, pts: 0, tier: 'tierra', valid: false };
	const share = liveShare(prompt, hit.w, hit.p);
	let pts: number;
	if (prompt.type === 'eco') {
		const top = Math.max(...prompt.answers.map((x) => x.p));
		pts = Math.max(1, Math.round((share / top) * 100));
	} else {
		pts = Math.max(5, Math.min(100, Math.round((100 * Math.log10(100 / share)) / 3)));
	}
	return { ...base, hit: hit.w, share, pts, tier: tierOf(pts), valid: true };
}

export type Rank = 'comun' | 'raro' | 'unico' | 'legendario';

export function rankOf(results: Result[]): Rank {
	const avg = results.length ? results.reduce((s, r) => s + r.pts, 0) / results.length : 0;
	if (avg >= 88) return 'legendario';
	if (avg >= 70) return 'unico';
	if (avg >= 45) return 'raro';
	return 'comun';
}

export function typeAvg(results: Result[], t: PlanetType): number {
	const r = results.filter((x) => x.type === t);
	return r.length ? Math.round(r.reduce((s, x) => s + x.pts, 0) / r.length) : 0;
}

/**
 * When the AI check can't answer (offline, out of credit, too slow), a real-looking word must
 * never be thrown away: the game's goal is rare answers. Reject only obvious keyboard mash.
 */
export function plausible(word: string): boolean {
	const w = word.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
	if (w.length < 2 || w.length > 40) return false;
	if (!/[aeiouy]/.test(w)) return false;
	if (/(.)\1\1/.test(w)) return false; // aaa, zzz
	const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'azertyuiop', 'qsdfghjklm', 'wxcvbn', '1234567890'];
	const letters = w.replace(/[^a-z0-9]/g, '');
	for (const r of rows) for (let k = 0; k + 4 <= letters.length; k++) if (r.includes(letters.slice(k, k + 4))) return false;
	// mostly consonants in a row is not a word
	if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(letters)) return false;
	return true;
}

/**
 * Used while a new word waits for review: any real-looking word counts (never reject a valid rare answer,
 * like a singer's stage name). The review then saves the real verdict for every later player.
 */
export function fallbackOk(word: string): boolean {
	return plausible(word);
}

/**
 * How common an answer the AI accepted (missing from the lists) is assumed to be, in % of players.
 * Never an automatic DITOO: that needs real players' counts. Unverified words (AI offline) count as fairly common.
 */
export function aiShare(rarity: string | null | undefined, verified: boolean, answers: { p: number }[] = [], share?: number | null): number {
	// the review's own estimate (% of players who would say it) is the most precise, when there is one
	if (verified && typeof share === 'number' && share > 0) return Math.min(Math.max(share, 0.05), 40);
	// Measured against this prompt's own list: a valid answer that is NOT in the list is rarer than most of it.
	const ps = answers.map((a) => a.p).filter((p) => p > 0).sort((a, b) => a - b);
	const tail = ps.length ? ps[0] : 0.2; // the rarest listed answer
	const lowThird = ps.length ? ps[Math.floor(ps.length / 6)] : 0.5; // typical answer among the rarer third
	if (!verified) return 0.45; // waiting for review: high Órbita, never above a reviewed answer
	if (rarity === 'common') return 8;
	if (rarity === 'rare') return Math.max(tail, 0.12); // as rare as the list's tail: Luna (DITOO stays for proven uniqueness)
	return Math.max(lowThird, 0.6); // uncommon: like the rarer third of the list
}
