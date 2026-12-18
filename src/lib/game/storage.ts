import type { Lang, Result } from './types';

const KEY = 'ditoo:v1';

export interface Saved {
	lang: Lang | null;
	streak: number;
	best: number;
	lastDay: number;
	/** Results of each finished day, by "lang-day". */
	days: Record<string, Result[]>;
	sound: boolean;
	/** Results of themed packs, by "lang-pack". */
	packs: Record<string, Result[]>;
	companion: string;
	settings: Settings;
}

export interface Settings {
	/** Show "did you mean…?" before sending a corrected answer (off: send the correction at once). */
	corrections: boolean;
	/** Empty the answer box after an answer Ditoo doesn't know. */
	clearRejected: boolean;
	/** Add the playditoo.com link under shared results. */
	shareLink: boolean;
	/** Sounds on. */
	sound: boolean;
	/** Fewer animations, lighter drawing. */
	light: boolean;
}

export const DEFAULT_SETTINGS: Settings = { corrections: true, clearRejected: false, shareLink: true, light: false, sound: true };

const EMPTY: Saved = { lang: null, streak: 0, best: 0, lastDay: 0, days: {}, sound: true, packs: {}, companion: 'globo', settings: DEFAULT_SETTINGS };

export function load(): Saved {
	try {
		const raw = localStorage.getItem(KEY);
		const data = raw ? { ...EMPTY, ...JSON.parse(raw) } : { ...EMPTY };
		data.settings = { ...DEFAULT_SETTINGS, ...data.settings };
		return data;
	} catch {
		return { ...EMPTY };
	}
}

export function save(s: Saved): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(s));
	} catch {
		/* private mode or full storage: the game still works for this visit */
	}
}

/** Record a finished day and update the streak (played yesterday → +1, else reset to 1). */
export function finishDay(s: Saved, lang: Lang, day: number, results: Result[]): Saved {
	const key = `${lang}-${day}`;
	if (s.days[key]) return s;
	const streak = s.lastDay === day - 1 ? s.streak + 1 : s.lastDay === day ? s.streak : 1;
	return { ...s, days: { ...s.days, [key]: results }, lastDay: day, streak, best: Math.max(s.best, streak) };
}

/** A streak is only alive if the last finished day is today or yesterday. */
export function liveStreak(s: Saved, today: number): number {
	return s.lastDay >= today - 1 ? s.streak : 0;
}

export interface Stats {
	streak: number;
	bestStreak: number;
	played: number;
	bestScore: number;
}

export function stats(s: Saved, today: number): Stats {
	const totals = Object.values(s.days).map((r) => r.reduce((t, x) => t + x.pts, 0));
	return { streak: liveStreak(s, today), bestStreak: s.best, played: totals.length, bestScore: totals.length ? Math.max(...totals) : 0 };
}
