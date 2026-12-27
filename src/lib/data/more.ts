import type { Lang } from '../game/types';
import { parseMulti } from './days';

// Extra correct answers, added ahead of time so rare answers are judged at once (no waiting for review).
// Key: prompt id (as in daily.ts / pool.ts). Value: same format as a day file:
// "es/fr/en:percent|alias;alias, …" — merged into the prompt's list; an answer already listed keeps its share.
import { MORE_1 } from './more-1';
import { MORE_2 } from './more-2';
import { MORE_3 } from './more-3';
import { MORE_4 } from './more-4';

/** A plain string applies to every language; an object gives a language its own words (for prompts about words, not things). */
export const MORE: Record<string, string | Partial<Record<Lang, string>>> = { ...MORE_1, ...MORE_2, ...MORE_3, ...MORE_4 };

const key = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** An extra answer written without a % counts as rare (0.15 %), not as a DITOO. */
const withShare = (extra: string) =>
	extra
		.split(',')
		.map((x) => {
			const [main, alias] = x.split('|');
			return /:\d/.test(main) ? x : `${main.trim()}:0.15${alias !== undefined ? '|' + alias : ''}`;
		})
		.join(',');

/** The prompt's list plus its extra answers (an answer already listed keeps its own share). */
export function withMore(id: string, a: string, lang: Lang) {
	const main = parseMulti(a, lang);
	const extra = typeof MORE[id] === 'string' ? (MORE[id] as string) : (MORE[id] as Partial<Record<Lang, string>> | undefined)?.[lang];
	if (!extra) return main;
	const seen = new Set(main.flatMap((x) => [x.w, ...(x.alt ?? [])].map(key)));
	const add = parseMulti(withShare(extra), lang).filter((x) => ![x.w, ...(x.alt ?? [])].some((w) => seen.has(key(w))));
	return [...main, ...add].sort((x, y) => y.p - x.p);
}
