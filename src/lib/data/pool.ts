// The daily mission bank from day 32 on, written in batches (pool-1, pool-2, …).
// Each day lists 7 prompts with a difficulty: 1 easy, 2 medium, 3 hard. They are shown easy → hard.
import type { Lang, Prompt } from '../game/types';
import { DAYS, parseMulti, type PromptDef } from './days';
import { POOL_1 } from './pool-1';
import { THEMES } from './themes';
import { withMore } from './more';

export type PoolPrompt = Omit<PromptDef, 't'> & { d: 1 | 2 | 3; t?: PromptDef['t'] };
export type PoolDay = PoolPrompt[];

type Slot = { id: string; p: PoolPrompt };

/** Theme prompts dealt into days: each day 2 easy, 3 medium, 2 hard, taken round-robin across themes. */
function dealThemes(): Slot[][] {
	// a prompt already used in the hand-made days (or by another theme) is skipped
	const used = new Set([...DAYS.flat(), ...POOL_1.flat()].map((p) => p.text.es.trim().toLowerCase()));
	const fresh = (p: PoolPrompt) => {
		const k = p.text.es.trim().toLowerCase();
		if (used.has(k)) return false;
		used.add(k);
		return true;
	};
	const unique = THEMES.map(([id, list]) => [id, list.map((p, k) => ({ id: `${id}-${k + 1}`, p })).filter((x) => fresh(x.p))] as const);
	const byLevel = ([1, 2, 3] as const).map((d) => {
		const lists = unique.map(([, list]) => list.filter((x) => x.p.d === d));
		const out: Slot[] = [];
		for (let r = 0; lists.some((l) => r < l.length); r++) for (const l of lists) if (r < l.length) out.push(l[r]);
		return out;
	});
	const days: Slot[][] = [];
	for (let k = 0; ; k++) {
		const e = byLevel[0].slice(k * 2, k * 2 + 2), m = byLevel[1].slice(k * 3, k * 3 + 3), h = byLevel[2].slice(k * 2, k * 2 + 2);
		if (e.length < 2 || m.length < 3 || h.length < 2) break;
		days.push([...e, ...m, ...h]);
	}
	return days;
}

/** Day slots from day 31 on: the hand-written pool days first, then the dealt theme days. */
const SLOTS: Slot[][] = [
	...POOL_1.map((day, k) => day.map((p, j) => ({ id: `p${k + 1}-${j + 1}`, p }))),
	...dealThemes()
];

export const POOL_DAYS = SLOTS;

/** Prompts of pool day k (0-based). Ids stay the same forever, so real answer counts keep adding up. */
export function poolPrompts(k: number, lang: Lang): Prompt[] {
	return [...SLOTS[k]]
		.sort((a, b) => a.p.d - b.p.d)
		.map(({ id, p }) => ({ id, type: p.t ?? 'eclipse', text: p.text[lang], ban: p.ban, answers: withMore(id, p.a, lang) }));
}

