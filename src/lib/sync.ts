import { supabase, getSession } from './supabase';
import type { Lang, Prompt, Result } from './game/types';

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
