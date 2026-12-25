// Daily prompts from day 2 on: same 7 prompts worldwide, one answer list for es/fr/en.
import type { Answer, Lang, PlanetType, Prompt } from '../game/types';
import { DAYS_A } from './days-a';
import { DAYS_B } from './days-b';
import { DAYS_C } from './days-c';
import { withMore } from './more';

export interface PromptDef {
	/** Original mode, used by group games (solo play always rewards rarity). */
	t: PlanetType;
	text: Record<Lang, string>;
	ban?: string[];
	/** "es/fr/en:percent|alias;alias, ..." — items containing "?" are drafts and are skipped. */
	a: string;
}
export type DayDef = PromptDef[];

export const DAYS: DayDef[] = [...DAYS_A, ...DAYS_B, ...DAYS_C];

const L: Lang[] = ['es', 'fr', 'en'];

export function parseMulti(a: string, lang: Lang): Answer[] {
	const li = L.indexOf(lang);
	const seen = new Set<string>();
	const out: Answer[] = [];
	for (const raw of a.split(',')) {
		const item = raw.trim();
		if (!item || item.includes('?')) continue;
		const [main, alias] = item.split('|');
		const i = main.lastIndexOf(':');
		const names = (i > 0 ? main.slice(0, i) : main).split('/').map((x) => x.trim()).filter(Boolean);
		const p = i > 0 ? Number(main.slice(i + 1)) : 0.05;
		const w = names[li] ?? names[0];
		if (!w || seen.has(w.toLowerCase())) continue;
		seen.add(w.toLowerCase());
		const alt = [...names.filter((n) => n !== w), ...(alias ? alias.split(';').map((x) => x.trim()) : [])].filter(Boolean);
		out.push({ w, p: Number.isFinite(p) ? p : 0.05, ...(alt.length ? { alt } : {}) });
	}
	return out.sort((x, y) => y.p - x.p);
}

export function dayPrompts(day: DayDef, n: number, lang: Lang): Prompt[] {
	return day.map((d, k) => ({ id: `d${n}-${k + 1}`, type: d.t, text: d.text[lang], ban: d.ban, answers: withMore(`d${n}-${k + 1}`, d.a, lang) }));
}
