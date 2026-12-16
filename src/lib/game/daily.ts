import type { Daily, Lang } from './types';
import { parseDay, type RawDay } from '../data/parse';
import { ES } from '../data/es';
import { FR } from '../data/fr';
import { EN } from '../data/en';
import { EXTRA, EXTRA_SHARE } from '../data/extra';
import { DAYS, dayPrompts } from '../data/days';

/** Day #1 of Ditoo. A new mission starts at local midnight, like Wordle: everyone on the same date plays the same set. */
export const LAUNCH = Date.UTC(2026, 11, 16);
const DAY = 86_400_000;

const BANK: Record<Lang, RawDay[]> = { es: ES, fr: FR, en: EN };

function localDay(now: number): number {
	const d = new Date(now);
	return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

export function dayNumber(now = Date.now()): number {
	return Math.max(1, Math.round((localDay(now) - LAUNCH) / DAY) + 1);
}

export function msToNext(now = Date.now()): number {
	const d = new Date(now);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - now;
}

/** How many different days exist (day 1 + the shared day bank). After that the bank cycles. */
export const TOTAL_DAYS = 1 + DAYS.length;

function promptsFor(lang: Lang, n: number) {
	const idx = (n - 1) % TOTAL_DAYS;
	if (idx === 0) return parseDay(BANK[lang][0], lang, n, EXTRA[lang], EXTRA_SHARE);
	return dayPrompts(DAYS[idx - 1], n, lang);
}

export function getDaily(lang: Lang, n = dayNumber()): Daily {
	// Solo play works like Krillion: every prompt rewards the rarest correct answer.
	const prompts = promptsFor(lang, n).map((p) => ({ ...p, type: 'eclipse' as const }));
	return { number: n, lang, prompts };
}

/** The same prompts with their original Eco/Eclipse type, for group games. */
export function getGroupPrompts(lang: Lang, n = dayNumber()) {
	return promptsFor(lang, n);
}
