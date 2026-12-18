// Prints one day's prompts with their answers as JSON, for the video maker.
// Usage: npx tsx scripts/video/export.ts <day> <lang>
import { getDaily } from '../../src/lib/game/daily';
import { score } from '../../src/lib/game/scoring';
import type { Lang } from '../../src/lib/game/types';

const day = Number(process.argv[2]);
const lang = (process.argv[3] ?? 'es') as Lang;
const d = getDaily(lang, day);
const out = d.prompts.map((p) => ({
	id: p.id,
	text: p.text,
	answers: p.answers
		.map((a) => {
			const r = score(p, a.w);
			return { w: a.w, p: a.p, pts: r.pts, tier: r.tier };
		})
		.sort((a, b) => b.p - a.p)
}));
console.log(JSON.stringify({ day, lang, prompts: out }));
