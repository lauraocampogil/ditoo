import type { Daily, Lang } from './types';
import { parseDay, type RawDay } from '../data/parse';
import { ES } from '../data/es';
import { FR } from '../data/fr';
import { EN } from '../data/en';
import { EXTRA, EXTRA_SHARE } from '../data/extra';

/** Day #1 of Ditoo. Every player in the world gets the same daily set (UTC midnight). */
export const LAUNCH = Date.UTC(2026, 11, 16);
const DAY = 86_400_000;

const BANK: Record<Lang, RawDay[]> = { es: ES, fr: FR, en: EN };

export function dayNumber(now = Date.now()): number {
	return Math.max(1, Math.floor((now - LAUNCH) / DAY) + 1);
}

export function msToNext(now = Date.now()): number {
	const n = dayNumber(now);
	return LAUNCH + n * DAY - now;
}

export function getDaily(lang: Lang, n = dayNumber()): Daily {
	const bank = BANK[lang];
	// Until the bank holds every day, cycle through what exists.
	const idx = (n - 1) % bank.length;
	return { number: n, lang, prompts: parseDay(bank[idx], lang, n, idx === 0 ? EXTRA[lang] : [], EXTRA_SHARE) };
}
