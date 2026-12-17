// The daily mission bank from day 32 on, written in batches (pool-1, pool-2, …).
// Each day lists 7 prompts with a difficulty: 1 easy, 2 medium, 3 hard. They are shown easy → hard.
import type { Lang, Prompt } from '../game/types';
import { parseMulti, type PromptDef } from './days';
import { POOL_1 } from './pool-1';

export type PoolPrompt = Omit<PromptDef, 't'> & { d: 1 | 2 | 3; t?: PromptDef['t'] };
export type PoolDay = PoolPrompt[];

export const POOL_DAYS: PoolDay[] = [...POOL_1];

/** Prompts of pool day k (0-based). Ids stay the same forever, so real answer counts keep adding up. */
export function poolPrompts(k: number, lang: Lang): Prompt[] {
	return POOL_DAYS[k]
		.map((p, j) => ({ p, j }))
		.sort((a, b) => a.p.d - b.p.d || a.j - b.j)
		.map(({ p, j }) => ({ id: `p${k + 1}-${j + 1}`, type: p.t ?? 'eclipse', text: p.text[lang], ban: p.ban, answers: parseMulti(p.a, lang) }));
}
