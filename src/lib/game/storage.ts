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
}

const EMPTY: Saved = { lang: null, streak: 0, best: 0, lastDay: 0, days: {}, sound: true };

export function load(): Saved {
	try {
		const raw = localStorage.getItem(KEY);
		return raw ? { ...EMPTY, ...JSON.parse(raw) } : { ...EMPTY };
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
