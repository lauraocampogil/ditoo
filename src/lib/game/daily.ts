import type { Daily, Lang } from './types';
import { phrase } from './phrasing';
import { parseDay, type RawDay } from '../data/parse';
import { ES } from '../data/es';
import { FR } from '../data/fr';
import { EN } from '../data/en';
import { EXTRA, EXTRA_SHARE } from '../data/extra';
import { DAYS, dayPrompts } from '../data/days';
import { POOL_DAYS, poolPrompts } from '../data/pool';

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

/** Hand-made days: day 1 + the shared day bank (days 2–31). */
const FIRST_DAYS = 1 + DAYS.length;
/** How many different days exist. After that everything cycles from day 1. */
export const TOTAL_DAYS = FIRST_DAYS + POOL_DAYS.length;

/** Days 1–4 already happened; from day 5 the richer Krillion-style days come first, the simple ones after. */
const PLAYED = 4;
function dayIndex(n: number): number {
	const k = (n - 1) % TOTAL_DAYS;
	if (k < PLAYED) return k;
	if (k - PLAYED < POOL_DAYS.length) return FIRST_DAYS + (k - PLAYED);
	return PLAYED + (k - PLAYED - POOL_DAYS.length);
}

function promptsFor(lang: Lang, n: number) {
	const idx = dayIndex(n);
	if (idx === 0) return parseDay(BANK[lang][0], lang, n, EXTRA[lang], EXTRA_SHARE);
	if (idx < FIRST_DAYS) return dayPrompts(DAYS[idx - 1], n, lang);
	return poolPrompts(idx - FIRST_DAYS, lang);
}

export function getDaily(lang: Lang, n = dayNumber()): Daily {
	// Solo play works like Krillion: every prompt rewards the rarest correct answer.
	const prompts = promptsFor(lang, n).map((p) => ({ ...p, text: phrase(p.text, lang), type: 'eclipse' as const }));
	return { number: n, lang, prompts };
}

/** The same prompts with their original Eco/Eclipse type, for group games. */
export function getGroupPrompts(lang: Lang, n = dayNumber()) {
	return promptsFor(lang, n).map((p) => ({ ...p, text: phrase(p.text, lang) }));
}
