import type { Lang } from '../game/types';
import { parseMulti } from './days';

// Extra correct answers, added ahead of time so rare answers are judged at once (no waiting for review).
// Key: prompt id (as in daily.ts / pool.ts). Value: same format as a day file:
// "es/fr/en:percent|alias;alias, …" — merged into the prompt's list; an answer already listed keeps its share.
import { MORE_1 } from './more-1';

export const MORE: Record<string, string> = { ...MORE_1 };

const key = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** The prompt's list plus its extra answers (an answer already listed keeps its own share). */
export function withMore(id: string, a: string, lang: Lang) {
	const main = parseMulti(a, lang);
	if (!MORE[id]) return main;
	const seen = new Set(main.flatMap((x) => [x.w, ...(x.alt ?? [])].map(key)));
	const add = parseMulti(MORE[id], lang).filter((x) => ![x.w, ...(x.alt ?? [])].some((w) => seen.has(key(w))));
	return [...main, ...add].sort((x, y) => y.p - x.p);
}
