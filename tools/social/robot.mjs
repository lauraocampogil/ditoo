// The robot: Notion (Approved) → renders the carousel from the real game → uploads to Postiz → schedules on TikTok → Notion (Scheduled).
//   npx tsx tools/social/robot.mjs            → posts due in the next 36 h (GitHub Actions runs it twice a day)
//   npx tsx tools/social/robot.mjs --preview  → renders tomorrow's plan into marketing/robot, nothing is posted
// Needs the built site served on http://localhost:4173 (the workflow starts `vite preview`).
// Env: NOTION_TOKEN, POSTIZ_URL, POSTIZ_API_KEY,
//      POSTIZ_CHANNELS (optional JSON {"playditoo":{"tiktok":"id"},"ditoo.diario":{"tiktok":"id"}} — otherwise matched by account name)
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { P, queryPosts, read, updatePost, nextClip, markClipUsed } from './notion.mjs';
import { dayFor } from './plan.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const preview = process.argv.includes('--preview');
const dry = preview || process.argv.includes('--dry');
const HORIZON_H = Number(process.env.ROBOT_HORIZON_HOURS ?? 36);
const BUDGET = Number(process.env.POSTIZ_BUDGET ?? 25); // Postiz public API: 30 requests / hour
const out = join(root, 'marketing', 'robot');
mkdirSync(out, { recursive: true });

// ---------- Postiz ----------
const raw = (process.env.POSTIZ_URL ?? '').replace(/\/$/, '');
const API = raw.includes('api.postiz.com') ? `${raw.replace(/\/public\/v1$/, '')}/public/v1` : `${raw.replace(/\/api\/public\/v1$/, '')}/api/public/v1`;
let spent = 0;
async function postiz(path, init = {}) {
	if (spent >= BUDGET) throw Object.assign(new Error('budget'), { budget: true });
	spent++;
	const res = await fetch(API + path, { ...init, headers: { authorization: process.env.POSTIZ_API_KEY, ...(init.headers ?? {}) } });
	const text = await res.text();
	if (!res.ok) throw new Error(`Postiz ${path} ${res.status}: ${text.slice(0, 300)}`);
	return text ? JSON.parse(text) : {};
}
async function upload(file) {
	const form = new FormData();
	form.append('file', new Blob([readFileSync(file)], { type: file.endsWith('.mp4') ? 'video/mp4' : 'image/png' }), basename(file));
	const r = await postiz('/upload', { method: 'POST', body: form });
	return { id: r.id, path: r.path };
}
const ACCOUNTS = ['playditoo', 'ditoo.diario', 'mar.juega'];
async function channels() {
	if (process.env.POSTIZ_CHANNELS) return JSON.parse(process.env.POSTIZ_CHANNELS);
	const list = await postiz('/integrations');
	const map = {};
	for (const i of Array.isArray(list) ? list : list.integrations ?? []) {
		if (i.disabled) continue;
		const who = `${i.profile ?? ''} ${i.name ?? ''}`.toLowerCase().replace(/^@/, '');
		const acc = ACCOUNTS.find((a) => who.split(/\s+/).some((w) => w.replace(/^@/, '') === a));
		const kind = String(i.identifier ?? i.providerIdentifier ?? '');
		if (acc && kind.startsWith('tiktok')) (map[acc] ??= {}).tiktok = i.id;
		if (acc && kind.startsWith('instagram')) (map[acc] ??= {}).instagram = { id: i.id, identifier: kind };
		if (acc && kind.startsWith('youtube')) (map[acc] ??= {}).youtube = i.id;
	}
	return map;
}

// ---------- render ----------
function render(template, fields, base) {
	const dir = join(out, base);
	if (existsSync(dir)) rmSync(dir, { recursive: true });
	const res = execFileSync('python3', [join(root, 'tools/social/render.py'), template, JSON.stringify(fields), dir], { cwd: root, encoding: 'utf8', maxBuffer: 1e7 });
	return JSON.parse(res.trim().split('\n').pop());
}
// TikTok fallback when photo posts are refused: the same slides as a video (3 s each)
function slideshow(pngs, file) {
	const list = file.replace(/\.mp4$/, '.txt');
	writeFileSync(list, pngs.map((p) => `file '${p}'\nduration 3\n`).join('') + `file '${pngs.at(-1)}'\n`);
	execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-movflags', '+faststart', file]);
	return file;
}

// ---------- run ----------
const now = Date.now();
const fromNotion = (page) => {
	const p = page.properties;
	return {
		id: page.id, title: read.text(p.Post), account: read.select(p.Account), template: read.select(p.Template), at: read.date(p['Publish at']),
		platforms: read.multi(p.Platforms), caption: [read.text(p.Caption), read.text(p.Hashtags)].filter(Boolean).join('\n\n'),
		fields: JSON.parse(read.text(p['Fields (JSON)']) || '{}'), postizId: read.text(p['Postiz ID'])
	};
};
async function fromPlan() {
	const { planRange } = await import('./plan.ts');
	const day = process.env.PREVIEW_DATE || new Date(now + 864e5).toISOString().slice(0, 10);
	return planRange(day, 1).map((r) => ({ id: null, title: r.title, account: r.account, template: r.template, at: r.at, platforms: ['TikTok'], caption: `${r.caption}\n\n${r.hashtags}`, fields: r.fields }));
}
const due = preview ? await fromPlan() : (await queryPosts({
	and: [
		{ property: 'Status', status: { equals: 'Approved' } },
		{ property: 'Publish at', date: { on_or_before: new Date(now + HORIZON_H * 3600_000).toISOString() } },
		{ property: 'Publish at', date: { on_or_after: new Date(now - 30 * 60_000).toISOString() } }
	]
})).map(fromNotion).sort((a, b) => a.at.localeCompare(b.at));
console.log(`${due.length} ${preview ? 'preview' : 'approved'} posts due`);
if (!due.length) process.exit(0);

const chans = dry ? {} : await channels();
if (!dry) console.log('Postiz channels:', JSON.stringify(chans));
let scheduled = 0;

for (const post of due) {
	try {
		if (post.postizId) continue;
		const base = `${post.at.slice(0, 10)}_${post.account}_${post.template}`;
		let template = post.template, fields = post.fields, clip = null;
		if (template === 'clip') {
			// Laura's next unused photo / video from Notion → Clips; none left → a gameplay video instead
			clip = dry ? null : await nextClip();
			if (clip) {
				const ext = (/\.(\w+)(?:\?|$)/.exec(clip.name)?.[1] ?? /\.(\w+)\?/.exec(clip.url)?.[1] ?? 'jpg').toLowerCase();
				const file = join(out, `${base}_clip.${ext}`);
				writeFileSync(file, Buffer.from(await (await fetch(clip.url)).arrayBuffer()));
				fields = { ...fields, file, lugar: clip.lugar, text: clip.text };
			} else {
				template = 'partida';
				fields = { day: Math.max(1, dayFor(post.at.slice(0, 10)) - 2), hook: fields.hook ?? 0 };
				console.log('  no unused clip in Notion → gameplay video instead');
			}
		}
		const pngs = render(template, fields, base);
		// some templates write their own hook (the rarest answer of the day) → it becomes the first line
		const hookFile = join(out, base, 'caption.txt');
		if (existsSync(hookFile)) post.caption = readFileSync(hookFile, 'utf8') + '\n\n' + post.caption.split('\n\n').slice(1).join('\n\n');
		console.log(`✓ rendered ${base} as ${template} (${pngs.length} file${pngs.length > 1 ? 's' : ''})`);
		if (dry) continue;

		const c = chans[post.account] ?? {};
		if (!c.tiktok) throw new Error(`No TikTok channel for @${post.account} in Postiz (connect it in Postiz → Add channel → TikTok)`);
		const media = await Promise.all(pngs.map(upload));
		const tiktok = (m) => ({
			integration: { id: c.tiktok },
			value: [{ content: post.caption, image: m }],
			settings: {
				__type: 'tiktok', title: post.caption.split('\n')[0].slice(0, 90), privacy_level: 'PUBLIC_TO_EVERYONE',
				duet: true, stitch: true, comment: true, autoAddMusic: 'yes', brand_content_toggle: false, brand_organic_toggle: false,
				video_made_with_ai: false, content_posting_method: process.env.POSTIZ_TIKTOK_METHOD || 'UPLOAD' // UPLOAD = draft in the TikTok inbox: pick a trending sound and publish
			}
		});
		const send = (items) => postiz('/posts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'schedule', date: new Date(post.at).toISOString(), shortLink: false, tags: [], posts: items }) });
		let res;
		try {
			res = await send([tiktok(media)]); // photo carousel or video
		} catch (e) {
			if (e.budget || pngs[0].endsWith('.mp4')) throw e;
			console.warn(`  photo post refused (${e.message.slice(0, 120)}) → sending it as a slideshow video`);
			const video = await upload(slideshow(pngs, join(out, `${base}.mp4`)));
			res = await send([tiktok([video])]);
		}
		// Volume: the same piece also goes to Instagram and (videos) YouTube Shorts when this account has them in Postiz
		const extra = [];
		if (c.instagram) extra.push({ integration: { id: c.instagram.id }, value: [{ content: post.caption, image: media }], settings: { __type: c.instagram.identifier, post_type: 'post', collaborators: [] } });
		if (c.youtube && pngs[0].endsWith('.mp4')) extra.push({ integration: { id: c.youtube }, value: [{ content: post.caption, image: media }], settings: { __type: 'youtube', title: post.caption.split('\n')[0].slice(0, 90) + ' #shorts', type: 'public', tags: [] } });
		if (extra.length) {
			try { await send(extra); } catch (e) { if (e.budget) throw e; console.warn(`  Instagram/YouTube copy failed: ${e.message.slice(0, 160)}`); }
		}
		const ids = (Array.isArray(res) ? res : [res]).map((x) => x.postId ?? x.id ?? x.group).filter(Boolean).join(', ');
		await updatePost(post.id, { Status: P.status('Scheduled'), 'Postiz ID': P.text(ids || 'scheduled'), Preview: P.url(media[0]?.path), Error: P.text('') });
		if (clip) await markClipUsed(clip.id).catch(() => {});
		scheduled++;
		console.log(`→ scheduled ${base} for ${post.at} on @${post.account}`);
	} catch (e) {
		if (e.budget) { console.log('Postiz hourly limit reached — the rest goes in the next run'); break; }
		console.error(`✗ ${post.title}: ${e.message}`);
		if (!dry && post.id) await updatePost(post.id, { Status: P.status('Error'), Error: P.text(e.message.slice(0, 1500)) }).catch(() => {});
	}
}
console.log(`Done: ${scheduled} scheduled · ${spent} Postiz requests`);
