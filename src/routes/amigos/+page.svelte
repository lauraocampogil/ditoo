<script lang="ts">
	import { onMount } from 'svelte';
	import type { Session } from '@supabase/supabase-js';
	import PageShell from '../../lib/components/PageShell.svelte';
	import Companion from '../../lib/components/Companion.svelte';
	import { t, detectLang } from '../../lib/i18n';
	import { load } from '../../lib/game/storage';
	import { dayNumber } from '../../lib/game/daily';
	import { supabase, getSession, signInWithGoogle } from '../../lib/supabase';
	import type { Lang } from '../../lib/game/types';

	const PENDING = 'ditoo:pending-friend';
	let lang = $state<Lang>('es');
	let session = $state<Session | null>(null);
	let code = $state('');
	let other = $state('');
	let msg = $state('');
	let copied = $state(false);
	let board = $state<{ name: string; companion: string; total: number; is_me: boolean }[]>([]);
	const day = dayNumber();
	const fmt = (n: number) => n.toLocaleString(lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES');

	async function refresh() {
		if (!session) return;
		const { data: p } = await supabase.from('profiles').select('friend_code').eq('id', session.user.id).maybeSingle();
		code = p?.friend_code ?? '';
		const { data } = await supabase.rpc('friends_board', { p_kind: 'daily', p_lang: lang, p_day: day });
		board = data ?? [];
	}

	async function add(c: string) {
		msg = '';
		const { data, error } = await supabase.rpc('add_friend', { code: c });
		msg = error ? t(lang, 'friends.badCode') : t(lang, 'friends.added', { name: String(data) });
		other = '';
		refresh();
	}

	onMount(() => {
		const s = load();
		lang = s.lang ?? detectLang();
		document.documentElement.lang = lang;
		const invited = new URLSearchParams(location.search).get('amigo');
		if (invited) localStorage.setItem(PENDING, invited);
		getSession().then(async (ss) => {
			session = ss;
			if (!ss) return;
			const pending = localStorage.getItem(PENDING);
			if (pending) {
				localStorage.removeItem(PENDING);
				await add(pending);
			}
			refresh();
		});
	});

	async function copyInvite() {
		const url = `${location.origin}${location.pathname}?amigo=${code}`;
		const text = t(lang, 'friends.invite', { code, url });
		try {
			if (navigator.share) await navigator.share({ text });
			else await navigator.clipboard.writeText(text);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* closed */
		}
	}
</script>

<svelte:head><title>{t(lang, 'friends.title')} · Ditoo</title></svelte:head>

<PageShell {lang} eyebrow={t(lang, 'friends.eyebrow')} title={t(lang, 'friends.title')}>
	{#if !session}
		<section class="card">
			<h2>{t(lang, 'friends.bring')}</h2>
			<p>{t(lang, 'friends.bringSub')}</p>
			<button class="btn pink" onclick={() => signInWithGoogle()}>{t(lang, 'mine.google')}</button>
		</section>
	{:else}
		<section class="card">
			<p>{t(lang, 'friends.code')}</p>
			<div class="code">{code || '······'}</div>
			<button class="btn" onclick={copyInvite} disabled={!code}>{copied ? t(lang, 'friends.copied') : t(lang, 'friends.copyLink')}</button>
		</section>
		<section class="card">
			<p>{t(lang, 'friends.add')}</p>
			<form class="add" onsubmit={(e) => { e.preventDefault(); if (other.trim()) add(other); }}>
				<input class="text" bind:value={other} maxlength="6" placeholder="ABC123" autocapitalize="characters" />
				<button class="btn" type="submit">{t(lang, 'friends.addBtn')}</button>
			</form>
			{#if msg}<p class="note">{msg}</p>{/if}
		</section>
		<h3 class="sect">{t(lang, 'friends.today', { n: day })}</h3>
		{#if board.length}
			<ol class="board">
				{#each board as row, k}
					<li class:me={row.is_me}>
						<span class="pos">{k + 1}</span>
						<Companion id={row.companion} size={34} />
						<span class="nm">{row.name}{#if row.is_me} · {t(lang, 'friends.you')}{/if}</span>
						<b>{fmt(row.total * 1000)} km</b>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="note">{t(lang, 'friends.empty')}</p>
		{/if}
	{/if}
</PageShell>

<style>
	.code { margin-top: 6px; font-size: 54px; letter-spacing: 0.2em; }
	.add { display: flex; gap: 10px; align-items: center; margin-top: 8px; }
	.add :global(.btn) { margin-top: 0; }
	.board { list-style: none; margin: 0; padding: 0; }
	.board li { display: grid; grid-template-columns: 28px 40px 1fr auto; gap: 10px; align-items: center; padding: 10px 12px; border-radius: 14px; font-size: 18px; }
	.board li:nth-child(odd) { background: rgba(255, 250, 246, 0.6); }
	.board li.me { background: #fff3e8; outline: 2px solid #3f3347; }
	.pos { font-size: 22px; color: #8a6f8f; }
</style>
