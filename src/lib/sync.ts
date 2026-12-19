import { supabase, getSession } from './supabase';
import type { Lang, Prompt, Result } from './game/types';
import type { Saved } from './game/storage';

/** Save a finished game to the player's account (when signed in) and count its answers anonymously. */
export async function syncPlay(kind: string, lang: Lang, day: number, results: Result[]): Promise<void> {
	try {
		const valid = results.filter((r) => r.valid && r.hit);
		if (valid.length) await supabase.rpc('record_answers', { prompt_ids: valid.map((r) => r.promptId), words: valid.map((r) => r.hit as string) });
		const session = await getSession();
		if (!session) return;
		const total = results.reduce((s, r) => s + r.pts, 0);
		await supabase.from('plays').insert({ user_id: session.user.id, kind, lang, day, total, results });
	} catch {
		/* offline: the game is still saved on this device */
	}
}

/** Loads how often real players gave each answer, so rarity follows the players. Silent when offline. */
export async function loadLive(prompts: Prompt[]): Promise<void> {
	try {
		const { data } = await supabase.rpc('answer_totals', { prompt_ids: prompts.map((p) => p.id) });
		if (!data) return;
		for (const p of prompts) {
			const rows = (data as { prompt_id: string; word: string; n: number }[]).filter((r) => r.prompt_id === p.id);
			const n: Record<string, number> = {};
			let total = 0;
			for (const r of rows) {
				n[r.word] = r.n;
				total += r.n;
			}
			p.live = { total, n };
		}
	} catch {
		/* offline: keep our estimates */
	}
}

/**
 * Streak across devices: when signed in, the days played on any device count.
 * Local streak days not yet in the account are uploaded, then the streak is recomputed from all of them.
 */
export async function mergeStreak(s: Saved): Promise<Saved | null> {
	try {
		const session = await getSession();
		if (!session) return null;
		const { data } = await supabase.from('plays').select('day').eq('kind', 'daily').eq('user_id', session.user.id).limit(1000);
		const remote = new Set(((data as { day: number }[] | null) ?? []).map((r) => r.day));
		const local: number[] = [];
		for (let d = s.lastDay - s.streak + 1; s.streak > 0 && d <= s.lastDay; d++) local.push(d);
		// upload the local streak days the account doesn't know yet
		for (const d of local) {
			if (remote.has(d)) continue;
			const key = Object.keys(s.days).find((k) => k.endsWith(`-${d}`));
			const results = key ? s.days[key] : null;
			if (!results) continue;
			const total = results.reduce((a, r) => a + r.pts, 0);
			await supabase.from('plays').insert({ user_id: session.user.id, kind: 'daily', lang: key!.split('-')[0], day: d, total, results });
			remote.add(d);
		}
		const all = new Set([...remote, ...local]);
		const last = Math.max(0, ...all);
		let streak = 0;
		while (all.has(last - streak)) streak++;
		if (last === s.lastDay && streak === s.streak) return null;
		if (last < s.lastDay) return null;
		return { ...s, lastDay: last, streak, best: Math.max(s.best, streak) };
	} catch {
		return null;
	}
}
