<script lang="ts">
	import { onMount, tick } from 'svelte';
	import gsap from 'gsap';
	import { t, detectLang, LANGS } from '../lib/i18n';
	import { getDaily, dayNumber, msToNext } from '../lib/game/daily';
	import { score, rankOf, typeAvg, isBanned } from '../lib/game/scoring';
	import { load, save, finishDay, liveStreak, type Saved } from '../lib/game/storage';
	import { shareText } from '../lib/game/share';
	import type { Daily, Lang, Result, Tier } from '../lib/game/types';

	const K = 6; // px of altitude per point
	const L = 200; // launch height above the bottom of the screen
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
		y: 1500 + ((k * 131) % 4000),
		s: 2 + (k % 3),
		c: '#ffffff',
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
	/** Labels and lines sit on light sky low down and on night sky higher up. */
	const onNight = (y: number) => y > 1300;
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (sheet = null)} />

<main class="game">
	<!-- One continuous sky: it gets darker with every question, because you are getting closer to space -->
	<div class="world" bind:this={worldEl} aria-hidden="true">
		{#each STARS as s}
			<span class="star" style="left:{s.x}%; bottom:{s.y}px; width:{s.s}px; height:{s.s}px; animation-delay:{s.d}s"></span>
		{/each}
		<span class="cloud" style="left:8%; bottom:330px; width:96px"></span>
		<span class="cloud" style="right:10%; bottom:520px; width:70px"></span>
		<span class="cloud" style="left:26%; bottom:760px; width:84px"></span>
		<span class="cloud" style="right:18%; bottom:980px; width:60px"></span>
		<span class="cloud" style="left:12%; bottom:1240px; width:72px; opacity:.5"></span>
		<span class="moon" class:dim={phase === 'end'}></span>
		{#if phase === 'ask' || phase === 'fly'}
			{#each LANDMARKS as [y, txt]}
				<div class="landmark" class:night={onNight(y)} style="bottom:{y}px">{txt[lang]}</div>
			{/each}
		{/if}
		{#each results as r, k}
			{#if !(phase === 'fly' && k === results.length - 1)}
				{@const y = results.slice(0, k + 1).reduce((s, x) => s + x.pts, 0) * K + L}
				<div class="ghost-balloon" style="bottom:{y + 46}px">{r.answer || '—'}</div>
			{/if}
		{/each}
		{#if phase === 'ask' || phase === 'fly'}
			{#each TIERS as [p, tr], k}
				{@const y = base + L + 60 + p * K}
				<div class="tier" class:night={onNight(y)} class:hit={phase === 'fly' && revealed && last?.tier === tr} class:crossed={crossed.includes(p)} style="bottom:{y}px; animation-delay:{k * 0.06}s">
					<span>{tierName(tr)}</span>
				</div>
			{/each}
		{/if}
		<div class="hill back"></div>
		<div class="hill mid"></div>
		<div class="hill front"></div>
	</div>

	<!-- The balloon carrying your answer -->
	{#if phase !== 'end'}
		<div class="flyer" bind:this={flyEl} class:idle={phase === 'home'}>
			{#if phase === 'fly'}
				{#each sparks as s (s.id)}
					<span class="puff" style="left:calc(50% + {s.x}px)"></span>
				{/each}
			{/if}
			<div class="balloon" class:ecl={phase !== 'home' && prompt?.type === 'eclipse'}>
				<span>{phase === 'fly' ? last?.answer || '…' : phase === 'ask' ? answer || '?' : 'ditoo'}</span>
			</div>
			<div class="ropes"></div>
			<div class="basket"></div>
		</div>
	{/if}

	<!-- Top: big score like a casual game -->
	{#if phase === 'ask' || phase === 'fly'}
		<header class="top">
			<button class="round" onclick={() => (sheet = 'menu')} aria-label={t(lang, 'menu')}>☰</button>
			<div class="score">
				<b>{fmt(phase === 'fly' ? shownKm : total * 1000)}</b>
				<small>km</small>
			</div>
			<span class="qn">{i + 1}/7</span>
		</header>
	{/if}

	<!-- The question, in the centre -->
	{#if phase === 'ask' && prompt}
		<section class="center ask" aria-live="polite">
			<span class="kind" class:ecl={prompt.type === 'eclipse'}>{t(lang, `type.${prompt.type}`)} · {t(lang, `rule.${prompt.type}`)}</span>
			<h2>{prompt.text}</h2>
			<form class="field" onsubmit={(e) => { e.preventDefault(); submit(); }}>
				<label for="resp" class="sr">{prompt.text}</label>
				<input id="resp" bind:this={inputEl} bind:value={answer} oninput={() => (err = '')} placeholder={t(lang, 'placeholder')} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24" />
				<button type="submit" class="go">{t(lang, 'launch')}</button>
			</form>
			<div class="timer"><i style="width:{(time / TIME) * 100}%" class:low={time <= 5}></i></div>
			{#if err}<p class="err" role="alert">{err}</p>{:else}<p class="hint">{t(lang, `hint.${prompt.type}`)}</p>{/if}
		</section>
	{/if}

	<!-- What happened -->
	{#if phase === 'fly' && revealed && last}
		<section class="center reveal" aria-live="polite">
			<h3>{tierName(last.tier)}</h3>
			<p class="pct">{!last.valid ? t(lang, 'noAnswer') : last.share != null ? t(lang, 'saidBy', { p: String(last.share).replace('.', lang === 'en' ? '.' : ',') }) : t(lang, 'unknown')} · +{last.pts}</p>
			<p class="quip">{t(lang, `q.${last.type}.${last.tier}`)}</p>
		</section>
		<div class="bottom"><button class="play" onclick={next}>{i < 6 ? t(lang, 'continue') : t(lang, 'seeResult')}</button></div>
	{/if}

	<!-- Home -->
	{#if phase === 'home'}
		<header class="top">
			<button class="round" onclick={() => (sheet = 'menu')} aria-label={t(lang, 'menu')}>☰</button>
			<div class="row">
				<span class="chip" title={t(lang, 'streak')}>🔥 {streak}</span>
				<button class="round" onclick={() => (sheet = 'board')} aria-label={t(lang, 'board')}>🏆</button>
				<button class="round" onclick={() => (sheet = 'lang')} aria-label={t(lang, 'language')}>{lang.toUpperCase()}</button>
			</div>
		</header>
		<section class="center home">
			<h1>ditoo</h1>
			<p class="tag">{t(lang, 'tagline')}</p>
		</section>
		<div class="bottom col">
			<button class="play" onclick={start}>{playedToday ? t(lang, 'played') : t(lang, 'play')}</button>
			<nav class="links">
				<button onclick={() => (sheet = 'how')}>{t(lang, 'how')}</button>
				<button onclick={() => (sheet = 'board')}>{t(lang, 'group')}</button>
				<button onclick={() => (sheet = 'unlimited')}>{t(lang, 'archive')}</button>
			</nav>
			<p class="foot">{t(lang, 'mission')} #{daily?.number} · {t(lang, 'next')} {countdown}</p>
		</div>
	{/if}

	<!-- End, among the stars -->
	{#if phase === 'end'}
		<section class="center end">
			<small>{t(lang, 'totalKm', { n: daily?.number ?? 1, km: fmt(total * 1000) })}</small>
			<p class="you">{t(lang, 'youAre')}</p>
			<h2>{t(lang, `rank.${rank}`)}</h2>
			<p class="split">{t(lang, 'type.eco')} {typeAvg(results, 'eco')}% · {t(lang, 'type.eclipse')} {typeAvg(results, 'eclipse')}%</p>
			<div class="squares">
				{#each results as r, k}
					<span class:ecl={r.type === 'eclipse'} style="opacity:{0.3 + (r.pts / 100) * 0.7}; animation-delay:{0.8 + k * 0.08}s" title="{r.answer} · {r.pts}"></span>
				{/each}
			</div>
			<pre class="sharebox">{daily ? shareText(lang, daily.number, results) : ''}</pre>
			<button class="play" onclick={share}>{copied ? t(lang, 'copied') : t(lang, 'share')}</button>
			<button class="textbtn" onclick={home}>{t(lang, 'home')}</button>
		</section>
	{/if}

	<!-- Sheets -->
	{#if sheet}
		<div class="scrim" role="presentation" onclick={() => (sheet = null)}>
			<div class="sheet" role="dialog" aria-modal="true" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
				<div class="row between">
					<h2>{sheet === 'menu' ? t(lang, 'menu') : sheet === 'board' ? t(lang, 'board') : sheet === 'how' ? t(lang, 'how') : sheet === 'lang' ? t(lang, 'language') : t(lang, 'unlimited')}</h2>
					<button class="round" onclick={() => (sheet = null)} aria-label={t(lang, 'close')}>×</button>
				</div>
				{#if sheet === 'menu'}
					<button class="item" onclick={() => (sheet = 'how')}>{t(lang, 'how')}</button>
					<button class="item" onclick={() => (sheet = 'board')}>{t(lang, 'board')}</button>
					<button class="item" onclick={() => (sheet = 'unlimited')}>{t(lang, 'archive')} · {t(lang, 'unlimited')}</button>
					<button class="item" onclick={() => (sheet = 'lang')}>{t(lang, 'language')} · {LANGS.find((l) => l.code === lang)?.label}</button>
					{#if phase !== 'home'}<button class="item" onclick={home}>{t(lang, 'home')}</button>{/if}
				{:else if sheet === 'how'}
					{#each [1, 2, 3, 4] as n}
						<div class="step"><span>{n}</span><p>{t(lang, `how.${n}`)}</p></div>
					{/each}
				{:else if sheet === 'board'}
					<p>{t(lang, 'board.soon')}</p>
					<span class="chip">🔥 {t(lang, 'streak')}: {streak}</span>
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
		--ink: #3f3347;
		--soft: #7d6f84;
		--rose: #e8738a;
		--peach: #f6c9a8;
		--eco: #f2b35b;
		--ecl: #e8738a;
		position: fixed;
		inset: 0;
		overflow: clip;
		contain: strict;
		background: #2b2850;
		font-family: 'Josefin Sans', system-ui, sans-serif;
		color: var(--ink);
	}
	button {
		font-family: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	/* Sky: pastel at the ground, darker the higher you climb */
	.world {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5600px;
		background: linear-gradient(to top, #f7e4d8 0, #f4d3cf 380px, #ecc6d6 760px, #d6c4e6 1100px, #b8bde8 1450px, #8f98d6 1850px, #5f68b0 2400px, #3a3f80 3100px, #232656 4000px, #14152f 5600px);
		will-change: transform;
	}
	.star {
		position: absolute;
		border-radius: 50%;
		background: #fff;
		opacity: 0.85;
		animation: twinkle 3.2s ease-in-out infinite;
	}
	.cloud {
		position: absolute;
		height: 22px;
		border-radius: 22px;
		background: #fff;
		opacity: 0.9;
	}
	.cloud::before {
		content: '';
		position: absolute;
		left: 20%;
		bottom: 8px;
		width: 42%;
		height: 26px;
		border-radius: 50%;
		background: inherit;
	}
	.moon {
		position: absolute;
		right: 14%;
		bottom: 4250px;
		width: 96px;
		height: 96px;
		border-radius: 50%;
		background: #f7efd8;
	}
	.moon.dim { opacity: 0.25; transition: opacity 0.8s; }
	.moon::after {
		content: '';
		position: absolute;
		left: 24px;
		top: 28px;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: #e9dfc2;
		box-shadow: 30px 18px 0 -3px #e9dfc2;
	}
	.hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}
	.hill.back { left: -30%; right: -30%; height: 150px; background: #f2b8a6; }
	.hill.mid { left: 30%; right: -40%; height: 110px; background: #eaa294; }
	.hill.front { left: -40%; right: 40%; height: 78px; background: #e08f86; }
	.landmark {
		position: absolute;
		left: 16px;
		font-size: 12px;
		letter-spacing: 0.06em;
		color: rgba(63, 51, 71, 0.5);
	}
	.landmark.night { color: rgba(255, 255, 255, 0.5); }
	.tier {
		position: absolute;
		left: 0;
		right: 0;
		border-top: 1px solid rgba(63, 51, 71, 0.12);
		animation: fade 0.6s ease-out both;
	}
	.tier.night { border-top-color: rgba(255, 255, 255, 0.14); }
	.tier span {
		position: absolute;
		right: 16px;
		bottom: 6px;
		transform-origin: right bottom;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.3em;
		color: rgba(63, 51, 71, 0.55);
	}
	.tier.night span { color: rgba(255, 255, 255, 0.65); }
	.tier.crossed span { animation: flash 0.7s ease-out both; }
	.tier.hit { border-top: 2px solid #fff; }
	.tier.hit span { color: #fff; }
	.ghost-balloon {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		padding: 10px 14px;
		border-radius: 50% 50% 46% 46%;
		background: rgba(255, 255, 255, 0.35);
		color: rgba(63, 51, 71, 0.6);
		font-size: 12px;
		font-weight: 600;
		white-space: nowrap;
	}
	/* The balloon */
	.flyer {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 150px;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
		will-change: transform;
	}
	.flyer.idle { bottom: 110px; animation: float 3.2s ease-in-out infinite; }
	.balloon {
		min-width: 84px;
		max-width: 220px;
		height: 96px;
		padding: 0 22px;
		border-radius: 50% 50% 46% 46% / 55% 55% 45% 45%;
		background: var(--peach);
		box-shadow: inset -10px -8px 0 rgba(122, 75, 58, 0.08), inset 8px 8px 0 rgba(255, 255, 255, 0.35);
		display: grid;
		place-items: center;
		transition: background 0.4s;
	}
	.balloon.ecl { background: #f4b6c2; }
	.balloon span {
		max-width: 180px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 17px;
		font-weight: 700;
		letter-spacing: 0.02em;
		color: #7a4b3a;
	}
	.ropes {
		width: 26px;
		height: 30px;
		border-left: 1.5px solid rgba(122, 75, 58, 0.5);
		border-right: 1.5px solid rgba(122, 75, 58, 0.5);
		clip-path: polygon(0 0, 100% 0, 80% 100%, 20% 100%);
	}
	.basket {
		width: 22px;
		height: 16px;
		border-radius: 3px 3px 6px 6px;
		background: #b9886a;
	}
	.puff {
		position: absolute;
		bottom: 4px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.8);
		animation: puff 0.9s ease-out forwards;
	}
	/* Top bar */
	.top {
		position: absolute;
		top: max(14px, env(safe-area-inset-top));
		left: 14px;
		right: 14px;
		z-index: 5;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}
	.round {
		width: 42px;
		height: 42px;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		color: var(--ink);
		font-size: 16px;
		font-weight: 600;
		transition: transform 0.15s;
	}
	.round:active { transform: scale(0.92); }
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 42px;
		padding: 0 16px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
		font-weight: 600;
	}
	.score {
		display: flex;
		flex-direction: column;
		align-items: center;
		color: #fff;
		text-shadow: 0 3px 0 rgba(63, 51, 71, 0.25);
	}
	.score b {
		font-size: 44px;
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.01em;
	}
	.score small {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.3em;
	}
	.qn {
		min-width: 42px;
		height: 42px;
		padding: 0 12px;
		border-radius: 999px;
		display: grid;
		place-items: center;
		background: rgba(255, 255, 255, 0.85);
		font-weight: 600;
		font-size: 15px;
	}
	.row { display: flex; align-items: center; gap: 8px; }
	.between { justify-content: space-between; }
	.center {
		position: absolute;
		left: 16px;
		right: 16px;
		max-width: 460px;
		margin: 0 auto;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}
	.ask {
		top: 17%;
		padding: 22px 20px 18px;
		border-radius: 26px;
		background: rgba(255, 250, 246, 0.95);
		box-shadow: 0 12px 30px rgba(63, 51, 71, 0.12);
		animation: in 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	.kind {
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.28em;
		text-transform: uppercase;
		color: #c9953a;
	}
	.kind.ecl { color: #c4637a; }
	.ask h2 {
		margin: 10px 0 18px;
		font-size: clamp(25px, 6vw, 32px);
		font-weight: 600;
		line-height: 1.12;
	}
	.field {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 10px;
		border-bottom: 2px solid var(--ink);
	}
	.field input {
		flex: 1;
		min-width: 0;
		height: 46px;
		border: 0;
		background: transparent;
		color: var(--ink);
		font: 600 18px 'Josefin Sans', sans-serif;
		letter-spacing: 0.02em;
		outline: none;
	}
	.go {
		height: 36px;
		padding: 0 16px;
		border: 0;
		border-radius: 999px;
		background: var(--ink);
		color: #fff;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.2em;
		transition: transform 0.15s;
	}
	.go:active { transform: scale(0.94); }
	.timer {
		width: 100%;
		height: 4px;
		margin-top: 14px;
		border-radius: 999px;
		background: #f0e2da;
		overflow: hidden;
	}
	.timer i {
		display: block;
		height: 100%;
		background: var(--ink);
		transition: width 1s linear, background 0.3s;
	}
	.timer i.low { background: var(--rose); }
	.hint,
	.err {
		margin: 10px 0 0;
		font-size: 13px;
		color: var(--soft);
	}
	.err { color: #c4637a; font-weight: 600; }
	.reveal { top: 20%; }
	.reveal h3 {
		margin: 0;
		font-size: clamp(44px, 12vw, 68px);
		font-weight: 300;
		letter-spacing: 0.14em;
		line-height: 1;
		color: #fff;
		animation: pop 0.55s cubic-bezier(0.2, 0.9, 0.3, 1.3) both;
	}
	.pct {
		margin: 12px 0 0;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: #fff;
		animation: rise 0.4s ease-out 0.15s both;
	}
	.quip {
		margin: 10px 0 0;
		font-size: 16px;
		color: #fff;
		opacity: 0.9;
		animation: rise 0.4s ease-out 0.25s both;
	}
	.bottom {
		position: absolute;
		left: 16px;
		right: 16px;
		bottom: max(22px, env(safe-area-inset-bottom));
		z-index: 4;
		display: flex;
		justify-content: center;
		animation: rise 0.4s ease-out 0.35s both;
	}
	.bottom.col {
		flex-direction: column;
		align-items: center;
		gap: 14px;
	}
	.play {
		width: min(100%, 280px);
		height: 56px;
		border: 0;
		border-radius: 999px;
		background: var(--ink);
		color: #fff;
		font-size: 15px;
		font-weight: 700;
		letter-spacing: 0.24em;
		box-shadow: 0 5px 0 rgba(0, 0, 0, 0.18);
		transition: transform 0.12s, box-shadow 0.12s;
	}
	.play:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.18); }
	.home { top: 15%; animation: in 0.6s ease-out both; }
	.home h1 {
		margin: 0;
		font-size: clamp(70px, 19vw, 104px);
		font-weight: 700;
		line-height: 0.9;
		letter-spacing: -0.02em;
		color: var(--ink);
	}
	.tag {
		margin: 14px 0 0;
		font-size: clamp(17px, 4.2vw, 21px);
		color: var(--ink);
	}
	.links { display: flex; gap: 18px; }
	.links button {
		border: 0;
		background: none;
		color: var(--ink);
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.14em;
		opacity: 0.75;
	}
	.foot {
		margin: 0;
		font-size: 11px;
		letter-spacing: 0.14em;
		color: var(--ink);
		opacity: 0.6;
	}
	.end { top: 50%; transform: translateY(-50%); color: #fff; }
	.end small { font-size: 11px; font-weight: 600; letter-spacing: 0.24em; opacity: 0.7; animation: fade 0.4s both; }
	.you { margin: 14px 0 0; font-size: 16px; letter-spacing: 0.2em; animation: rise 0.4s ease-out 0.15s both; }
	.end h2 {
		margin: 6px 0 0;
		font-size: clamp(36px, 10vw, 56px);
		font-weight: 700;
		line-height: 1.02;
		color: #f7efd8;
		animation: pop 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.3) 0.3s both;
	}
	.split { margin: 10px 0 16px; font-size: 13px; letter-spacing: 0.14em; opacity: 0.8; }
	.squares { display: flex; gap: 8px; margin-bottom: 16px; }
	.squares span { width: 22px; height: 26px; border-radius: 50% 50% 46% 46%; background: var(--peach); animation: pop 0.35s ease-out both; }
	.squares span.ecl { background: #f4b6c2; }
	.sharebox {
		width: min(100%, 320px);
		margin: 0 0 16px;
		padding: 12px 16px;
		border-radius: 16px;
		background: rgba(255, 255, 255, 0.1);
		color: #fff;
		text-align: left;
		white-space: pre-wrap;
		font: 500 14px 'Josefin Sans', sans-serif;
	}
	.end .play { background: #f7efd8; color: var(--ink); }
	.textbtn {
		margin-top: 12px;
		border: 0;
		background: none;
		color: #fff;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.2em;
		opacity: 0.75;
	}
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		padding: 20px;
		background: rgba(43, 40, 80, 0.35);
		animation: fade 0.2s ease-out both;
	}
	.sheet {
		width: min(100%, 400px);
		max-height: 86vh;
		overflow: auto;
		padding: 20px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		border-radius: 26px;
		background: #fffaf6;
		animation: in 0.32s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	.sheet h2 { margin: 0; font-size: 22px; font-weight: 600; }
	.sheet p { margin: 0; font-size: 16px; line-height: 1.45; color: var(--soft); }
	.sheet .round { background: #f3e6dd; }
	.item {
		height: 50px;
		padding: 0 18px;
		border: 0;
		border-radius: 14px;
		background: #f3e6dd;
		color: var(--ink);
		font-size: 15px;
		font-weight: 600;
		text-align: left;
	}
	.item.on { background: var(--ink); color: #fff; }
	.step { display: flex; gap: 14px; align-items: center; }
	.step span {
		width: 34px;
		height: 38px;
		flex-shrink: 0;
		border-radius: 50% 50% 46% 46%;
		display: grid;
		place-items: center;
		background: var(--peach);
		color: #7a4b3a;
		font-weight: 700;
	}
	.sr { position: absolute; left: -9999px; }
	@keyframes twinkle { 50% { opacity: 0.3; } }
	@keyframes float { 50% { transform: translateY(-12px) rotate(-1deg); } }
	@keyframes fade { from { opacity: 0; } }
	@keyframes rise { from { opacity: 0; transform: translateY(14px); } }
	@keyframes pop { from { opacity: 0; transform: scale(0.7); } }
	@keyframes in { from { opacity: 0; transform: translateY(20px); } }
	@keyframes flash {
		0% { transform: scale(1); }
		35% { transform: scale(1.5); color: #fff; }
		100% { transform: scale(1); }
	}
	@keyframes puff {
		from { transform: translateY(0) scale(1); opacity: 0.9; }
		to { transform: translateY(50px) scale(1.8); opacity: 0; }
	}
	@media (prefers-reduced-motion: reduce) {
		.star, .flyer.idle { animation: none; }
	}
	@media (max-height: 680px) {
		.ask { top: 12%; }
		.home { top: 10%; }
	}
</style>
