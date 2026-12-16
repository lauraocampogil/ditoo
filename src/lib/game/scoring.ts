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
	if (Math.abs(a.length - b.length) > 2) return 3;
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
	const f = forms(a);
	const all = prompt.answers.map((x) => ({ x, words: [x.w, ...(x.alt ?? [])].map(norm) }));
	const exact = all.find(({ words }) => words.some((w) => f.includes(w)));
	if (exact) return exact.x;
	if (a.length >= 6) {
		const near = all.find(({ words }) => words.some((w) => w.length >= 6 && lev(w, a) <= 1));
		if (near) return near.x;
	}
	return null;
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

export function score(prompt: Prompt, input: string): Result {
	const answer = input.trim();
	const base = { promptId: prompt.id, type: prompt.type, answer };
	if (!clean(answer) || isBanned(prompt, answer)) {
		return { ...base, hit: null, share: null, pts: 0, tier: 'tierra', valid: false };
	}
	const hit = findAnswer(prompt, answer);
	const share = hit ? hit.p : UNKNOWN_SHARE;
	let pts: number;
	if (prompt.type === 'eco') {
		const top = Math.max(...prompt.answers.map((x) => x.p));
		pts = hit ? Math.max(1, Math.round((share / top) * 100)) : 1;
	} else {
		pts = Math.max(5, Math.min(100, Math.round((100 * Math.log10(100 / share)) / 3)));
	}
	return { ...base, hit: hit?.w ?? null, share: hit ? share : null, pts, tier: tierOf(pts), valid: true };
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
