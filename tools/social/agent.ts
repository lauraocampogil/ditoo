// The planner: writes the coming posts into Notion → Ditoo — Social Studio → Posts.
//   npx tsx tools/social/agent.ts                → next week (Mon–Sun), what GitHub Actions runs on Sundays
//   npx tsx tools/social/agent.ts 2026-12-21 7   → from a date, N days
// Safe to run again: a post that already exists for the same account + time is skipped.
// AGENT_STATUS=To review makes you approve each post by hand (default Approved = fully automatic).
// @ts-expect-error plain JS module
import { createPost, P, queryPosts, read } from './notion.mjs';
import { planRange } from './plan';

const STATUS = process.env.AGENT_STATUS || 'Approved';
const DAY = 86_400_000;
const today = new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const wd = new Date(today + 'T12:00:00Z').getUTCDay();
const nextMonday = addDays(today, (8 - wd) % 7 || 7);
const start = process.env.AGENT_START_TODAY ? today : nextMonday;
const [from = start, days = process.env.AGENT_START_TODAY ? String((8 - wd) % 7 + 7) : '7'] = process.argv.slice(2);

const rows = planRange(from, Number(days));
const existing = await queryPosts({
	and: [
		{ property: 'Publish at', date: { on_or_after: new Date(from + 'T00:00:00Z').toISOString() } },
		{ property: 'Publish at', date: { before: new Date(addDays(from, Number(days) + 1) + 'T00:00:00Z').toISOString() } }
	]
});
const have = new Set(existing.map((p: any) => `${read.select(p.properties.Account)}|${new Date(read.date(p.properties['Publish at'])).toISOString()}`));

let made = 0;
for (const r of rows) {
	if (have.has(`${r.account}|${new Date(r.at).toISOString()}`)) continue;
	await createPost({
		Post: P.title(r.title),
		Status: P.status(STATUS),
		Account: P.select(r.account),
		Template: P.select(r.template),
		Platforms: P.multi(['TikTok']),
		'Publish at': P.date(r.at),
		Caption: P.text(r.caption),
		Hashtags: P.text(r.hashtags),
		'Fields (JSON)': P.text(JSON.stringify(r.fields)),
		'Texto TikTok (copiar)': P.text(`${r.caption}\n\n${r.hashtags}`)
	});
	made++;
}
console.log(`✓ ${made} posts created in Notion (${from} +${days} days, status ${STATUS})`);
