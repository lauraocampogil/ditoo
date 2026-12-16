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

export function parseDay(day: RawDay, lang: string, n: number): Prompt[] {
	return day.map((r, k) => ({
		id: `${lang}-${n}-${k + 1}`,
		type: r.type,
		text: r.text,
		ban: r.ban,
		answers: parseAnswers(r.a)
	}));
}
