<script lang="ts">
	import { loadKnownWords } from '../../lib/game/known';
	import { onMount, tick } from 'svelte';
	import PageShell from '../../lib/components/PageShell.svelte';
	import Companion from '../../lib/components/Companion.svelte';
	import { t, detectLang } from '../../lib/i18n';
	import { load } from '../../lib/game/storage';
	import { suggest, plausible } from '../../lib/game/scoring';
	import { aiCheck } from '../../lib/supabase';
	import { Room, ROUNDS, TIME, randomCode } from '../../lib/group/room.svelte';
	import type { Lang } from '../../lib/game/types';
	import { track } from '../../lib/analytics';

	const NAME = 'ditoo:name';
	let lang = $state<Lang>('es');
	let name = $state('');
	let code = $state('');
	let invited = $state(false);
	let room = $state<Room | null>(null);
	let local = false;
	let word = $state('');
	let hint = $state<string | null>(null);
	let msg = $state('');
	let copied = $state(false);
	let now = $state(Date.now());
	let inputEl: HTMLInputElement | undefined = $state();

	const s = $derived(room?.state ?? null);
	const r = $derived(s?.round ?? null);
	const me = $derived(room?.me.id ?? '');
	const myTurn = $derived(!!r && s?.phase === 'ask' && r.active.includes(me) && !r.answered.includes(me));
	const left = $derived(room ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : 0);
	const ranking = $derived(s ? [...s.players].sort((a, b) => (s.scores[b.id] ?? 0) - (s.scores[a.id] ?? 0)) : []);
	const nameOf = (id: string) => s?.players.find((p) => p.id === id)?.name ?? '?';

	onMount(() => {
		setTimeout(loadKnownWords, 300);
		const saved = load();
		lang = saved.lang ?? detectLang();
		document.documentElement.lang = lang;
		name = localStorage.getItem(NAME) ?? '';
		const q = new URLSearchParams(location.search);
		code = (q.get('sala') ?? '').toUpperCase();
		invited = code.length === 4;
		local = q.has('local');
		// Back after a refresh: go straight into the same room as the same player
		const back = invited ? Room.saved(code) : null;
		if (back && name.trim()) enter(back.host, code);
		const id = setInterval(() => (now = Date.now()), 250);
		return () => {
			clearInterval(id);
			room?.leave();
		};
	});

	function enter(host: boolean, again?: string) {
		if (!name.trim()) return;
		localStorage.setItem(NAME, name.trim());
		const c = again ?? (host ? randomCode() : code.trim().toUpperCase());
		if (c.length !== 4) return;
		if (!again) track(host ? 'group_created' : 'group_joined', { lang });
		code = c;
		const url = new URL(location.href);
		url.searchParams.set('sala', c);
		history.replaceState(null, '', url);
		room = new Room({ code: c, host, name: name.trim(), companion: load().companion, lang, local });
	}

	async function send() {
		if (!room || !word.trim()) return;
		msg = '';
		hint = null;
		const c = room.check(word);
		if (c === 'banned') {
			msg = t(lang, 'banned', { w: word.trim() });
			return;
		}
		if (c === 'unknown') {
			const p = room.prompt();
			hint = p ? suggest(p, word) : null;
			if (hint) return;
			// Not in the lists: the AI check decides (usually already asked while typing)
			const asked = word.trim();
			const v = p ? await early(p.text, asked) : { ok: null };
			if (room.prompt() !== p || word.trim() !== asked) return;
			if (!v.ok && !(v.ok === null && plausible(asked))) {
				if (v.ok === null) checks.delete(`${p?.text}|${asked.toLowerCase()}`);
				msg = t(lang, 'unknownWord', { w: asked });
				return;
			}
		}
		room.answer(word.trim());
		word = '';
	}

	/** AI verdicts asked while the player types, so sending feels instant. */
	const checks = new Map<string, Promise<{ ok: boolean | null; canonical?: string }>>();
	let typing: ReturnType<typeof setTimeout> | undefined;
	function early(text: string, w: string) {
		const k = `${text}|${w.toLowerCase()}`;
		if (!checks.has(k)) checks.set(k, aiCheck(text, w, lang));
		return checks.get(k)!;
	}
	function onType() {
		msg = '';
		hint = null;
		clearTimeout(typing);
		const w = word.trim();
		if (!room || w.length < 3) return;
		typing = setTimeout(() => {
			const p = room?.prompt();
			if (!p || word.trim() !== w || room?.check(w) !== 'unknown' || suggest(p, w)) return;
			early(p.text, w);
		}, 450);
	}

	function useHint() {
		if (!hint) return;
		word = hint;
		hint = null;
		send();
	}

	async function copyLink() {
		const url = new URL(location.href);
		url.searchParams.set('sala', code);
		try {
			await navigator.clipboard.writeText(url.toString());
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* clipboard blocked */
		}
	}

	$effect(() => {
		if (myTurn) tick().then(() => inputEl?.focus());
	});
	$effect(() => {
		if (room?.error) {
			msg = room.error === 'banned' ? t(lang, 'banned', { w: '' }) : t(lang, 'unknownWord', { w: '' });
			room.error = '';
		}
	});
</script>

<svelte:head><title>{t(lang, 'g.title')} · Ditoo</title></svelte:head>

<PageShell {lang} eyebrow={t(lang, 'g.eyebrow')} title={t(lang, 'g.title')} sub={s ? '' : t(lang, 'g.sub')}>
	{#if !room}
		<section class="card">
			<label class="lbl" for="nm">{t(lang, 'g.name')}</label>
			<input id="nm" class="text" bind:value={name} maxlength="16" placeholder={t(lang, 'g.namePh')} />
			{#if invited}
				<p class="invite">{t(lang, 'g.invited', { code })}</p>
				<button class="btn" onclick={() => enter(false)} disabled={!name.trim()}>{t(lang, 'g.join')}</button>
			{:else}
				<button class="btn wide" onclick={() => enter(true)} disabled={!name.trim()}>{t(lang, 'g.create')}</button>
				<p class="or">{t(lang, 'g.orCode')}</p>
				<form class="join" onsubmit={(e) => { e.preventDefault(); enter(false); }}>
					<input class="text code" bind:value={code} maxlength="4" placeholder={t(lang, 'g.codePh')} autocapitalize="characters" />
					<button class="btn soft" type="submit" disabled={!name.trim() || code.trim().length !== 4}>{t(lang, 'g.join')}</button>
				</form>
			{/if}
		</section>
	{:else if room.full}
		<section class="card"><h2>{t(lang, 'g.full')}</h2></section>
	{:else if room.hostLeft}
		<section class="card"><h2>{t(lang, 'g.hostLeft')}</h2><button class="btn" onclick={() => location.reload()}>{t(lang, 'g.create')}</button></section>
	{:else if !s}
		<section class="card"><h2>{t(lang, 'g.room', { code })}</h2><p>{t(lang, 'g.waitHost')}</p></section>
	{:else}
		<!-- room header -->
		<section class="card roomhead">
			<div>
				<p class="tiny">{t(lang, 'g.room', { code })}</p>
				{#if r && s.phase !== 'lobby' && s.phase !== 'end'}
					<p class="tiny">{t(lang, 'g.round', { n: r.n, t: ROUNDS })} · {t(lang, 'g.attempt', { n: r.attempt })}</p>
				{/if}
			</div>
			{#if s.phase === 'ask'}
				<span class="secs" class:low={left <= 5}>
					<b>{left}</b>
				</span>
			{:else if s.phase === 'lobby'}
				<button class="btn soft small" onclick={copyLink}>{copied ? t(lang, 'g.copied') : t(lang, 'g.shareRoom')}</button>
			{/if}
		</section>

		{#if s.phase === 'ask' && r}
			<section class="card ask">
				<span class="kind" class:ecl={r.type === 'eclipse'}>{t(lang, r.type === 'eco' ? 'g.eco' : 'g.eclipse')}</span>
				<h2 class="q">{r.text}</h2>
				{#if r.banned.length}<p class="note">{t(lang, 'g.banned', { w: r.banned.join(', ') })}</p>{/if}
				{#if myTurn}
					<form class="field" onsubmit={(e) => { e.preventDefault(); send(); }}>
						<input bind:this={inputEl} bind:value={word} oninput={onType} placeholder={t(lang, 'placeholder')} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" />
						<button class="btn" type="submit">{t(lang, 'g.send')}</button>
					</form>
					{#if hint}<button class="sugg" onclick={useHint}>{t(lang, 'didYouMean')} <b>{hint}</b>?</button>{/if}
					{#if msg}<p class="err">{msg}</p>{/if}
				{:else if r.active.includes(me)}
					<p class="wait">{t(lang, 'g.waitingYou')}</p>
				{:else}
					<p class="wait">{t(lang, 'g.notYou')}</p>
				{/if}
			</section>
		{/if}

		{#if s.phase === 'reveal' && s.reveal && r}
			<section class="card">
				<span class="kind" class:ecl={r.type === 'eclipse'}>{t(lang, r.type === 'eco' ? 'g.eco' : 'g.eclipse')}</span>
				<h2 class="q">{r.text}</h2>
				<p class="outcome">{t(lang, `g.${s.reveal.outcome}`)}</p>
				<ul class="answers">
					{#each s.players as p (p.id)}
						{#if r.active.includes(p.id) || s.reveal.answers[p.id]}
							<li>
								<Companion id={p.companion} size={30} />
								<span class="nm">{p.name}</span>
								<span class="w">{s.reveal.hits[p.id] ?? t(lang, 'g.noAnswer')}</span>
								{#if s.reveal.gained[p.id]}<b class="plus">{t(lang, 'g.pts', { n: s.reveal.gained[p.id] })}</b>{/if}
							</li>
						{/if}
					{/each}
				</ul>
				{#if room.isHost}<button class="btn" onclick={() => room?.continue()}>{t(lang, 'g.next')} →</button>{/if}
			</section>
		{/if}

		{#if s.phase === 'end'}
			<section class="card">
				<p class="tiny">{t(lang, 'g.final')}</p>
				<ol class="rank">
					{#each ranking as p, k (p.id)}
						<li class:me={p.id === me}><span class="pos">{k + 1}</span><Companion id={p.companion} size={36} /><span class="nm">{p.name}</span><b>{s.scores[p.id] ?? 0}</b></li>
					{/each}
				</ol>
				{#if room.isHost}<button class="btn" onclick={() => room?.again()}>{t(lang, 'g.again')}</button>{/if}
			</section>
		{/if}

		<!-- who is here, and who already answered -->
		{#if s.phase !== 'end'}
			<h3 class="sect">{t(lang, 'g.players', { n: s.players.length })}</h3>
			<ul class="players">
				{#each s.players as p (p.id)}
					{@const done = r?.answered.includes(p.id)}
					{@const playing = s.phase === 'ask' && r?.active.includes(p.id)}
					<li class:done class:me={p.id === me}>
						<Companion id={p.companion} size={38} />
						<span class="nm">{p.name}{#if p.host} <em>· {t(lang, 'g.host')}</em>{/if}</span>
						{#if s.phase === 'ask'}
							<span class="st">{done ? '✓ ' + t(lang, 'g.answered') : playing ? t(lang, 'g.thinking') : ''}</span>
						{:else}
							<b>{s.scores[p.id] ?? 0}</b>
						{/if}
					</li>
				{/each}
			</ul>
			{#if s.phase === 'lobby'}
				{#if room.isHost}
					<button class="btn" onclick={() => room?.start()} disabled={s.players.length < 2}>{t(lang, 'g.start')}</button>
					{#if s.players.length < 2}<p class="note">{t(lang, 'g.needTwo')}</p>{/if}
				{:else}
					<p class="note">{t(lang, 'g.waitHost')}</p>
				{/if}
			{/if}
		{/if}
	{/if}
</PageShell>

<style>
	.lbl { display: block; margin-bottom: 6px; font-size: 16px; color: #8a6f8f; }
	.join { display: flex; align-items: stretch; gap: 8px; margin-top: 8px; }
	.join .text, .join .btn { height: 54px; margin: 0; box-sizing: border-box; }
	.join .btn { padding-top: 0; padding-bottom: 0; }
	.wide { width: 100%; margin-top: 16px; }
	.or { margin: 18px 0 0; font-size: 15px; color: #6e5d74; }
	.invite { margin: 14px 0; font-size: 19px; }
	.code { width: 110px !important; text-align: center; letter-spacing: 0.2em; text-transform: uppercase; }
	.roomhead { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px !important; }
	.tiny { margin: 0 !important; font-size: 14px !important; letter-spacing: 0.1em; color: #8a6f8f !important; }
	.small { margin-top: 0 !important; padding: 10px 16px !important; font-size: 14px !important; }
	.kind { font-size: 13px; letter-spacing: 0.12em; color: #c9953a; }
	.kind.ecl { color: #c4637a; }
	.q { margin-top: 6px !important; font-size: 30px !important; }
	.field { display: flex; align-items: center; gap: 10px; margin-top: 14px; border-bottom: 2px solid #3f3347; }
	.field input { flex: 1; min-width: 0; height: 48px; border: 0; background: transparent; color: #3f3347; font: 400 22px 'Patrick Hand', sans-serif; outline: none; }
	.field :global(.btn) { margin: 0 0 6px; padding: 10px 18px; }
	.sugg { margin-top: 12px; padding: 8px 16px; border: 2px dashed #3f3347; border-radius: 999px; background: #fff3e8; color: #3f3347; font: 400 18px 'Patrick Hand', sans-serif; cursor: pointer; }
	.sugg b { font-weight: 400; text-decoration: underline; }
	.err { color: #c4637a !important; }
	.wait { font-size: 19px !important; }
	.outcome { font-size: 22px !important; color: #3f3347 !important; }
	.answers, .players, .rank { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 6px; }
	.answers li, .players li, .rank li { display: grid; grid-template-columns: 40px 1fr auto auto; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 14px; background: rgba(255, 250, 246, 0.75); font-size: 18px; }
	.answers li { grid-template-columns: 34px 1fr auto auto; }
	.answers .w { font-size: 20px; }
	.plus { color: #c9953a; font-weight: 400; }
	.players li.done { background: #eaf5e2; }
	.players li.me, .rank li.me { outline: 2px solid #3f3347; }
	.players em { font-style: normal; font-size: 14px; color: #8a6f8f; }
	.players .st { font-size: 15px; color: #8a6f8f; }
	.players li.done .st { color: #4f8a3c; }
	.players b, .rank b { font-weight: 400; font-size: 20px; }
	.rank li { grid-template-columns: 28px 44px 1fr auto; }
	.pos { font-size: 22px; color: #8a6f8f; }
	.secs { position: relative; min-width: 44px; display: grid; place-items: center; }
	.secs b { font-size: 32px; font-weight: 400; line-height: 1; }
	.secs.low b { color: #e8738a; }
</style>
