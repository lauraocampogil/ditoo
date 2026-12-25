// Prints Ditoo's own answer list (with % of players) for prompts, so the answer review can judge
// new words against it.  Usage:  npx tsx tools/review/list.ts "<prompt text>" ["<prompt text>" ...]
import { getDaily, getGroupPrompts, TOTAL_DAYS } from '../../src/lib/game/daily';
import { PACKS, packAllPrompts } from '../../src/lib/data/packs';
import type { Lang } from '../../src/lib/game/types';

const wanted = new Set(process.argv.slice(2).map((s) => s.trim()));
const found = new Map<string, string>();
const add = (text: string, answers: { w: string; p: number }[]) => {
	if (!wanted.has(text) || found.has(text)) return;
	found.set(text, answers.map((a) => `${a.w} ${a.p}%`).join(', '));
};
for (const lang of ['es', 'fr', 'en'] as Lang[]) {
	for (let n = 1; n <= TOTAL_DAYS + 7; n++) {
		try { for (const p of getDaily(lang, n).prompts) add(p.text, p.answers); } catch {}
		try { for (const p of getGroupPrompts(lang, n) as any[]) add(p.text, p.answers); } catch {}
	}
	for (const pack of PACKS) try { for (const p of packAllPrompts(pack, lang)) add(p.text, p.answers); } catch {}
}
for (const t of wanted) console.log(`### ${t}\n${found.get(t) ?? '(list not found)'}\n`);
