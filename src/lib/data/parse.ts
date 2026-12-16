import type { Answer, PlanetType, Prompt } from '../game/types';

export interface RawPrompt {
	type: PlanetType;
	text: string;
	ban?: string[];
	/** "word:percent|alias;alias, word:percent, ..." */
	a: string;
}
export type RawDay = RawPrompt[];

export function parseAnswers(a: string): Answer[] {
	return a
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean)
		.map((item) => {
			const [main, alias] = item.split('|');
			const i = main.lastIndexOf(':');
			const w = main.slice(0, i).trim();
			const p = Number(main.slice(i + 1));
			const alt = alias ? alias.split(';').map((x) => x.trim()).filter(Boolean) : undefined;
			return { w, p, ...(alt ? { alt } : {}) };
		})
		.sort((x, y) => y.p - x.p);
}

const key = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Rare-but-correct answers are merged in; an answer already in the main list keeps its share. */
export function mergeExtra(main: Answer[], extra: string | undefined, share: number): Answer[] {
	if (!extra) return main;
	const seen = new Set(main.flatMap((a) => [a.w, ...(a.alt ?? [])].map(key)));
	const add = parseAnswers(
		extra
			.split(',')
			.map((x) => x.trim())
			.filter(Boolean)
			.map((x) => {
				const [w, alias] = x.split('|');
				return /:\d/.test(w) ? x : `${w}:${share}${alias ? '|' + alias : ''}`;
			})
			.join(',')
	).filter((a) => !seen.has(key(a.w)));
	return [...main, ...add].sort((x, y) => y.p - x.p);
}

export function parseDay(day: RawDay, lang: string, n: number, extra: string[][] = [], share = 0.05): Prompt[] {
	return day.map((r, k) => ({
		id: `${lang}-${n}-${k + 1}`,
		type: r.type,
		text: r.text,
		ban: r.ban,
		answers: mergeExtra(parseAnswers(r.a), extra[k]?.[0], share)
	}));
}
