<script lang="ts">
	import { onMount, tick } from 'svelte';
	import gsap from 'gsap';
	import Spore from '../lib/components/Spore.svelte';
	import { t, detectLang, LANGS } from '../lib/i18n';
	import { getDaily, dayNumber, msToNext } from '../lib/game/daily';
	import { score, rankOf, typeAvg, isBanned } from '../lib/game/scoring';
	import { load, save, finishDay, liveStreak, type Saved } from '../lib/game/storage';
	import { shareText } from '../lib/game/share';
	import type { Daily, Lang, Result, Tier } from '../lib/game/types';

	const K = 6; // px of altitude per point
	const L = 230; // launch height above the bottom of the screen
	const TIME = 25;
	const TIERS: [number, Tier][] = [
		[20, 'nubes'],
		[40, 'estratosfera'],
		[60, 'orbita'],
		[80, 'luna'],
		[100, 'ditoo']
	];
	const LANDMARKS = [
		[420, { es: 'aquí vuelan los aviones', fr: 'ici volent les avions', en: 'planes fly here' }],
		[950, { es: 'se acaba el cielo azul', fr: 'fin du ciel bleu', en: 'the blue sky ends' }],
		[1600, { es: 'la Estación Espacial pasa por aquí', fr: 'la Station spatiale passe ici', en: 'the Space Station passes here' }],
		[2400, { es: 'satélites de GPS', fr: 'satellites GPS', en: 'GPS satellites' }],
		[3300, { es: 'medio camino a la Luna', fr: 'à mi-chemin de la Lune', en: 'halfway to the Moon' }],
		[4200, { es: 'la Luna', fr: 'la Lune', en: 'the Moon' }]
	] as const;
	const STARS = Array.from({ length: 70 }, (_, k) => ({
		x: ((k * 37) % 97) + 1.5,
		y: 500 + ((k * 131) % 4700),
		s: 2 + (k % 3),
		c: ['#ffffff', '#7bf1ff', '#ff9bcb', '#ffc93c'][k % 4],
		d: (k % 5) * 0.4
	}));

	type Phase = 'home' | 'ask' | 'fly' | 'end';
	let saved = $state<Saved>({ lang: null, streak: 0, best: 0, lastDay: 0, days: {}, sound: true });
	let lang = $state<Lang>('es');
	let daily = $state<Daily | null>(null);
	let phase = $state<Phase>('home');
	let i = $state(0);
	let results = $state<Result[]>([]);
	let answer = $state('');
	let err = $state('');
	let time = $state(TIME);
	let sheet = $state<null | 'menu' | 'board' | 'how' | 'lang' | 'unlimited'>(null);
	let revealed = $state(false);
	let shownKm = $state(0);
	let crossed = $state<number[]>([]);
	let copied = $state(false);
	let countdown = $state('');
	let sparks = $state<{ id: number; x: number; c: string }[]>([]);

	let worldEl: HTMLDivElement | undefined = $state();
	let flyEl: HTMLDivElement | undefined = $state();
	let inputEl: HTMLInputElement | undefined = $state();
	let timer: ReturnType<typeof setInterval> | undefined;
	let cam = 0;

	const prompt = $derived(daily ? daily.prompts[Math.min(i, 6)] : null);
	const last = $derived(results[results.length - 1]);
	const total = $derived(results.reduce((s, r) => s + r.pts, 0));
	const before = $derived(phase === 'fly' ? total - (last?.pts ?? 0) : total);
	const base = $derived(before * K);
	const streak = $derived(liveStreak(saved, dayNumber()));
	const playedToday = $derived(daily ? !!saved.days[`${lang}-${daily.number}`] : false);
	const fmt = (n: number) => n.toLocaleString(lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES');

	function setLang(l: Lang) {
		lang = l;
		daily = getDaily(l);
		saved = { ...saved, lang: l };
		save(saved);
		document.documentElement.lang = l;
	}

	onMount(() => {
		saved = load();
		setLang(saved.lang ?? detectLang());
		const tickCd = () => {
			const ms = msToNext();
			const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4), s = Math.floor((ms % 6e4) / 1000);
			countdown = [h, m, s].map((x) => String(x).padStart(2, '0')).join(':');
		};
		tickCd();
		const cd = setInterval(tickCd, 1000);
		return () => clearInterval(cd);
	});

	function moveCam(y: number, duration = 0) {
		if (!worldEl) return;
		cam = y;
		gsap.to(worldEl, { y, duration, ease: 'power2.inOut', overwrite: true });
	}

	async function start() {
		if (!daily) return;
		const key = `${lang}-${daily.number}`;
		if (saved.days[key]) {
			results = saved.days[key];
			phase = 'end';
			moveCam(total * K, 1.2);
			return;
		}
		results = [];
		i = 0;
		shownKm = 0;
		moveCam(0, 0);
		await ask();
	}

	async function ask() {
		phase = 'ask';
		answer = '';
		err = '';
		revealed = false;
		crossed = [];
		time = TIME;
		clearInterval(timer);
		timer = setInterval(() => {
			time -= 1;
			if (time <= 0) submit(true);
		}, 1000);
		await tick();
		if (flyEl) gsap.fromTo(flyEl, { y: 30, opacity: 0, rotation: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'back.out(2)' });
		inputEl?.focus();
	}

	function submit(force = false) {
		if (phase !== 'ask' || !prompt) return;
		if (!force && answer.trim() && isBanned(prompt, answer)) {
			err = t(lang, 'banned', { w: answer.trim() });
			return;
		}
		clearInterval(timer);
		const r = score(prompt, force && answer.trim() && isBanned(prompt, answer) ? '' : answer);
		results = [...results, r];
		phase = 'fly';
		fly(r);
	}

	function fly(r: Result) {
		const from = base;
		const dist = r.pts * K;
		const tl = gsap.timeline({
			onComplete: () => {
				revealed = true;
			}
		});
		const vh = window.innerHeight;
		const lead = Math.min(dist, vh * 0.32);
		if (flyEl) {
			tl.to(flyEl, { y: -lead, duration: 0.7, ease: 'power2.out' }, 0);
			tl.to(flyEl, { y: 0, duration: 1.6, ease: 'power2.inOut' }, 0.7);
			tl.to(flyEl, { y: -16, duration: 0.16, ease: 'power1.out', yoyo: true, repeat: 1 }, 2.3);
			gsap.fromTo(flyEl, { rotation: -8 }, { rotation: 8, duration: 0.28, yoyo: true, repeat: 7, ease: 'sine.inOut', onComplete: () => { if (flyEl) gsap.to(flyEl, { rotation: 0, duration: 0.3 }); } });
		}
		if (worldEl) tl.to(worldEl, { y: from + dist, duration: 2.3, ease: 'power2.inOut', onStart: () => (cam = from + dist) }, 0.15);
		const km = { v: (total - r.pts) * 1000 };
		tl.to(km, { v: total * 1000, duration: 2.3, ease: 'power2.inOut', onUpdate: () => (shownKm = Math.round(km.v)) }, 0.15);
		for (const [p] of TIERS) {
			if (p <= r.pts) tl.call(() => (crossed = [...crossed, p]), [], 0.2 + 2.0 * Math.pow(p / Math.max(r.pts, 1), 0.8));
		}
		let n = 0;
		const sp = setInterval(() => {
			n++;
			const id = Date.now() + n;
			sparks = [...sparks.slice(-14), { id, x: Math.random() * 40 - 20, c: ['#ffc93c', '#ffffff', '#ff9bcb', '#7bf1ff'][n % 4] }];
			if (n > 22) clearInterval(sp);
		}, 90);
	}

	function next() {
		if (!daily) return;
		if (i < 6) {
			i += 1;
			ask();
		} else {
			saved = finishDay(saved, lang, daily.number, results);
			save(saved);
			phase = 'end';
		}
	}

	function home() {
		clearInterval(timer);
		phase = 'home';
		sheet = null;
		moveCam(0, 1.4);
	}

	async function share() {
		if (!daily) return;
		const text = shareText(lang, daily.number, results);
		try {
			if (navigator.share) await navigator.share({ text });
			else {
				await navigator.clipboard.writeText(text);
				copied = true;
				setTimeout(() => (copied = false), 2000);
			}
		} catch {
			/* user closed the share sheet */
		}
	}

	const tierName = (tr: Tier) => t(lang, `tier.${tr}`);
	const rank = $derived(rankOf(results));
	const rankGrad = $derived(
		{ legendario: 'var(--yel)', unico: 'var(--pnk)', raro: 'var(--cya)', comun: 'var(--vio)' }[rank]
	);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (sheet = null)} />

<main class="game">
	<!-- The world: one continuous scene that rises with every answer -->
	<div class="world" bind:this={worldEl} aria-hidden="true">
		{#each STARS as s}
			<span class="star" style="left:{s.x}%; bottom:{s.y}px; width:{s.s}px; height:{s.s}px; background:{s.c}; box-shadow:0 0 8px {s.c}; animation-delay:{s.d}s"></span>
		{/each}
		{#if phase !== 'home'}
			{#each LANDMARKS as [y, txt]}
				<div class="landmark" style="bottom:{y}px">{txt[lang]}</div>
			{/each}
		{/if}
		<div class="moon"></div>
		{#each results as r, k}
			{#if !(phase === 'fly' && k === results.length - 1)}
				{@const y = results.slice(0, k + 1).reduce((s, x) => s + x.pts, 0) * K + L}
				<div class="trail" style="bottom:{y}px; --c:{r.type === 'eco' ? 'var(--eco)' : 'var(--ecl)'}">«{r.answer || '—'}»</div>
			{/if}
		{/each}
		{#if phase === 'ask' || phase === 'fly'}
			{#each TIERS as [p, tr], k}
				<div class="tier" class:hit={phase === 'fly' && revealed && last?.tier === tr} class:crossed={crossed.includes(p)} style="bottom:{base + L + p * K}px; animation-delay:{k * 0.06}s">
					<span>{tierName(tr)} · {p}</span>
				</div>
			{/each}
		{/if}
		<div class="forest"></div>
		<div class="fade"></div>
		{#if phase === 'home'}
			<div class="pad-spore"><Spore size={66} /></div>
		{/if}
	</div>

	<!-- The spore carrying your answer -->
	{#if phase === 'ask' || phase === 'fly'}
		<div class="flyer" bind:this={flyEl}>
			{#if phase === 'fly'}
				{#each sparks as s (s.id)}
					<span class="spark" style="left:calc(50% + {s.x}px); background:{s.c}; box-shadow:0 0 10px {s.c}"></span>
				{/each}
				<div class="word" style="--c:{last?.type === 'eco' ? 'var(--eco)' : 'var(--ecl)'}">«{last?.answer || '…'}»</div>
			{/if}
			<Spore color={prompt?.type === 'eclipse' ? '#ff8fc4' : '#5ef2e0'} />
		</div>
	{/if}

	<!-- HUD -->
	{#if phase === 'ask' || phase === 'fly'}
		<div class="hud">
			<div class="col">
				<div class="badge"><small>{t(lang, 'altitude')}</small><b class="cy">{fmt(phase === 'fly' ? shownKm : total * 1000)} km</b></div>
				<button class="icon" onclick={() => (sheet = 'menu')} aria-label={t(lang, 'menu')}>☰</button>
			</div>
			<div class="mid">
				<div class="dots">
					{#each daily?.prompts ?? [] as p, k}
						<span class="dot" class:now={k === i} style="background:{results[k] ? (p.type === 'eco' ? 'var(--eco)' : 'var(--ecl)') : k === i ? '#fff' : '#1e0c5c'}"></span>
					{/each}
				</div>
				<small>{t(lang, 'question', { n: i + 1 })}</small>
			</div>
			<div class="col right">
				<div class="badge"><small>{t(lang, 'points')}</small><b class="ye">{phase === 'fly' ? before : total}</b></div>
				<button class="icon" onclick={() => (saved = { ...saved, sound: !saved.sound })} aria-label={t(lang, 'sound')}>{saved.sound ? '🔊' : '🔈'}</button>
			</div>
		</div>
	{/if}

	<!-- Question -->
	{#if phase === 'ask' && prompt}
		<section class="card ask" aria-live="polite">
			<span class="type" style="color:{prompt.type === 'eco' ? 'var(--eco)' : 'var(--ecl)'}">{t(lang, `type.${prompt.type}`)} · {t(lang, `rule.${prompt.type}`)}</span>
			<h2>{prompt.text}</h2>
			<small>▲ {t(lang, `hint.${prompt.type}`)}</small>
			{#if err}<p class="err" role="alert">{err}</p>{/if}
		</section>
		<form class="bar" onsubmit={(e) => { e.preventDefault(); submit(); }}>
			<div class="clock" style="--deg:{(time / TIME) * 360}deg; --c:{prompt.type === 'eco' ? 'var(--eco)' : 'var(--ecl)'}"><span>{time}</span></div>
			<label for="resp" class="sr">{prompt.text}</label>
			<input id="resp" bind:this={inputEl} bind:value={answer} oninput={() => (err = '')} placeholder={t(lang, 'placeholder')} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" />
			<button class="btn yel" type="submit">{t(lang, 'launch')}</button>
		</form>
	{/if}

	<!-- Reveal after landing -->
	{#if phase === 'fly' && revealed && last}
		<section class="reveal" aria-live="polite">
			<h3 class="title3d">{tierName(last.tier)}</h3>
			<p>{!last.valid ? t(lang, 'noAnswer') : last.share != null ? t(lang, 'saidBy', { p: String(last.share).replace('.', lang === 'en' ? '.' : ',') }) : t(lang, 'unknown')}</p>
			<p class="gain">{t(lang, 'km', { pts: last.pts, km: fmt(last.pts * 1000) })}</p>
			<p class="quip">{t(lang, `q.${last.type}.${last.tier}`)}</p>
		</section>
		<div class="next"><button class="btn pnk" onclick={next}>{i < 6 ? t(lang, 'continue') : t(lang, 'seeResult')}</button></div>
	{/if}

	<!-- Home -->
	{#if phase === 'home'}
		<div class="corner left"><button class="icon" onclick={() => (sheet = 'menu')} aria-label={t(lang, 'menu')}>☰</button></div>
		<div class="corner right">
			<div class="badge row" title={t(lang, 'streak')}>🔥 <b>{streak}</b></div>
			<button class="icon" onclick={() => (sheet = 'board')} aria-label={t(lang, 'board')}>🏆</button>
			<button class="icon" onclick={() => (sheet = 'lang')} aria-label={t(lang, 'language')}>{lang.toUpperCase()}</button>
		</div>
		<header class="brand">
			<h1 aria-label="Ditoo"><span>dit</span><span class="o1">o</span><span class="o2">o</span></h1>
			<p class="tag">{t(lang, 'tagline')}</p>
			<p class="sub">{t(lang, 'sub')}</p>
		</header>
		<div class="homebox">
			<div class="row between">
				<button class="link" onclick={() => (sheet = 'how')}>▶ {t(lang, 'how')}</button>
				<span class="mission">{t(lang, 'mission')} #{daily?.number}</span>
			</div>
			<button class="groupcard" onclick={() => (sheet = 'board')}>
				<span class="pill">{t(lang, 'groupSoon')}</span>
				<span class="pair"><i style="background:var(--eco)"></i><i style="background:var(--ecl)"></i></span>
				<b>{t(lang, 'group')}</b>
			</button>
			<button class="btn yel big" onclick={start}>▲ {playedToday ? t(lang, 'played') : t(lang, 'play')} ▲</button>
			<div class="grid3">
				<button class="btn vio" onclick={() => (sheet = 'unlimited')}>{t(lang, 'archive')}</button>
				<button class="btn vio" onclick={() => (sheet = 'unlimited')}>{t(lang, 'packs')}</button>
				<button class="btn vio" onclick={() => (sheet = 'unlimited')}>{t(lang, 'unlimited')}</button>
			</div>
			<p class="cd">{t(lang, 'next')} {countdown}</p>
		</div>
	{/if}

	<!-- End -->
	{#if phase === 'end'}
		<section class="end">
			<small>{t(lang, 'totalKm', { n: daily?.number ?? 1, km: fmt(total * 1000) })}</small>
			<p class="you">{t(lang, 'youAre')}</p>
			<h2 class="title3d rank">{t(lang, `rank.${rank}`)}</h2>
			<span class="chip" style="background:{rankGrad}">{t(lang, 'type.eco')} {typeAvg(results, 'eco')}% · {t(lang, 'type.eclipse')} {typeAvg(results, 'eclipse')}%</span>
			<div class="squares">
				{#each results as r, k}
					<span style="background:{r.type === 'eco' ? 'var(--eco)' : 'var(--ecl)'}; opacity:{0.35 + (r.pts / 100) * 0.65}; animation-delay:{1.2 + k * 0.08}s" title="{r.answer} · {r.pts}"></span>
				{/each}
			</div>
			<pre class="sharebox">{daily ? shareText(lang, daily.number, results) : ''}</pre>
			<button class="btn yel" onclick={share}>{copied ? t(lang, 'copied') : t(lang, 'share')}</button>
			<button class="btn cya" onclick={home}>{t(lang, 'home')}</button>
		</section>
	{/if}

	<!-- Sheets -->
	{#if sheet}
		<div class="scrim" role="presentation" onclick={() => (sheet = null)}>
			<div class="sheet" role="dialog" aria-modal="true" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
				<div class="row between">
					<h2 class="title3d small">
						{sheet === 'menu' ? t(lang, 'menu') : sheet === 'board' ? t(lang, 'board') : sheet === 'how' ? t(lang, 'how') : sheet === 'lang' ? t(lang, 'language') : t(lang, 'unlimited')}
					</h2>
					<button class="icon x" onclick={() => (sheet = null)} aria-label={t(lang, 'close')}>×</button>
				</div>
				{#if sheet === 'menu'}
					<button class="item" onclick={() => (sheet = 'how')}><i style="background:var(--eco)"></i>{t(lang, 'how')}</button>
					<button class="item" onclick={() => (sheet = 'board')}><i style="background:#ffc93c"></i>{t(lang, 'board')}</button>
					<button class="item" onclick={() => (sheet = 'unlimited')}><i style="background:var(--ecl)"></i>{t(lang, 'archive')} · {t(lang, 'unlimited')}</button>
					<button class="item" onclick={() => (sheet = 'lang')}><i style="background:#7fd8ff"></i>{t(lang, 'language')} · {LANGS.find((l) => l.code === lang)?.label}</button>
					{#if phase !== 'home'}<button class="item" onclick={home}><i style="background:#9b5cff"></i>{t(lang, 'home')}</button>{/if}
				{:else if sheet === 'how'}
					{#each [1, 2, 3, 4] as n}
						<div class="step"><span>{n}</span><p>{t(lang, `how.${n}`)}</p></div>
					{/each}
				{:else if sheet === 'board'}
					<p>{t(lang, 'board.soon')}</p>
					<div class="badge row">🔥 {t(lang, 'streak')}: <b>{streak}</b></div>
				{:else if sheet === 'lang'}
					{#each LANGS as l}
						<button class="item" class:on={l.code === lang} onclick={() => { setLang(l.code); sheet = null; }}>{l.label}</button>
					{/each}
				{:else}
					<p>{t(lang, 'unlimited.soon')}</p>
				{/if}
			</div>
		</div>
	{/if}
</main>

<style>
	.game {
		--out: #1a0b4a;
		--eco: #3fe8d8;
		--ecl: #ff5fa2;
		--yel: linear-gradient(#ffe07a, #ffb31f 55%, #ff8a1c);
		--pnk: linear-gradient(#ff9bcb, #ff5fa2 55%, #e23a86);
		--cya: linear-gradient(#7bf1ff, #2fb8ff 55%, #2b6bff);
		--vio: linear-gradient(#4a2bb0, #3a1f98);
		--panel: linear-gradient(#3a1f98, #261070);
		position: fixed;
		inset: 0;
		overflow: clip;
		contain: strict;
		background: #04010f;
		font-family: 'Nunito', system-ui, sans-serif;
	}
	.world {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5600px;
		background: linear-gradient(to top, #461db0 0, #461db0 1000px, #2e1290 1600px, #190a62 2400px, #0c0438 3300px, #05020f 5600px);
		will-change: transform;
	}
	.forest {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: max(100dvh, 600px);
		background: url('/img/bg-forest.webp') center bottom / cover no-repeat;
	}
	.fade {
		position: absolute;
		left: 0;
		right: 0;
		bottom: calc(max(100dvh, 600px) - 4px);
		height: 160px;
		background: linear-gradient(to top, #461db0, transparent);
	}
	.pad-spore {
		position: absolute;
		left: 50%;
		bottom: calc(max(100dvh, 600px) * 0.15);
		transform: translateX(-50%);
		animation: hover 2.6s ease-in-out infinite;
	}
	.star {
		position: absolute;
		border-radius: 50%;
		animation: twinkle 3s ease-in-out infinite;
	}
	.moon {
		position: absolute;
		right: 8%;
		bottom: 4150px;
		width: 160px;
		height: 160px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fffbe6, #c9b8ff);
		border: 4px solid var(--out);
		box-shadow: 0 0 60px rgba(255, 244, 194, 0.4);
	}
	.landmark {
		position: absolute;
		left: 18px;
		font-weight: 800;
		font-style: italic;
		font-size: 13px;
		color: rgba(230, 220, 255, 0.6);
	}
	.landmark::before {
		content: '';
		display: inline-block;
		width: 26px;
		height: 2px;
		margin-right: 8px;
		vertical-align: middle;
		background: rgba(230, 220, 255, 0.4);
	}
	.tier {
		position: absolute;
		left: 0;
		right: 0;
		border-top: 2px dashed rgba(207, 196, 255, 0.35);
		animation: fade 0.6s ease-out both;
	}
	.tier span {
		position: absolute;
		right: 14px;
		bottom: 6px;
		transform-origin: right bottom;
		font-family: 'Lilita One', sans-serif;
		letter-spacing: 0.08em;
		font-size: 16px;
		color: #cfc4ff;
		text-shadow: 0 2px 0 var(--out);
	}
	.tier.crossed {
		border-color: rgba(255, 201, 60, 0.6);
	}
	.tier.crossed span {
		animation: flash 0.7s ease-out both;
	}
	.tier.hit {
		border-top-color: #ffc93c;
	}
	.tier.hit span {
		color: #ffc93c;
	}
	.trail {
		position: absolute;
		left: 50%;
		transform: translateX(-50%) scale(0.85);
		opacity: 0.6;
		padding: 8px 18px;
		border-radius: 999px;
		background: var(--c);
		border: 3px solid var(--out);
		font-family: 'Lilita One', sans-serif;
		font-size: 20px;
		white-space: nowrap;
		color: #fff;
		text-shadow: 0 2px 0 rgba(26, 11, 74, 0.6);
	}
	.flyer {
		position: absolute;
		left: 50%;
		bottom: 150px;
		margin-left: -42px;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		will-change: transform;
	}
	.word {
		position: absolute;
		bottom: calc(100% - 6px);
		left: 50%;
		transform: translateX(-50%);
		padding: 10px 22px;
		border-radius: 999px;
		background: var(--c);
		border: 3px solid var(--out);
		box-shadow: 0 6px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.5), 0 0 30px var(--c);
		font-family: 'Lilita One', sans-serif;
		font-size: 26px;
		color: #fff;
		white-space: nowrap;
		text-shadow: 0 2px 0 rgba(26, 11, 74, 0.6);
	}
	.spark {
		position: absolute;
		bottom: 0;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		animation: puff 0.7s ease-out forwards;
	}
	.hud {
		position: absolute;
		top: 12px;
		left: 12px;
		right: 12px;
		z-index: 5;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.col.right {
		align-items: flex-end;
	}
	.mid {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		color: #cfc4ff;
		font-weight: 800;
		letter-spacing: 0.12em;
		font-size: 11px;
	}
	.dots {
		display: flex;
		gap: 5px;
	}
	.dot {
		width: 18px;
		height: 18px;
		border-radius: 6px;
		border: 3px solid var(--out);
		box-shadow: 0 3px 0 var(--out), inset 0 2px 0 rgba(255, 255, 255, 0.45);
		transition: transform 0.3s;
	}
	.dot.now {
		transform: scale(1.2);
	}
	.badge {
		background: var(--panel);
		border: 3px solid var(--out);
		box-shadow: 0 5px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.18);
		border-radius: 18px;
		padding: 5px 12px;
		display: flex;
		flex-direction: column;
		min-width: 86px;
	}
	.badge.row {
		flex-direction: row;
		align-items: center;
		gap: 6px;
		min-width: 0;
		height: 50px;
		font-family: 'Lilita One', sans-serif;
		font-size: 20px;
	}
	.badge small {
		font-weight: 800;
		font-size: 10px;
		letter-spacing: 0.14em;
		color: #cfc4ff;
	}
	.badge b {
		white-space: nowrap;
		font-family: 'Lilita One', sans-serif;
		font-weight: 400;
		font-size: 20px;
	}
	.cy { color: #7bf1ff; }
	.ye { color: #ffc93c; }
	.icon {
		width: 50px;
		height: 50px;
		border-radius: 16px;
		border: 3px solid var(--out);
		background: var(--panel);
		box-shadow: 0 5px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.2);
		color: #fff;
		font-size: 20px;
		font-family: 'Lilita One', sans-serif;
		cursor: pointer;
	}
	.btn,
	.icon,
	.item,
	.groupcard {
		transition: transform 0.12s, filter 0.2s;
	}
	.btn:hover,
	.icon:hover,
	.item:hover,
	.groupcard:hover {
		filter: brightness(1.1);
	}
	.btn:active,
	.icon:active,
	.item:active,
	.groupcard:active {
		transform: translateY(3px) scale(0.98);
	}
	.btn {
		min-height: 58px;
		padding: 0 22px;
		border-radius: 20px;
		border: 3px solid var(--out);
		color: #fff;
		font-family: 'Lilita One', sans-serif;
		font-size: 22px;
		letter-spacing: 0.04em;
		text-shadow: 0 2px 0 rgba(26, 11, 74, 0.55);
		box-shadow: 0 6px 0 var(--ext, var(--out)), inset 0 -5px 0 rgba(0, 0, 0, 0.18), inset 0 3px 0 rgba(255, 255, 255, 0.55);
		cursor: pointer;
	}
	.btn.yel { background: var(--yel); --ext: #a3500a; }
	.btn.pnk { background: var(--pnk); --ext: #8e1d55; }
	.btn.cya { background: var(--cya); --ext: #1b3fa8; }
	.btn.vio { background: var(--vio); font-size: 16px; min-height: 50px; padding: 0 8px; }
	.btn.big { min-height: 74px; font-size: 30px; }
	.card {
		background: var(--panel);
		border: 3px solid var(--out);
		box-shadow: 0 6px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.18);
		border-radius: 22px;
	}
	.ask {
		position: absolute;
		top: 104px;
		left: 14px;
		right: 14px;
		max-width: 640px;
		margin: 0 auto;
		z-index: 4;
		padding: 16px 20px;
		animation: sheetIn 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
	}
	.type {
		font-family: 'Lilita One', sans-serif;
		letter-spacing: 0.08em;
		font-size: 16px;
		text-shadow: 0 2px 0 var(--out);
	}
	.ask h2 {
		margin: 6px 0 4px;
		font-family: 'Lilita One', sans-serif;
		font-weight: 400;
		font-size: clamp(28px, 5vw, 42px);
		line-height: 1.1;
		text-shadow: 0 3px 0 var(--out);
	}
	.ask small {
		color: #cfc4ff;
		font-weight: 800;
	}
	.err {
		margin: 8px 0 0;
		color: #ff9bcb;
		font-weight: 800;
	}
	.bar {
		position: absolute;
		left: 14px;
		right: 14px;
		bottom: max(16px, env(safe-area-inset-bottom));
		max-width: 640px;
		margin: 0 auto;
		z-index: 4;
		display: flex;
		gap: 10px;
		align-items: center;
	}
	.clock {
		width: 60px;
		height: 60px;
		flex-shrink: 0;
		border-radius: 50%;
		border: 3px solid var(--out);
		box-shadow: 0 5px 0 var(--out);
		background: conic-gradient(var(--c) var(--deg), #1e0c5c 0);
		display: grid;
		place-items: center;
		transition: background 0.3s;
	}
	.clock span {
		width: 42px;
		height: 42px;
		border-radius: 50%;
		background: #261070;
		display: grid;
		place-items: center;
		font-family: 'Lilita One', sans-serif;
		font-size: 21px;
	}
	.bar input {
		flex: 1;
		min-width: 0;
		height: 60px;
		padding: 0 16px;
		border-radius: 18px;
		border: 3px solid var(--out);
		background: #f4f8ff;
		color: var(--out);
		box-shadow: inset 0 4px 0 rgba(26, 11, 74, 0.12), 0 5px 0 var(--out);
		font-family: 'Nunito', sans-serif;
		font-weight: 800;
		font-size: 20px;
		outline: none;
	}
	.bar .btn {
		min-height: 60px;
		font-size: 20px;
		padding: 0 16px;
	}
	.sr {
		position: absolute;
		left: -9999px;
	}
	.title3d {
		margin: 0;
		font-family: 'Lilita One', sans-serif;
		font-weight: 400;
		color: #f4f8ff;
		letter-spacing: 0.03em;
		text-shadow: 0 -2px 0 var(--out), 2px 0 0 var(--out), -2px 0 0 var(--out), 0 2px 0 var(--out), 0 5px 0 #4f7bff, 0 7px 0 #3346d6, 0 9px 0 var(--out), 0 14px 22px rgba(0, 0, 0, 0.45);
	}
	.title3d.small {
		font-size: 28px;
		text-shadow: 0 2px 0 var(--out), 0 4px 0 #3346d6, 0 6px 0 var(--out);
	}
	.reveal {
		position: absolute;
		top: 17%;
		left: 0;
		right: 0;
		z-index: 4;
		padding: 0 20px;
		text-align: center;
		pointer-events: none;
	}
	.reveal h3 {
		font-size: clamp(48px, 12vw, 92px);
		line-height: 1;
		animation: big 0.55s cubic-bezier(0.2, 0.9, 0.3, 1.35) both;
	}
	.reveal p {
		margin: 8px 0 0;
		font-weight: 800;
		font-size: 18px;
		animation: rise 0.4s ease-out 0.2s both;
	}
	.reveal .gain {
		font-family: 'Lilita One', sans-serif;
		font-weight: 400;
		font-size: 22px;
		color: #ffc93c;
		text-shadow: 0 2px 0 var(--out);
		animation-delay: 0.3s;
	}
	.reveal .quip {
		font-style: italic;
		color: #cfc4ff;
		font-size: 16px;
		animation-delay: 0.4s;
	}
	.next {
		position: absolute;
		left: 0;
		right: 0;
		bottom: max(24px, env(safe-area-inset-bottom));
		z-index: 4;
		display: flex;
		justify-content: center;
		animation: rise 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.3) 0.5s both;
	}
	.next .btn {
		width: min(100% - 40px, 320px);
	}
	.corner {
		position: absolute;
		top: 12px;
		z-index: 5;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.corner.left { left: 12px; }
	.corner.right { right: 12px; align-items: flex-end; }
	.brand {
		position: absolute;
		top: 7%;
		left: 0;
		right: 0;
		z-index: 4;
		text-align: center;
		padding: 0 70px;
		animation: big 0.7s cubic-bezier(0.2, 0.9, 0.3, 1.3) both;
	}
	.brand h1 {
		margin: 0;
		font-family: 'Lilita One', sans-serif;
		font-weight: 400;
		font-size: clamp(72px, 16vw, 120px);
		line-height: 0.95;
		color: #fff;
		text-shadow: 0 0 34px rgba(155, 92, 255, 0.8), 0 5px 0 #3346d6, 0 8px 0 var(--out);
	}
	.brand h1 span {
		display: inline-block;
	}
	.o1 { color: var(--eco); animation: hover 3s ease-in-out infinite; }
	.o2 { color: var(--ecl); animation: hover 3s ease-in-out 0.5s infinite; }
	.tag {
		margin: 10px 0 0;
		font-family: 'Lilita One', sans-serif;
		font-size: clamp(18px, 3vw, 24px);
		letter-spacing: 0.04em;
		color: #7bf1ff;
		text-shadow: 0 2px 0 var(--out);
	}
	.sub {
		margin: 6px 0 0;
		font-weight: 800;
		font-size: 15px;
		color: #e6ddff;
	}
	.homebox {
		position: absolute;
		left: 14px;
		right: 14px;
		bottom: max(18px, env(safe-area-inset-bottom));
		max-width: 560px;
		margin: 0 auto;
		z-index: 4;
		display: flex;
		flex-direction: column;
		gap: 12px;
		animation: rise 0.5s ease-out 0.4s both;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.between {
		justify-content: space-between;
	}
	.link {
		background: none;
		border: 0;
		color: #fff;
		font-family: 'Lilita One', sans-serif;
		font-size: 16px;
		letter-spacing: 0.08em;
		text-shadow: 0 2px 0 var(--out);
		cursor: pointer;
		padding: 4px 0;
	}
	.mission {
		font-family: 'Lilita One', sans-serif;
		letter-spacing: 0.08em;
		text-shadow: 0 2px 0 var(--out);
	}
	.groupcard {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 62px;
		padding: 0 16px;
		border-radius: 20px;
		border: 3px solid var(--out);
		background: var(--panel);
		box-shadow: 0 6px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.18);
		color: #fff;
		font-family: 'Lilita One', sans-serif;
		font-size: 22px;
		cursor: pointer;
		text-align: left;
	}
	.groupcard b { font-weight: 400; }
	.pill {
		position: absolute;
		left: 14px;
		top: -13px;
		padding: 2px 10px;
		border-radius: 8px;
		background: #ffc93c;
		border: 2px solid var(--out);
		color: var(--out);
		font-size: 12px;
		letter-spacing: 0.06em;
	}
	.pair { display: flex; }
	.pair i {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 3px solid var(--out);
	}
	.pair i + i { margin-left: -8px; }
	.grid3 {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 10px;
	}
	.cd {
		margin: 0;
		text-align: center;
		font-weight: 800;
		font-size: 14px;
		color: #e6ddff;
		text-shadow: 0 1px 2px #000;
	}
	.end {
		position: absolute;
		inset: 0;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		padding: 20px;
		text-align: center;
		background: radial-gradient(60% 50% at 50% 40%, rgba(79, 123, 255, 0.35), transparent);
	}
	.end small {
		font-family: 'Lilita One', sans-serif;
		letter-spacing: 0.1em;
		color: #cfc4ff;
		text-shadow: 0 2px 0 var(--out);
		animation: fade 0.4s both;
	}
	.you {
		margin: 0;
		font-family: 'Lilita One', sans-serif;
		font-size: 30px;
		text-shadow: 0 3px 0 var(--out);
		animation: rise 0.4s ease-out 0.2s both;
	}
	.rank {
		font-size: clamp(48px, 11vw, 96px);
		line-height: 0.95;
		animation: big 0.7s cubic-bezier(0.2, 0.9, 0.3, 1.35) 0.45s both;
	}
	.chip {
		padding: 6px 16px;
		border-radius: 999px;
		border: 3px solid var(--out);
		box-shadow: 0 4px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.5);
		font-family: 'Lilita One', sans-serif;
		font-size: 18px;
		text-shadow: 0 2px 0 rgba(26, 11, 74, 0.5);
		animation: big 0.45s ease-out 1s both;
	}
	.squares {
		display: flex;
		gap: 7px;
	}
	.squares span {
		width: 34px;
		height: 34px;
		border-radius: 10px;
		border: 3px solid var(--out);
		box-shadow: 0 4px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.45);
		animation: big 0.35s ease-out both;
	}
	.sharebox {
		margin: 4px 0 0;
		padding: 12px 16px;
		width: min(100%, 400px);
		text-align: left;
		white-space: pre-wrap;
		font-family: 'Nunito', sans-serif;
		font-weight: 800;
		font-size: 15px;
		background: var(--panel);
		border: 3px solid var(--out);
		border-radius: 18px;
		animation: rise 0.4s ease-out 1.6s both;
	}
	.end .btn {
		width: min(100%, 400px);
		animation: rise 0.4s ease-out 1.8s both;
	}
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 30;
		background: rgba(8, 3, 30, 0.62);
		display: grid;
		place-items: center;
		padding: 20px;
		animation: fade 0.2s ease-out both;
	}
	.sheet {
		width: min(100%, 440px);
		max-height: 86vh;
		overflow: auto;
		padding: 20px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		background: var(--panel);
		border: 3px solid var(--out);
		box-shadow: 0 6px 0 var(--out);
		border-radius: 24px;
		animation: sheetIn 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
	}
	.sheet p {
		margin: 0;
		font-weight: 700;
		font-size: 17px;
		line-height: 1.4;
	}
	.icon.x {
		width: 44px;
		height: 44px;
		background: var(--pnk);
	}
	.item {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 58px;
		padding: 0 16px;
		border-radius: 18px;
		border: 3px solid var(--out);
		background: var(--vio);
		box-shadow: 0 5px 0 var(--out), inset 0 3px 0 rgba(255, 255, 255, 0.2);
		color: #fff;
		font-family: 'Lilita One', sans-serif;
		font-size: 19px;
		text-align: left;
		cursor: pointer;
	}
	.item.on {
		background: var(--yel);
	}
	.item i {
		width: 30px;
		height: 30px;
		border-radius: 10px;
		border: 3px solid var(--out);
		flex-shrink: 0;
	}
	.step {
		display: flex;
		gap: 14px;
		align-items: center;
	}
	.step span {
		width: 44px;
		height: 44px;
		flex-shrink: 0;
		border-radius: 14px;
		background: var(--cya);
		border: 3px solid var(--out);
		box-shadow: 0 4px 0 var(--out);
		display: grid;
		place-items: center;
		font-family: 'Lilita One', sans-serif;
		font-size: 22px;
	}
	@keyframes twinkle { 50% { opacity: 0.3; transform: scale(0.6); } }
	@keyframes hover { 50% { transform: translateY(-8px); } }
	@keyframes fade { from { opacity: 0; } }
	@keyframes rise { from { opacity: 0; transform: translateY(16px); } }
	@keyframes big { from { opacity: 0; transform: scale(0.3); } }
	@keyframes sheetIn { from { opacity: 0; transform: translateY(40px) scale(0.96); } }
	@keyframes flash {
		0% { transform: scale(1); }
		30% { transform: scale(1.4); color: #fff; text-shadow: 0 0 18px #ffc93c, 0 2px 0 var(--out); }
		100% { transform: scale(1); color: #ffc93c; }
	}
	@keyframes puff {
		from { transform: translateY(0) scale(1); opacity: 0.9; }
		to { transform: translateY(70px) scale(0.2); opacity: 0; }
	}
	.pad-spore,
	.flyer {
		filter: drop-shadow(0 0 18px rgba(94, 242, 224, 0.6));
	}
	@media (prefers-reduced-motion: reduce) {
		.star, .o1, .o2, .pad-spore { animation: none; }
	}
	@media (max-width: 420px) {
		.badge { min-width: 0; padding: 4px 10px; }
		.badge b { font-size: 16px; }
		.brand { padding: 0 64px; }
	}
	@media (max-height: 700px) {
		.ask { top: 92px; }
		.ask h2 { font-size: 26px; }
		.brand { top: 4%; }
	}
</style>
