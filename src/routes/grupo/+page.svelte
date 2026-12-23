<script lang="ts">
	import { loadKnownWords } from '../../lib/game/known';
	import { onMount, tick } from 'svelte';
	import PageShell from '../../lib/components/PageShell.svelte';
	import Companion from '../../lib/components/Companion.svelte';
	import { t, detectLang } from '../../lib/i18n';
	import { load } from '../../lib/game/storage';
	import { suggest, fallbackOk } from '../../lib/game/scoring';
	import { aiCheck, supabase } from '../../lib/supabase';
	import { Room, ROUNDS, randomCode } from '../../lib/group/room.svelte';
	import type { Lang } from '../../lib/game/types';
	import { track } from '../../lib/analytics';

	const NAME = 'ditoo:name';
	let lang = $state<Lang>('es');
	let name = $state('');
	let groupName = $state('');
	let code = $state('');
	let invited = $state(false);
	let inviteName = $state('');
	let room = $state<Room | null>(null);
	let local = false;
	let word = $state('');
	let hint = $state<string | null>(null);
	let msg = $state('');
	let copied = $state('');
	let now = $state(Date.now());
	let inputEl: HTMLInputElement | undefined = $state();
	let nameEl: HTMLInputElement | undefined = $state();
	let openRooms = $state<{ code: string; name: string; players: number }[]>([]);

	const s = $derived(room?.state ?? null);
	const r = $derived(s?.round ?? null);
	const me = $derived(room?.me.id ?? '');
	const myTurn = $derived(!!r && s?.phase === 'ask' && r.active.includes(me) && !r.answered.includes(me));
	const left = $derived(room ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : 0);
	const ranking = $derived(s ? [...s.players].sort((a, b) => (s.scores[b.id] ?? 0) - (s.scores[a.id] ?? 0)) : []);
	const eco = $derived(r?.type === 'eco');
	const title = $derived(s?.name || (s ? t(lang, 'g.untitled', { name: s.players.find((p) => p.host)?.name ?? '' }) : ''));
	const missing = $derived(r && s?.phase === 'ask' ? r.active.filter((id) => !r.answered.includes(id)).length : 0);
	const prevWords = $derived(r?.prev ? Object.entries(r.prev) : []);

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
		else if (invited) roomInfo(code);
		else listOpen();
		const id = setInterval(() => (now = Date.now()), 250);
		const list = setInterval(() => !room && !invited && listOpen(), 10000);
		return () => {
			clearInterval(id);
			clearInterval(list);
			room?.leave();
		};
	});

	async function roomInfo(c: string) {
		const { data } = await supabase.rpc('room_info', { p_code: c });
		inviteName = (data as { name: string }[] | null)?.[0]?.name ?? '';
	}

	async function listOpen() {
		const { data } = await supabase.from('rooms').select('code,name,players').eq('lang', lang).eq('phase', 'lobby').lt('players', 8).order('updated_at', { ascending: false }).limit(8);
		openRooms = (data as typeof openRooms) ?? [];
	}

	function enter(host: boolean, again?: string) {
		if (!name.trim()) {
			nameEl?.focus();
			return;
		}
		localStorage.setItem(NAME, name.trim());
		const c = again ?? (host ? randomCode() : code.trim().toUpperCase());
		if (c.length !== 4) return;
		if (!again) track(host ? 'group_created' : 'group_joined', { lang, named: !!groupName.trim() });
		code = c;
		const url = new URL(location.href);
		url.searchParams.set('sala', c);
		history.replaceState(null, '', url);
		room = new Room({ code: c, host, name: name.trim(), companion: load().companion, lang, local, roomName: groupName });
	}

	function joinOpen(c: string) {
		code = c;
		// no name yet: ask for it first
		if (!name.trim()) {
			nameEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
			setTimeout(() => nameEl?.focus(), 350);
			return;
		}
		enter(false);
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
			if (!v.ok && !(v.ok === null && fallbackOk(asked))) {
				if (v.ok === null) checks.delete(`${p?.text}|${asked.toLowerCase()}`);
				msg = t(lang, 'tryAgain', { w: asked });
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
		if (!checks.has(k)) checks.set(k, aiCheck(text, w, lang, room?.prompt()?.answers.map((a) => a.w) ?? []));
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

	function roomUrl() {
		const url = new URL(location.href);
		url.search = '';
		url.searchParams.set('sala', code);
		return url.toString();
	}

	async function share() {
		const url = roomUrl();
		const text = t(lang, 'g.invitedTo') + ' ' + (title || 'Ditoo');
		if (navigator.share) {
			try {
				await navigator.share({ title: 'Ditoo', text, url });
				track('group_shared', { lang, how: 'share' });
				return;
			} catch {
				/* closed */
			}
		}
		copy(url, 'link');
	}

	async function copy(v: string, what: string) {
		try {
			await navigator.clipboard.writeText(v);
			copied = what;
			setTimeout(() => (copied = ''), 1800);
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

	/** What the bubble over a player shows. */
	function bubble(id: string): { kind: 'think' | 'ready' | 'word' | 'none' | 'out'; text?: string; pts?: number; tone?: string } {
		if (!s || !r) return { kind: 'none' };
		if (s.phase === 'ask') {
			if (!r.active.includes(id)) return { kind: 'out' };
			return r.answered.includes(id) ? { kind: 'ready' } : { kind: 'think' };
		}
		if (s.phase === 'reveal' && s.reveal) {
			const w = s.reveal.hits[id];
			if (!r.active.includes(id) && !w) return { kind: 'out' };
			if (!w) return { kind: 'none', text: t(lang, 'g.noAnswer') };
			const same = Object.values(s.reveal.hits).filter((x) => x === w).length;
			const tone = eco ? (s.reveal.outcome === 'allSame' || same > 1 ? 'match' : 'alone') : same > 1 ? 'clash' : 'unique';
			return { kind: 'word', text: w, pts: s.reveal.gained[id], tone };
		}
		return { kind: 'none' };
	}
</script>

<svelte:head><title>{t(lang, 'g.title')} · Ditoo</title></svelte:head>

{#snippet modes()}
	<div class="modes">
		<div class="mode eco">
			<div class="mini" aria-hidden="true">
				<span class="b"><i>gato</i></span><span class="b"><i>gato</i></span><span class="b"><i>gato</i></span>
			</div>
			<b>{t(lang, 'g.ecoName')}</b>
			<p>{t(lang, 'g.ecoRule')}</p>
		</div>
		<div class="mode ecl">
			<div class="mini" aria-hidden="true">
				<span class="b"><i>gato</i></span><span class="b"><i>lince</i></span><span class="b"><i>puma</i></span>
			</div>
			<b>{t(lang, 'g.eclipseName')}</b>
			<p>{t(lang, 'g.eclipseRule')}</p>
		</div>
	</div>
{/snippet}

{#snippet arena()}
	<div class="arena" class:eco={eco && s?.phase !== 'lobby' && s?.phase !== 'end'} class:ecl={!eco && s?.phase !== 'lobby' && s?.phase !== 'end'}>
		{#each s?.players ?? [] as p (p.id)}
			{@const b = bubble(p.id)}
			<div class="seat" class:me={p.id === me} class:out={b.kind === 'out'}>
				<div class="bub {b.kind} {b.tone ?? ''}">
					{#if b.kind === 'think'}<span class="dots"><i></i><i></i><i></i></span>
					{:else if b.kind === 'ready'}✓ {t(lang, 'g.ready')}
					{:else if b.kind === 'word'}{b.text}{#if b.pts}<em>+{b.pts}</em>{/if}
					{:else if b.kind === 'none' && b.text}<span class="muted">{b.text}</span>
					{/if}
				</div>
				<div class="ava"><Companion id={p.companion} size={52} /></div>
				<span class="who">{p.name}{#if p.host} ★{/if}</span>
				<span class="sc">{s?.scores[p.id] ?? 0}</span>
			</div>
		{/each}
	</div>
{/snippet}

<PageShell {lang} eyebrow={t(lang, 'g.eyebrow')} title={s ? title : t(lang, 'g.title')} compact={!!s && s.phase !== 'lobby'}>
	{#if !room}
		{#if invited}
			<section class="card invite">
				<p class="tiny">{t(lang, 'g.invitedTo')}</p>
				<h2 class="big">{inviteName || t(lang, 'g.room', { code })}</h2>
				{#if inviteName}<p class="tiny">{t(lang, 'g.room', { code })}</p>{/if}
				<label class="lbl" for="nm">{t(lang, 'g.yourName')}</label>
				<input id="nm" class="text" bind:this={nameEl} bind:value={name} maxlength="16" placeholder={t(lang, 'g.namePh')} />
				<button class="btn wide" onclick={() => enter(false)} disabled={!name.trim()}>{t(lang, 'g.join')}</button>
			</section>
		{:else}
			<section class="card">
				<h2>{t(lang, 'g.createTitle')}</h2>
				<label class="lbl" for="gn">{t(lang, 'g.groupName')}</label>
				<input id="gn" class="text" bind:value={groupName} maxlength="24" placeholder={t(lang, 'g.groupNamePh')} />
				<label class="lbl" for="nm">{t(lang, 'g.yourName')}</label>
				<input id="nm" class="text" bind:this={nameEl} bind:value={name} maxlength="16" placeholder={t(lang, 'g.namePh')} />
				<button class="btn wide" onclick={() => enter(true)} disabled={!name.trim()}>{t(lang, 'g.create')}</button>
			</section>
			<h3 class="sect">{t(lang, 'g.openRooms')}</h3>
			{#if openRooms.length}
				<ul class="open">
					{#each openRooms as o (o.code)}
						<li>
							<span class="on"></span>
							<span class="nm">{o.name || o.code}</span>
							<span class="pl">{t(lang, 'g.playersN', { n: o.players })}</span>
							<button class="btn small" onclick={() => joinOpen(o.code)}>{t(lang, 'g.joinOpen')}</button>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="empty">{t(lang, 'g.noOpen')}</p>
			{/if}
			<section class="card how">
				<h3 class="sect in">{t(lang, 'g.howTitle')}</h3>
				<p>{t(lang, 'g.howIntro')}</p>
				{@render modes()}
				<p>{t(lang, 'g.howEnd')}</p>
			</section>
		{/if}
	{:else if room.full}
		<section class="card"><h2>{t(lang, 'g.full')}</h2></section>
	{:else if room.hostLeft}
		<section class="card"><h2>{t(lang, 'g.hostLeft')}</h2><button class="btn" onclick={() => location.replace(location.pathname)}>{t(lang, 'g.create')}</button></section>
	{:else if !s}
		<section class="card"><h2>{t(lang, 'g.room', { code })}</h2><p>{t(lang, 'g.waitHost')}</p></section>
	{:else}
		{#if s.phase === 'lobby'}
			<!-- the room: big code, share, open to everyone -->
			<section class="card lobby">
				<p class="tiny">{t(lang, 'g.codeLabel')}</p>
				<button class="tiles" onclick={() => copy(code, 'code')} aria-label={t(lang, 'g.copyCode')}>
					{#each code.split('') as ch, k (k)}<span>{ch}</span>{/each}
				</button>
				<div class="row">
					<button class="btn pink" onclick={share}>{copied === 'link' ? t(lang, 'g.copied') : t(lang, 'g.share')}</button>
					<button class="btn soft" onclick={() => copy(code, 'code')}>{copied === 'code' ? '✓' : t(lang, 'g.copyCode')}</button>
				</div>
				{#if room.isHost}
					<!-- private or open: two clear choices instead of a switch -->
					<div class="privacy" role="radiogroup">
						<button role="radio" aria-checked={!s.open} class:on={!s.open} onclick={() => room?.setOpen(false)}>
							<span class="pi">🔒</span><b>{t(lang, 'g.private')}</b><small>{t(lang, 'g.privateSub')}</small>
						</button>
						<button role="radio" aria-checked={s.open} class:on={s.open} onclick={() => room?.setOpen(true)}>
							<span class="pi">🌍</span><b>{t(lang, 'g.public')}</b><small>{t(lang, 'g.publicSub')}</small>
						</button>
					</div>
				{:else}
					<p class="tiny vis">{s.open ? '🌍 ' + t(lang, 'g.public') : '🔒 ' + t(lang, 'g.private')}</p>
				{/if}
			</section>
			<h3 class="sect">{t(lang, 'g.players', { n: s.players.length })}</h3>
			{@render arena()}
			{#if room.isHost}
				<button class="btn wide go" onclick={() => room?.start()} disabled={s.players.length < 2}>{t(lang, 'g.start')}</button>
				{#if s.players.length < 2}<p class="note">{t(lang, 'g.needTwo')}</p>{/if}
			{:else}
				<p class="note">{t(lang, 'g.waitHost')}</p>
			{/if}
			<section class="card how">
				<h3 class="sect in">{t(lang, 'g.howTitle')}</h3>
				{@render modes()}
			</section>
		{/if}

		{#if (s.phase === 'ask' || s.phase === 'reveal') && r}
			<!-- one compact bar: round, mode, tries, time -->
			<div class="hud" class:eco class:ecl={!eco}>
				<span class="rd">{r.n}/{ROUNDS}</span>
				<span class="md"><span aria-hidden="true">{eco ? '🔁' : '🌑'}</span> {t(lang, eco ? 'g.ecoName' : 'g.eclipseName')}</span>
				<span class="tries">{#each [1, 2, 3] as k}<i class:on={k <= r.attempt}></i>{/each}</span>
				{#if s.phase === 'ask'}<span class="secs" class:low={left <= 5}>{left}</span>{/if}
			</div>
			<section class="card ask">
				<p class="rule">{t(lang, eco ? 'g.ecoBig' : 'g.eclipseBig')}</p>
				<h2 class="q">{r.text}</h2>
				{#if s.phase === 'ask' && r.attempt > 1 && prevWords.length}
					<div class="prev">
						<p class="tiny">{t(lang, 'g.prevTitle')}</p>
						<div class="chips">
							{#each prevWords as [id, w] (id)}<span class="chip">{w}<small>{s.players.find((p) => p.id === id)?.name ?? ''}</small></span>{/each}
						</div>
						{#if eco}
							<p class="help">{t(lang, 'g.ecoRetry')}</p>
							{#if r.hint}<p class="hintline">💡 {t(lang, 'g.hint', { w: r.hint })}</p>{/if}
						{:else if r.banned.length}
							<p class="help">{t(lang, 'g.eclipseRetry', { w: r.banned.join(', ') })}</p>
						{/if}
					</div>
				{/if}
				{#if s.phase === 'reveal' && s.reveal}
					<p class="outcome">{t(lang, `g.${s.reveal.outcome}`)}</p>
				{/if}
			</section>
			{#if s.phase === 'ask'}
				{#if myTurn}
					<!-- right under the question, so the keyboard never hides it -->
					<div class="dock">
						<form class="field" onsubmit={(e) => { e.preventDefault(); send(); }}>
							<input bind:this={inputEl} bind:value={word} oninput={onType} placeholder={t(lang, 'placeholder')} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" enterkeyhint="send" />
							<button class="btn" type="submit">{t(lang, 'g.send')}</button>
						</form>
						{#if hint}<button class="sugg" onclick={useHint}>{t(lang, 'didYouMean')} <b>{hint}</b>?</button>{/if}
						{#if msg}<p class="err">{msg}</p>{/if}
					</div>
				{:else if r.active.includes(me)}
					<p class="note">{t(lang, 'g.waitingFor', { n: missing })}</p>
				{:else}
					<p class="note">{t(lang, 'g.notYou')}</p>
				{/if}
			{/if}
			{@render arena()}
			{#if s.phase === 'reveal' && room.isHost}
				<button class="btn wide" onclick={() => room?.continue()}>{t(lang, 'g.next')} →</button>
			{/if}
		{/if}

		{#if s.phase === 'end'}
			<section class="card">
				<p class="tiny">{t(lang, 'g.final')}</p>
				<ol class="rank">
					{#each ranking as p, k (p.id)}
						<li class:me={p.id === me} class:first={k === 0}><span class="pos">{k === 0 ? '🏆' : k + 1}</span><Companion id={p.companion} size={40} /><span class="nm">{p.name}</span><b>{s.scores[p.id] ?? 0}</b></li>
					{/each}
				</ol>
				{#if room.isHost}<button class="btn wide" onclick={() => room?.again()}>{t(lang, 'g.again')}</button>{/if}
			</section>
		{/if}
	{/if}
</PageShell>

<style>
	.lbl { display: block; margin: 14px 0 6px; font-size: 16px; color: #8a6f8f; }
	.card h2 + .lbl { margin-top: 10px; }
	.wide { width: 100%; margin-top: 16px; }
	.code { width: 120px !important; text-align: center; letter-spacing: 0.2em; text-transform: uppercase; }
	.tiny { margin: 0 !important; font-size: 13px !important; letter-spacing: 0.12em; color: #8a6f8f !important; }
	.big { margin: 4px 0 6px !important; font-size: 34px !important; line-height: 1.1; }
	.small { margin-top: 0 !important; padding: 9px 16px !important; font-size: 14px !important; }
	.note { margin: 12px 0 0; text-align: center; font-size: 17px; color: #6e5d74; }
	.empty { margin: 8px 0 0; font-size: 16px; color: #6e5d74; }
	.sect.in { margin: 0 0 4px; }

	/* open rooms */
	.open { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
	.open li { display: grid; grid-template-columns: 10px 1fr auto auto; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 16px; background: rgba(255, 250, 246, 0.9); font-size: 18px; }
	.open .on { width: 10px; height: 10px; border-radius: 50%; background: #7cc47a; box-shadow: 0 0 0 4px rgba(124, 196, 122, 0.25); }
	.open .pl { font-size: 14px; color: #8a6f8f; }

	/* how to play */
	.how p { font-size: 16px !important; }
	.modes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
	.mode { padding: 12px; border: 2.5px solid #3f3347; border-radius: 18px; }
	.mode.eco { background: #fbe3b0; }
	.mode.ecl { background: #ddd3f3; }
	.mode b { display: block; margin-top: 8px; font-size: 22px; font-weight: 400; letter-spacing: 0.08em; }
	.mode p { margin-top: 2px !important; font-size: 15px !important; line-height: 1.3 !important; color: #3f3347 !important; }
	.mini { display: flex; justify-content: center; gap: 4px; }
	.mini .b { display: grid; place-items: center; width: 34px; height: 40px; border: 2px solid #3f3347; border-radius: 50% 50% 46% 46%; background: #fff7ee; }
	.mini i { font-style: normal; font-size: 10px; }

	/* lobby */
	.lobby { text-align: center; }
	.tiles { display: flex; justify-content: center; gap: 8px; margin: 10px auto 0; padding: 0; border: 0; background: none; cursor: pointer; }
	.tiles span { display: grid; place-items: center; width: 58px; height: 68px; border: 2.5px solid #3f3347; border-radius: 16px; background: #fff; font-size: 40px; color: #3f3347; box-shadow: 0 4px 0 rgba(63, 51, 71, 0.2); }
	.row { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
	.privacy { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 18px; }
	.privacy button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 12px 8px; border: 2.5px solid rgba(63, 51, 71, 0.25); border-radius: 18px; background: #fff; color: #8a6f8f; font: 400 16px 'Patrick Hand', sans-serif; cursor: pointer; transition: all 0.15s; }
	.privacy button.on { border-color: #3f3347; background: #fbe3b0; color: #3f3347; box-shadow: 0 4px 0 rgba(63, 51, 71, 0.25); transform: translateY(-2px); }
	.privacy button:last-child.on { background: #c9ecc6; }
	.privacy .pi { font-size: 26px; }
	.privacy b { font-weight: 400; font-size: 19px; }
	.privacy small { font-size: 13px; line-height: 1.2; }
	.vis { margin-top: 12px !important; }
	.go { font-size: 20px !important; }

	/* round */
	.hud { position: sticky; top: 0; z-index: 6; display: flex; align-items: center; gap: 10px; margin-top: 4px; padding: 8px 14px; border: 2.5px solid #3f3347; border-radius: 18px; box-shadow: 0 4px 0 rgba(63, 51, 71, 0.2); }
	.hud.eco { background: #f6c75f; }
	.hud.ecl { background: #b7a5ea; }
	.hud .rd { font-size: 17px; letter-spacing: 0.06em; }
	.hud .md { flex: 1; font-size: 19px; letter-spacing: 0.1em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.hud .secs { min-width: 36px; font-size: 28px; }
	.rule { margin: 0 !important; font-size: 15px !important; color: #8a6f8f !important; }
	.tries { display: flex; gap: 5px; }
	.tries i { width: 10px; height: 10px; border: 2px solid #3f3347; border-radius: 50%; }
	.tries i.on { background: #3f3347; }
	.secs { min-width: 44px; font-size: 30px; line-height: 1; text-align: right; color: #3f3347; }
	.secs.low { color: #e8738a; animation: pulse 0.5s ease-in-out infinite alternate; }
	.ask { margin-top: 10px !important; padding: 16px 18px !important; }
	.q { margin-top: 4px !important; font-size: 28px !important; line-height: 1.15; }
	.outcome { margin-top: 10px !important; font-size: 22px !important; color: #3f3347 !important; }
	.prev { margin-top: 14px; padding-top: 12px; border-top: 1.5px dashed rgba(63, 51, 71, 0.3); }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
	.chip { display: inline-flex; flex-direction: column; align-items: center; padding: 6px 12px; border: 2px solid #3f3347; border-radius: 14px; background: #fff; font-size: 19px; line-height: 1.05; }
	.chip small { font-size: 12px; color: #8a6f8f; }
	.help { margin-top: 10px !important; font-size: 16px !important; }
	.hintline { margin-top: 6px !important; padding: 8px 12px; border-radius: 12px; background: #fff3d6; font-size: 17px !important; color: #3f3347 !important; }

	/* the arena: everyone's avatar, with a bubble that shows what they're doing */
	.arena { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 18px 8px; margin-top: 14px; padding: 18px 10px 14px; border-radius: 24px; background: linear-gradient(180deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.25)); }
	.arena.eco { box-shadow: inset 0 0 0 3px rgba(246, 199, 95, 0.7); }
	.arena.ecl { box-shadow: inset 0 0 0 3px rgba(183, 165, 234, 0.8); }
	.seat { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
	.seat.out { opacity: 0.4; }
	.ava { animation: bob 2.6s ease-in-out infinite; }
	.seat:nth-child(2n) .ava { animation-delay: -1.3s; }
	.who { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; color: #3f3347; }
	.seat.me .who { text-decoration: underline; text-underline-offset: 3px; }
	.sc { font-size: 14px; color: #8a6f8f; }
	.bub { position: relative; min-height: 30px; max-width: 100%; display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border: 2px solid transparent; border-radius: 12px; font-size: 16px; line-height: 1.1; text-align: center; word-break: break-word; }
	.bub.word, .bub.ready, .bub.think { border-color: #3f3347; background: #fff; }
	.bub.word, .bub.ready, .bub.think { box-shadow: 0 3px 0 rgba(63, 51, 71, 0.15); }
	.bub.word::after, .bub.ready::after, .bub.think::after { content: ''; position: absolute; left: 50%; bottom: -7px; width: 10px; height: 10px; border-right: 2px solid #3f3347; border-bottom: 2px solid #3f3347; background: inherit; transform: translateX(-50%) rotate(45deg); }
	.bub.ready { background: #dff3d8; color: #2f6b2a; font-size: 14px; }
	.bub.word { animation: pop 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.4); }
	.bub.match { background: #f6c75f; }
	.bub.unique { background: #d9ccff; }
	.bub.clash { background: #ffd3da; text-decoration: line-through; }
	.bub em { font-style: normal; font-size: 13px; color: #8a5a00; }
	.muted { font-size: 13px; color: #8a6f8f; }
	.dots { display: inline-flex; gap: 3px; }
	.dots i { width: 6px; height: 6px; border-radius: 50%; background: #8a6f8f; animation: dot 1s infinite; }
	.dots i:nth-child(2) { animation-delay: 0.15s; }
	.dots i:nth-child(3) { animation-delay: 0.3s; }

	.dock { position: relative; z-index: 5; margin-top: 10px; padding: 12px 16px; border: 2.5px solid #3f3347; border-radius: 22px; background: #fffaf6; box-shadow: 0 10px 24px rgba(63, 51, 71, 0.18); }
	.field { display: flex; align-items: center; gap: 10px; }
	.field input { flex: 1; min-width: 0; height: 48px; border: 0; border-bottom: 2px solid #3f3347; background: transparent; color: #3f3347; font: 400 22px 'Patrick Hand', sans-serif; outline: none; }
	.field :global(.btn) { margin: 0; padding: 10px 18px; }
	.sugg { margin-top: 10px; padding: 8px 16px; border: 2px dashed #3f3347; border-radius: 999px; background: #fff3e8; color: #3f3347; font: 400 18px 'Patrick Hand', sans-serif; cursor: pointer; }
	.sugg b { font-weight: 400; text-decoration: underline; }
	.err { margin: 8px 0 0; color: #c4637a; font-size: 16px; }

	.rank { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 6px; }
	.rank li { display: grid; grid-template-columns: 34px 46px 1fr auto; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 14px; background: rgba(255, 250, 246, 0.75); font-size: 19px; }
	.rank li.first { background: #fbe3b0; }
	.rank li.me { outline: 2px solid #3f3347; }
	.rank b { font-weight: 400; font-size: 22px; }
	.pos { font-size: 22px; color: #8a6f8f; text-align: center; }

	/* phones: players in one row you can scroll, smaller everything, so all fits with the keyboard open */
	@media (max-width: 520px) {
		.q { font-size: 24px !important; }
		.chip { font-size: 17px; padding: 4px 10px; }
		.prev { margin-top: 10px; padding-top: 8px; }
		.help, .hintline { font-size: 15px !important; }
		.arena.eco, .arena.ecl { display: flex; gap: 6px; overflow-x: auto; padding: 14px 8px 10px; scroll-snap-type: x mandatory; }
		.arena.eco .seat, .arena.ecl .seat { flex: 0 0 84px; scroll-snap-align: start; }
		.arena.eco .ava, .arena.ecl .ava { zoom: 0.8; }
		.bub { font-size: 15px; padding: 3px 8px; }
		.tiles span { width: 50px; height: 60px; font-size: 34px; }
		.modes { gap: 8px; }
		.mode { padding: 10px; }
		.mode b { font-size: 19px; }
	}

	@keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
	@keyframes dot { 0%, 100% { opacity: 0.25; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-3px); } }
	@keyframes pop { from { transform: scale(0.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
	@keyframes drop { from { transform: translateY(-14px) scale(0.96); opacity: 0; } to { transform: none; opacity: 1; } }
	@keyframes pulse { to { transform: scale(1.12); } }
</style>
