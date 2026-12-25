// Prints the next 7 mission days that have no extra answers yet (more-*.ts), with each prompt's id,
// text in es/fr/en and current answers, so the weekly job can write the next more-N.ts file.
// Usage: npx tsx tools/review/next-more.ts            (looks from tomorrow up to 35 days ahead)
import { getGroupPrompts, dayNumber } from '../../src/lib/game/daily';
import { MORE } from '../../src/lib/data/more';
const today = dayNumber();
const days: number[] = [];
for (let n = today + 1; n <= today + 35 && days.length < 7; n++) {
	const ps = getGroupPrompts('es', n) as any[];
	if (ps.some((p) => !MORE[p.id])) days.push(n);
}
if (!days.length) { console.log('NOTHING_TO_DO'); process.exit(0); }
const launch = Date.UTC(2026, 11, 16);
for (const n of days) {
	const date = new Date(launch + (n - 1) * 86400000).toISOString().slice(0, 10);
	console.log(`\n## day ${n} (${date})`);
	const fr = getGroupPrompts('fr', n) as any[], en = getGroupPrompts('en', n) as any[];
	(getGroupPrompts('es', n) as any[]).forEach((p, i) => {
		if (MORE[p.id]) return;
		console.log(`\n${p.id} | es: ${p.text} | fr: ${fr[i].text} | en: ${en[i].text}`);
		console.log(`  list: ${p.answers.map((a: any) => `${a.w} ${a.p}%`).join(', ')}`);
	});
}
