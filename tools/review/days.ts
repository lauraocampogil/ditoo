// Prints the prompts of days FROM..TO with their ids and current answers (es), to write extra answers in more.ts.
import { getGroupPrompts } from '../../src/lib/game/daily';
const [from, to] = process.argv.slice(2).map(Number);
for (let n = from; n <= to; n++) for (const lang of ['es'] as const) for (const p of getGroupPrompts(lang, n) as any[])
	console.log(`${p.id}\t${p.text}\t${p.answers.map((a: any) => a.w).join(', ')}`);
