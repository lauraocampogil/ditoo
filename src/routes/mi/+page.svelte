<script lang="ts">
	import { buddy } from '../../lib/sound';
	import { onMount } from 'svelte';
	import type { Session } from '@supabase/supabase-js';
	import PageShell from '../../lib/components/PageShell.svelte';
	import Companion from '../../lib/components/Companion.svelte';
	import Settings from '../../lib/components/Settings.svelte';
	import { t, detectLang } from '../../lib/i18n';
	import { load, save, stats, type Saved } from '../../lib/game/storage';
	import { dayNumber } from '../../lib/game/daily';
	import { rankOf } from '../../lib/game/scoring';
	import { COMPANIONS, unlocked } from '../../lib/companions';
	import { PACKS } from '../../lib/data/packs';
	import { supabase, getSession, signInWithGoogle, signOut } from '../../lib/supabase';
	import type { Lang, Result } from '../../lib/game/types';

	let saved = $state<Saved | null>(null);
	let lang = $state<Lang>('es');
	let session = $state<Session | null>(null);
	let name = $state('');

	const st = $derived(saved ? stats(saved, dayNumber()) : { streak: 0, bestStreak: 0, played: 0, bestScore: 0 });
	const sum = (r: Result[]) => r.reduce((s, x) => s + x.pts, 0);
	const fmt = (n: number) => n.toLocaleString(lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES');
	const history = $derived.by(() => {
		if (!saved) return [];
		const days = Object.entries(saved.days).map(([k, r]) => {
			const [l, d] = k.split('-');
			return { key: k, label: t(lang, 'mine.day', { n: d }) + ` · ${l.toUpperCase()}`, total: sum(r), rank: t(lang, `rank.${rankOf(r)}`), order: Number(d) * 10 };
		});
		const packs = Object.entries(saved.packs).map(([k, r]) => {
			const id = k.split('-').slice(1).join('-');
			const p = PACKS.find((x) => x.id === id);
			return { key: k, label: t(lang, 'pack.label', { name: p?.name[lang] ?? id }), total: sum(r), rank: t(lang, `rank.${rankOf(r)}`), order: -1 };
		});
		return [...days.sort((a, b) => b.order - a.order), ...packs];
	});

	onMount(() => {
		saved = load();
		lang = saved.lang ?? detectLang();
		document.documentElement.lang = lang;
		getSession().then(async (s) => {
			session = s;
			if (s) {
				const { data } = await supabase.from('profiles').select('name, companion').eq('id', s.user.id).maybeSingle();
				name = data?.name ?? s.user.email ?? '';
				if (data?.companion && saved && data.companion !== saved.companion && COMPANIONS.some((c) => c.id === data.companion)) {
					saved = { ...saved, companion: data.companion };
					save(saved);
				}
			}
		});
		const { data } = supabase.auth.onAuthStateChange((_e, s) => (session = s));
		return () => data.subscription.unsubscribe();
	});

	async function choose(id: string) {
		buddy(id);
		if (!saved) return;
		saved = { ...saved, companion: id };
		save(saved);
		if (session) await supabase.from('profiles').update({ companion: id }).eq('id', session.user.id);
	}
</script>

<svelte:head><title>{t(lang, 'mine.title')} · Ditoo</title></svelte:head>

<PageShell {lang} eyebrow={t(lang, 'mine.eyebrow')} title={t(lang, 'mine.title')} sub={t(lang, 'mine.sub')}>
	<section class="card">
		{#if session}
			<h2>{t(lang, 'mine.signedAs', { name })}</h2>
			<p>{t(lang, 'mine.googleNote')}</p>
			<button class="btn soft" onclick={() => signOut()}>{t(lang, 'mine.signOut')}</button>
		{:else}
			<h2>{t(lang, 'mine.keep')}</h2>
			<p>{t(lang, 'mine.keepSub')}</p>
			<button class="btn pink" onclick={() => signInWithGoogle()}>{t(lang, 'mine.google')}</button>
			<p class="note">{t(lang, 'mine.googleNote')}</p>
		{/if}
	</section>

	<h3 class="sect">{t(lang, 'mine.device')}</h3>
	<div class="stats">
		<div><span>{t(lang, 'mine.streak')}</span><b>{st.streak}</b></div>
		<div><span>{t(lang, 'mine.bestStreak')}</span><b>{st.bestStreak}</b></div>
		<div><span>{t(lang, 'mine.played')}</span><b>{st.played}</b></div>
		<div><span>{t(lang, 'mine.bestScore')}</span><b>{fmt(st.bestScore * 1000)}</b><small>km</small></div>
	</div>
	<p class="note">{t(lang, 'mine.streakNote')}</p>

	<h3 class="sect">{t(lang, 'mine.history')}</h3>
	{#if history.length}
		<ul class="hist">
			{#each history as h (h.key)}
				<li><span>{h.label}</span><em>{h.rank}</em><b>{fmt(h.total * 1000)} km</b></li>
			{/each}
		</ul>
	{:else}
		<p class="note">{t(lang, 'mine.noHistory')}</p>
	{/if}

	<h3 class="sect">{t(lang, 'mine.buddies')}</h3>
	<p class="note">{t(lang, 'mine.tapToChoose')}</p>
	<div class="buddies">
		{#each COMPANIONS as c}
			{@const open = unlocked(c, st.bestStreak)}
			<button class="buddy" class:chosen={saved?.companion === c.id} disabled={!open} onclick={() => choose(c.id)}>
				<Companion id={c.id} locked={!open} size={58} />
				<b>{c.name[lang]}</b>
				<span>{saved?.companion === c.id ? t(lang, 'mine.chosen') : open ? t(lang, 'mine.earned') : t(lang, 'mine.streakDays', { n: c.streak })}</span>
			</button>
		{/each}
	</div>

	<h3 class="sect">{t(lang, 'set.title').toUpperCase()}</h3>
	<div class="card"><Settings {lang} /></div>
</PageShell>

<style>
	.stats { display: grid; grid-template-columns: repeat(4, 1fr); border: 2px solid #3f3347; border-radius: 18px; overflow: hidden; background: rgba(255, 250, 246, 0.9); }
	.stats div { padding: 14px 12px; border-left: 1.5px dashed rgba(63, 51, 71, 0.3); }
	.stats div:first-child { border-left: 0; }
	.stats span { display: block; font-size: 14px; color: #8a6f8f; }
	.stats b { font-size: 34px; font-weight: 400; }
	.stats small { margin-left: 3px; font-size: 14px; }
	.hist { list-style: none; margin: 0; padding: 0; }
	.hist li { display: grid; grid-template-columns: 1fr auto auto; gap: 14px; align-items: baseline; padding: 11px 0; border-bottom: 1px solid rgba(63, 51, 71, 0.12); font-size: 17px; }
	.hist em { font-style: normal; font-size: 14px; color: #c4637a; }
	.buddies { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; }
	.buddy { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 16px 8px; border: 2px solid rgba(63, 51, 71, 0.18); border-radius: 18px; background: rgba(255, 250, 246, 0.85); color: #3f3347; font: inherit; cursor: pointer; }
	.buddy:disabled { cursor: default; background: rgba(255, 250, 246, 0.45); }
	.buddy.chosen { border-color: #3f3347; background: #fff3e8; }
	.buddy b { font-size: 17px; font-weight: 400; }
	.buddy span { font-size: 13px; color: #8a6f8f; }
	.buddy.chosen span { color: #c4637a; }
	@media (max-width: 560px) {
		.stats { grid-template-columns: repeat(2, 1fr); }
		.stats div:nth-child(3) { border-left: 0; }
		.stats div:nth-child(n + 3) { border-top: 1.5px dashed rgba(63, 51, 71, 0.3); }
	}
</style>
