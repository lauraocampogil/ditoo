<script lang="ts">
	// Everything under the score on the end screen, Krillion-style: actions, the group game,
	// every answer to every round, the flight log and a way to talk to us.
	import { onMount } from 'svelte';
	import { link } from '../nav';
	import { t } from '../i18n';
	import { supabase } from '../supabase';
	import { NOTICE } from '../legal';
	import AdSlot from './AdSlot.svelte';
	import { SHOP_URL, BUSINESS_MAIL } from '../money';
	import { score } from '../game/scoring';
	import { TIER_FILL } from '../game/results';
	import { stats, type Saved } from '../game/storage';
	import { dayNumber } from '../game/daily';
	import type { Daily, Lang, Result, Tier } from '../game/types';
	import { track } from '../analytics';

	let {
		lang,
		daily,
		results,
		saved,
		plus,
		countdown,
		copied,
		onshare,
		oncopy
	}: { lang: Lang; daily: Daily; results: Result[]; saved: Saved; plus: boolean; countdown: string; copied: boolean; onshare: () => void; oncopy: () => void } = $props();

	const TIERS: Tier[] = ['ditoo', 'luna', 'orbita', 'estratosfera', 'nubes', 'tierra'];
	const fmtN = (n: number) => n.toLocaleString(lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES');

	// Every answer of every round, with the points it gives
	const rounds = $derived(
		daily.prompts.map((p, k) => ({
			prompt: p,
			mine: results[k],
			all: p.answers
				.map((a) => {
					const r = score(p, a.w);
					return { w: a.w, pts: r.pts, tier: r.tier };
				})
				.sort((a, b) => b.pts - a.pts || a.w.localeCompare(b.w))
		}))
	);

	let open = $state<number | null>(null);
	let filter = $state<Tier | 'all'>('all');
	let query = $state('');
	const shown = $derived.by(() => {
		if (open == null) return [];
		const q = query.trim().toLowerCase();
		return rounds[open].all.filter((a) => (filter === 'all' || a.tier === filter) && (!q || a.w.toLowerCase().includes(q)));
	});

	// How many other players gave the same answer (real counts, when we have them)
	let counts = $state<Record<string, number> | null>(null);
	onMount(async () => {
		try {
			const { data } = await supabase.rpc('answer_totals', { prompt_ids: daily.prompts.map((p) => p.id) });
			const m: Record<string, number> = {};
			for (const r of (data ?? []) as { prompt_id: string; word: string; n: number }[]) m[`${r.prompt_id}|${r.word}`] = r.n;
			if (data) counts = m;
		} catch {
			/* offline */
		}
	});
	const others = (k: number) => {
		const r = results[k];
		if (!counts || !r?.valid || !r.hit) return null;
		const n = (counts[`${r.promptId}|${r.hit.toLowerCase()}`] ?? 1) - 1;
		return n;
	};

	const st = $derived(stats(saved, dayNumber()));
	const avg = $derived.by(() => {
		const totals = Object.values(saved.days).map((r) => r.reduce((s, x) => s + x.pts, 0));
		return totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0;
	});

	// Feedback
	let idea = $state('');
	let ideaSent = $state(false);
	let rating = $state(0);
	let note = $state('');
	let noteSent = $state(false);
	async function send(kind: 'idea' | 'rating' | 'note', body: string | null, r: number | null) {
		try {
			await supabase.rpc('send_feedback', { kind, body, rating: r, day: daily.number, lang });
			track('feedback_sent', { kind, rating: r, lang });
		} catch {
			/* offline */
		}
	}
</script>

<div class="actions">
	<div class="row2">
		<button class="act pink" onclick={oncopy}>{copied ? t(lang, 'end.copied') : t(lang, 'end.copy')}</button>
		<button class="act dark" onclick={onshare}>{t(lang, 'end.share')}</button>
	</div>
	<a class="act sky" href={link(plus ? '/archivo/' : '/plus/')}>{t(lang, 'end.keep')}</a>
	<div class="small">
		<a class="act dark" href={link('/archivo/')}>{t(lang, 'end.archive')} ⟲</a>
		<a class="act dark" href={link('/temas/')}>{t(lang, 'end.themes')} →</a>
		{#if !plus}<a class="act dark" href={link('/plus/')}>{t(lang, 'end.noads')} ×</a>{/if}
	</div>
</div>

<a class="promo group" href={link('/grupo/')}>
	<span class="tag">{t(lang, 'end.groupTag')}</span>
	<div class="ptext">
		<h3>{t(lang, 'end.groupTitle')}</h3>
		<p>{t(lang, 'end.groupSub')}</p>
	</div>
	<svg class="pballs" viewBox="0 0 120 90" aria-hidden="true">
		<g filter="url(#dt-rough)" stroke="#3f3347" stroke-width="3">
			<path d="M34 10 C 54 10 60 26 58 40 C 56 54 44 62 38 64 L 30 64 C 24 62 12 54 10 40 C 8 26 14 10 34 10 Z" fill="#f6c9a8" />
			<path d="M84 4 C 104 4 110 20 108 34 C 106 48 94 56 88 58 L 80 58 C 74 56 62 48 60 34 C 58 20 64 4 84 4 Z" fill="#f4b6c2" />
			<path d="M34 64 C 30 72 38 78 34 88 M84 58 C 88 68 80 76 86 88" fill="none" stroke-width="2" />
		</g>
	</svg>
	<div class="pfoot"><span>{t(lang, 'end.groupMeta')}</span><span class="act pink">{t(lang, 'end.groupBtn')}</span></div>
</a>

<AdSlot place="end" {lang} />

{#if SHOP_URL}
	<a class="promo shop" href={SHOP_URL} target="_blank" rel="noopener">
		<span class="tag">{t(lang, 'end.shopTag')}</span>
		<div class="ptext"><h3>{t(lang, 'end.shopTitle')}</h3><p>{t(lang, 'end.shopSub')}</p></div>
	</a>
{/if}

<div class="panel">
<h4 class="sect">{t(lang, 'end.catch')} <span>{t(lang, 'end.catchSub')}</span></h4>
<ol class="catch">
	{#each rounds as r, k}
		{@const n = others(k)}
		<li class:open={open === k}>
			<button class="round-row" onclick={() => { open = open === k ? null : k; filter = 'all'; query = ''; }}>
				<span class="num">{k + 1}</span>
				<i class="dot" style="background:{r.mine?.valid ? TIER_FILL[r.mine.tier] : 'transparent'}"></i>
				<span class="body">
					<small>{r.prompt.text}</small>
					<b>{r.mine?.answer ? `“${r.mine.answer}”` : '—'}</b>
					{#if n != null}<em>{n > 0 ? t(lang, 'end.others', { n: fmtN(n) }) : t(lang, 'end.first')}</em>{/if}
				</span>
				<span class="pts" style="color:{r.mine?.valid ? TIER_FILL[r.mine.tier] : 'inherit'}">{r.mine?.pts ?? 0}</span>
				<span class="chev">{open === k ? '−' : '+'}</span>
			</button>
			{#if open === k}
				<div class="all">
					<div class="chips">
						<button class:on={filter === 'all'} onclick={() => (filter = 'all')}>{t(lang, 'end.all')} {r.all.length}</button>
						{#each TIERS as tr}
							{@const c = r.all.filter((a) => a.tier === tr).length}
							{#if c}<button class:on={filter === tr} style="--c:{TIER_FILL[tr]}" onclick={() => (filter = tr)}>{t(lang, `tier.${tr}`)} {c}</button>{/if}
						{/each}
					</div>
					<input class="search" bind:value={query} placeholder={t(lang, 'end.search')} />
					<ul class="list">
						{#each shown as a}
							<li class:me={r.mine?.hit === a.w}><i style="background:{TIER_FILL[a.tier]}"></i><span>{a.w}</span><b style="color:{TIER_FILL[a.tier]}">+{a.pts}</b></li>
						{/each}
					</ul>
					<p class="cnt">{t(lang, 'end.count', { n: shown.length })}</p>
				</div>
			{/if}
		</li>
	{/each}
</ol>

<h4 class="sect">{t(lang, 'end.log')}</h4>
<p class="logline">
	{t(lang, 'end.streak')} <b>{st.streak}</b> · {t(lang, 'end.played')} <b>{st.played}</b> · {t(lang, 'end.avg')} <b>{avg}</b> · {t(lang, 'end.best')} <b>{st.bestScore}</b>
</p>
<p class="logline">{t(lang, 'end.next')} <b class="cd">{countdown}</b></p>

<p class="foot">
	{t(lang, 'end.bug')} <a href="mailto:hello@playditoo.com?subject=Ditoo">{t(lang, 'end.contact')}</a> ·
	<a href="mailto:{BUSINESS_MAIL}?subject=Ditoo%20%C2%B7%20Business">{t(lang, 'end.business')}</a> ·
	<a href={link('/privacidad/')}>{NOTICE[lang].privacy}</a> · <a href={link('/terminos/')}>{NOTICE[lang].terms}</a>
</p>

<form class="fb" onsubmit={(e) => { e.preventDefault(); if (idea.trim()) { send('idea', idea, null); ideaSent = true; idea = ''; } }}>
	<label for="idea">{t(lang, 'end.idea')}</label>
	<div class="line">
		<input id="idea" bind:value={idea} maxlength="300" placeholder={t(lang, 'end.ideaPh')} />
		<button type="submit">{ideaSent ? t(lang, 'end.thanks') : t(lang, 'end.send')}</button>
	</div>
</form>

<div class="fb">
	<p class="lbl">{t(lang, 'end.rate')}</p>
	<div class="stars">
		{#each [1, 2, 3, 4, 5] as v}
			<button class:on={rating === v} onclick={() => { if (!rating) send('rating', null, v); rating = v; }}>{v}</button>
		{/each}
	</div>
	{#if rating}
		<form onsubmit={(e) => { e.preventDefault(); if (note.trim()) { send('note', note, rating); noteSent = true; note = ''; } }}>
			<label for="note">{t(lang, 'end.notes')}</label>
			<div class="line">
				<input id="note" bind:value={note} maxlength="300" placeholder={t(lang, 'end.notesPh')} />
				<button type="submit">{noteSent ? t(lang, 'end.thanks') : t(lang, 'end.send')}</button>
			</div>
		</form>
	{/if}
</div>
</div>

<style>
	.panel { position: relative; z-index: 5; width: 100%; margin-top: 30px; padding: 4px 18px 22px; border-radius: 26px; background: rgba(63, 51, 71, 0.97); color: #f7efd8; box-shadow: 0 12px 30px rgba(20, 21, 47, 0.25); }
	.panel .sect:first-child { margin-top: 18px; }
	.actions { width: 100%; display: grid; gap: 10px; margin-top: 26px; }
	.row2 { display: grid; grid-template-columns: 1fr auto; gap: 10px; }
	.small { display: flex; flex-wrap: wrap; gap: 8px; }
	.act { display: inline-flex; align-items: center; justify-content: center; padding: 14px 20px; border: 2.5px solid #3f3347; border-radius: 999px; font: 400 17px 'Patrick Hand', sans-serif; letter-spacing: 0.1em; text-decoration: none; cursor: pointer; color: #3f3347; background: #fffaf6; box-shadow: 0 5px 0 rgba(20, 21, 47, 0.25); }
	.act:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(20, 21, 47, 0.25); }
	.act.pink { background: #f4b6c2; }
	.act.sky { background: #f6c9a8; font-size: 19px; }
	.act.dark { background: #fffaf6; }
	.small .act { padding: 10px 16px; font-size: 15px; }
	.promo.group { border-width: 3px; background: linear-gradient(135deg, #f4b6c2, #f6c9a8 60%, #fbe3b0); box-shadow: 0 8px 0 rgba(63, 51, 71, 0.25), 0 16px 34px rgba(20, 21, 47, 0.25); }
	.promo.group h3 { font-size: 28px !important; }
	.promo.group .pfoot { border-top-color: rgba(63, 51, 71, 0.4); color: #3f3347; }
	.promo.group .act.pink { background: #3f3347; color: #fff; padding: 12px 22px; font-size: 16px; }
	.promo { display: grid; grid-template-columns: 1fr 96px; gap: 6px 12px; width: 100%; margin-top: 30px; padding: 18px; border: 2.5px solid #3f3347; border-radius: 26px; background: rgba(255, 250, 246, 0.96); color: #3f3347; text-decoration: none; text-align: left; box-shadow: 0 12px 30px rgba(20, 21, 47, 0.18); }
	.tag { grid-column: 1 / -1; justify-self: start; padding: 4px 12px; border: 2px solid #3f3347; border-radius: 999px; background: #f4b6c2; color: #3f3347; font-size: 14px; letter-spacing: 0.12em; }
	.ptext h3 { margin: 4px 0 0; font-size: 26px; font-weight: 400; }
	.ptext p { margin: 6px 0 0; font-size: 16px; color: #6e5d74; }
	.pballs { width: 96px; align-self: center; }
	.pfoot { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; padding-top: 12px; border-top: 1.5px dashed rgba(63, 51, 71, 0.3); font-size: 14px; color: #6e5d74; }
	.pfoot .act { padding: 10px 16px; font-size: 15px; }
	.sect { width: 100%; margin: 34px 0 10px; padding-bottom: 6px; border-bottom: 1px dashed rgba(247, 239, 216, 0.3); font-size: 15px; font-weight: 400; letter-spacing: 0.1em; text-align: left; }
	.sect span { margin-left: 8px; font-size: 13px; opacity: 0.55; letter-spacing: 0.04em; }
	.catch { width: 100%; list-style: none; margin: 0; padding: 0; text-align: left; }
	.catch > li { border-bottom: 1px solid rgba(247, 239, 216, 0.14); }
	.round-row { width: 100%; display: grid; grid-template-columns: 18px 14px 1fr auto 16px; align-items: center; gap: 10px; padding: 14px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
	.num { font-size: 13px; opacity: 0.5; }
	.dot { width: 12px; height: 15px; border-radius: 50% 50% 46% 46%; border: 1.5px solid #f7efd8; }
	.body { display: flex; flex-direction: column; min-width: 0; }
	.body small { font-size: 12px; letter-spacing: 0.06em; opacity: 0.6; text-transform: uppercase; }
	.body b { font-size: 20px; font-weight: 400; overflow-wrap: anywhere; }
	.body em { font-style: normal; font-size: 13px; color: #fff; opacity: 0.85; }
	.pts { font-size: 17px; text-shadow: 0 1px 2px rgba(20, 21, 47, 0.6); }
	.chev { opacity: 0.5; }
	.all { padding: 0 0 16px 28px; }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; }
	.chips button { padding: 6px 12px; border: 2px solid var(--c, rgba(247, 239, 216, 0.6)); border-radius: 999px; background: rgba(20, 21, 47, 0.35); color: #f7efd8; font: 400 14px 'Patrick Hand', sans-serif; cursor: pointer; }
	.chips button.on { background: #fffaf6; color: #3f3347; }
	.search { width: 100%; height: 42px; margin-top: 10px; padding: 0 12px; border: 1.5px solid rgba(247, 239, 216, 0.3); border-radius: 12px; background: rgba(20, 21, 47, 0.5); color: #f7efd8; font: 400 17px 'Patrick Hand', sans-serif; outline: none; }
	.list { max-height: 300px; overflow-y: auto; list-style: none; margin: 10px 0 0; padding: 0 6px 0 0; }
	.list li { display: grid; grid-template-columns: 10px 1fr auto; align-items: center; gap: 10px; padding: 7px 0; font-size: 17px; }
	.list li i { width: 9px; height: 11px; border-radius: 50%; }
	.list li b { font-weight: 400; font-size: 14px; }
	.list li.me span { text-decoration: underline; text-decoration-thickness: 2px; }
	.cnt { margin: 6px 0 0; font-size: 13px; opacity: 0.55; }
	.logline { width: 100%; margin: 4px 0 8px; text-align: left; font-size: 15px; letter-spacing: 0.1em; opacity: 0.85; }
	.logline b { font-weight: 400; color: #fff; }
	.logline .cd { color: #fff; letter-spacing: 0.08em; }
	.foot { width: 100%; margin: 24px 0 0; text-align: left; font-size: 14px; letter-spacing: 0.06em; opacity: 0.7; }
	.foot a { color: inherit; }
	.fb { width: 100%; margin-top: 26px; text-align: left; }
	.fb label, .fb .lbl { display: block; margin: 0 0 8px; font-size: 14px; letter-spacing: 0.1em; opacity: 0.75; }
	.line { display: flex; gap: 10px; align-items: center; border-bottom: 1.5px solid rgba(247, 239, 216, 0.35); }
	.line input { flex: 1; min-width: 0; height: 42px; border: 0; background: none; color: #f7efd8; font: 400 17px 'Patrick Hand', sans-serif; outline: none; }
	.line input::placeholder { color: rgba(247, 239, 216, 0.4); }
	.line button { border: 0; background: none; color: #f7efd8; font: 400 15px 'Patrick Hand', sans-serif; letter-spacing: 0.12em; cursor: pointer; }
	.stars { display: flex; gap: 10px; margin-bottom: 14px; }
	.stars button { width: 46px; height: 46px; border: 2px solid rgba(247, 239, 216, 0.6); border-radius: 50%; background: none; color: #f7efd8; font: 400 18px 'Patrick Hand', sans-serif; cursor: pointer; }
	.stars button.on { border-color: #3f3347; color: #3f3347; background: #f4b6c2; }
</style>
