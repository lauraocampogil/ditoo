// Usage: npx tsx scripts-check-theme.ts src/lib/data/themes/t02.ts
// Checks a theme file: counts per difficulty, parse problems, answers that resolve to another answer, duplicate prompts.
import { readFileSync } from 'node:fs';
import { parseMulti } from './src/lib/data/days';
import { findAnswer } from './src/lib/game/scoring';
import type { Lang } from './src/lib/game/types';

const file = process.argv[2];
const mod = await import('./' + file);
const list = Object.values(mod)[0] as { d: number; text: Record<Lang, string>; ban?: string[]; a: string }[];
const existing = new Set(readFileSync('/home/claude/work/existing-prompts.txt', 'utf8').split('\n').map((s) => s.trim().toLowerCase()));
let problems = 0;
const counts = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
const seen = new Set<string>();
for (const [i, p] of list.entries()) {
	counts[p.d] = (counts[p.d] ?? 0) + 1;
	const key = p.text.es.trim().toLowerCase();
	if (existing.has(key) || seen.has(key)) { console.log(`#${i} duplicate prompt: ${p.text.es}`); problems++; }
	seen.add(key);
	for (const l of ['es', 'fr', 'en'] as Lang[]) {
		if (!p.text[l]) { console.log(`#${i} missing text ${l}`); problems++; }
		const answers = parseMulti(p.a, l);
		if (answers.length < 15) { console.log(`#${i} ${l} only ${answers.length} answers: ${p.text.es}`); problems++; }
		const prompt = { id: 'x', type: 'eclipse' as const, text: p.text[l], ban: p.ban, answers };
		for (const a of answers) {
			const f = findAnswer(prompt, a.w);
			if (!f || f.w !== a.w) { console.log(`#${i} ${l} "${a.w}" resolves to "${f?.w}" (${p.text.es})`); problems++; }
		}
	}
	for (const item of p.a.split(',')) {
		const main = item.split('|')[0];
		if (main.trim() && !/:[0-9.]+\s*$/.test(main)) { console.log(`#${i} item without percent: "${item.trim()}"`); problems++; }
		if (main.split('/').length !== 3 && !main.includes('?')) { console.log(`#${i} item without 3 names: "${item.trim()}"`); problems++; }
	}
}
console.log(`prompts ${list.length} · easy ${counts[1]} · medium ${counts[2]} · hard ${counts[3]} · problems ${problems}`);
