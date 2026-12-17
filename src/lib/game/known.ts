// Fills the dictionary of words Ditoo knows (answers of every prompt, in every language),
// so a real word in the wrong category is rejected instead of "corrected" into a lookalike.
import { addKnownWords } from './scoring';
import { getDaily, TOTAL_DAYS } from './daily';
import { PACKS, packAllPrompts } from '../data/packs';
import type { Lang } from './types';

let done = false;
export function loadKnownWords() {
	if (done) return;
	done = true;
	const words: string[] = [];
	for (const l of ['es', 'fr', 'en'] as Lang[]) {
		const prompts = [...Array.from({ length: TOTAL_DAYS }, (_, k) => getDaily(l, k + 1).prompts).flat(), ...PACKS.flatMap((p) => packAllPrompts(p, l))];
		for (const p of prompts) for (const a of p.answers) words.push(a.w, ...(a.alt ?? []));
	}
	addKnownWords(words);
}
