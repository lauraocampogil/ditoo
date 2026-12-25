<script lang="ts">
	import { loadKnownWords } from '../lib/game/known';
	import { onMount, tick } from 'svelte';
	import gsap from 'gsap';
	import { t, detectLang, LANGS } from '../lib/i18n';
	import { getDaily, dayNumber, msToNext } from '../lib/game/daily';
	import { NOTICE } from '../lib/legal';
	import { cachedPlus, checkPlus, isOwner } from '../lib/plus';
	import EndExtras from '../lib/components/EndExtras.svelte';
	import * as sfx from '../lib/sound';
	import { score, rankOf, isBanned, findAnswer, suggest, fallbackOk, aiShare } from '../lib/game/scoring';
	import { simulateTotals, percentile, curvePath, shareImage, TIER_FILL } from '../lib/game/results';
	import { load, save, finishDay, liveStreak, type Saved } from '../lib/game/storage';
		import Logo from '../lib/components/Logo.svelte';
	import Companion from '../lib/components/Companion.svelte';
	import Icon from '../lib/components/Icon.svelte';
	import Settings from '../lib/components/Settings.svelte';
	import { link } from '../lib/nav';
	import { PACKS, packPrompts, type PackDef } from '../lib/data/packs';
	import { syncPlay, loadLive, mergeStreak } from '../lib/sync';
	import { aiCheck, type AiVerdict } from '../lib/supabase';
	import type { Daily, Lang, Result, Tier } from '../lib/game/types';
	import { track } from '../lib/analytics';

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
	let saved = $state<Saved>(load());
	let lang = $state<Lang>('es');
	let daily = $state<Daily | null>(null);
	let phase = $state<Phase>('home');
	let i = $state(0);
	let results = $state<Result[]>([]);
	let answer = $state('');
	let err = $state('');
	let time = $state(TIME);
	let sheet = $state<null | 'menu' | 'board' | 'how' | 'lang' | 'unlimited' | 'settings'>(null);
	let pack = $state<PackDef | null>(null);
	// ?dia=N plays another day of the bank (for testing before launch)
	let testDay = $state<number | null>(null);
	let playedThat = false;
	let plus = $state(false);
	let revealed = $state(false);
	let shownKm = $state(0);
	let crossed = $state<number[]>([]);
	let copied = $state(false);
	let hint = $state<string | null>(null);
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
	const playedToday = $derived(daily && !pack ? !!saved.days[`${lang}-${daily.number}`] : false);
	const fmt = (n: number) => n.toLocaleString(lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES');

	/** Every prompt this player has already answered, so themes never ask them again. */
	function seenIds(): Set<string> {
		return new Set([...Object.values(saved.days), ...Object.values(saved.packs)].flat().map((r) => r.promptId));
	}

	function setLang(l: Lang) {
		lang = l;
		daily = pack ? { number: 0, lang: l, prompts: packPrompts(pack, l, seenIds()) } : getDaily(l, testDay ?? undefined);
		loadLive(daily.prompts);
		saved = { ...saved, lang: l };
		save(saved);
		document.documentElement.lang = l;
	}

	const word = $derived(phase === 'fly' ? last?.answer || '…' : phase === 'ask' ? answer || '?' : '?');

	onMount(() => {
		setTimeout(loadKnownWords, 300);
		saved = load();
		// signed in: the streak counts the days played on every device
		mergeStreak(saved).then((m) => {
			if (m) {
				saved = m;
				save(m);
			}
		});
		plus = cachedPlus();
		checkPlus().then((v) => (plus = v));
		const q = new URLSearchParams(location.search);
		const wantPack = PACKS.find((p) => p.id === q.get('tema')) ?? null;
		const dia = Number(q.get('dia'));
		const wantDay = dia >= 1 && dia <= 366 && dia !== dayNumber() ? dia : null;
		// Themes and past days are part of Ditoo+
		if (wantPack || wantDay) {
			const open = () => {
				pack = wantPack;
				testDay = wantPack ? null : wantDay;
			};
			// the video maker runs the build on this computer only (never on the real site)
			const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
			// a past day you already played: anyone can look at their own result again (Archive), no Ditoo+ needed
			playedThat = !!wantDay && wantDay < dayNumber() && !!saved.days[`${saved.lang ?? detectLang()}-${wantDay}`];
			const fast = local || playedThat || (cachedPlus() && !(wantDay && wantDay > dayNumber()));
			if (fast) open();
			if (!local) Promise.all([checkPlus(), isOwner()]).then(([paid, owner]) => {
				// future days only for the owner; past days and themes with Ditoo+
				const ok = owner || playedThat || (paid && !(wantDay && wantDay > dayNumber()));
				if (!ok) location.replace(link('/plus/'));
				else if (!fast) {
					open();
					setLang(lang);
				}
			});
		}
		setLang(saved.lang ?? detectLang());
		if (playedThat) start(); // straight to that day's result
		// a mission left half-way (refresh, closed tab) goes straight back to where it was
		if (readRun()) start();
		// Midnight: the new mission appears by itself (no refresh needed), unless a game is being played
		const today = dayNumber();
		const newDay = () => {
			if (dayNumber() !== today && !testDay && !pack && (phase === 'home' || phase === 'end')) location.reload();
		};
		// coming back to the tab: check again (a refunded Ditoo+ is gone straight away, not only after a reload)
		const onVisible = () => {
			if (document.visibilityState !== 'visible') return;
			newDay();
			checkPlus().then((v) => (plus = v));
		};
		document.addEventListener('visibilitychange', onVisible);
		const tickCd = () => {
			newDay();
			const ms = msToNext();
			const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4), s = Math.floor((ms % 6e4) / 1000);
			countdown = [h, m, s].map((x) => String(x).padStart(2, '0')).join(':');
		};
		tickCd();
		const cd = setInterval(tickCd, 1000);
		return () => {
			clearInterval(cd);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	// The game in progress is kept on the device, so a refresh can't restart a prompt or give more time.
	const RUN = 'ditoo:run';
	type Run = { key: string; i: number; results: Result[]; deadline: number | null };
	let deadline = 0;
	const runKey = () => (pack ? `${lang}-pack-${pack.id}` : `${lang}-${daily?.number}`);
	function saveRun(d: number | null) {
		try {
			localStorage.setItem(RUN, JSON.stringify({ key: runKey(), i, results, deadline: d } satisfies Run));
		} catch {
			/* storage unavailable */
		}
	}
	function readRun(): Run | null {
		try {
			const r = JSON.parse(localStorage.getItem(RUN) ?? 'null') as Run | null;
			return r && r.key === runKey() ? r : null;
		} catch {
			return null;
		}
	}
	function clearRun() {
		try {
			localStorage.removeItem(RUN);
		} catch {
			/* storage unavailable */
		}
	}

	/** Sky colour at a height (px from the ground), same stops as the .world gradient. */
	const SKY: [number, string][] = [[0, '#f7e4d8'], [380, '#f4d3cf'], [760, '#ecc6d6'], [1100, '#d6c4e6'], [1450, '#b8bde8'], [1850, '#8f98d6'], [2400, '#5f68b0'], [3100, '#3a3f80'], [4000, '#232656'], [5600, '#14152f']];
	function skyAt(h: number): string {
		const hex = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
		for (let k = 1; k < SKY.length; k++) {
			const [h1, c1] = SKY[k];
			const [h0, c0] = SKY[k - 1];
			if (h <= h1) {
				const f = Math.max(0, (h - h0) / (h1 - h0));
				const a = hex(c0), b = hex(c1);
				return '#' + a.map((v, n) => Math.round(v + (b[n] - v) * f).toString(16).padStart(2, '0')).join('');
			}
		}
		return SKY[SKY.length - 1][1];
	}
	/** Android Chrome colours its top bar with theme-color: keep it matching the sky. */
	function paintEdges(y: number) {
		const vh = window.innerHeight;
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', skyAt(y + vh));
	}
	// other pages use the cream background again
	$effect(() => () => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#d6c4e6'));
	function moveCam(y: number, duration = 0) {
		if (!worldEl) return;
		cam = y;
		const st = { y: Number(gsap.getProperty(worldEl, 'y')) || 0 };
		gsap.to(worldEl, { y, duration, ease: 'power2.inOut', overwrite: true });
		gsap.to(st, { y, duration, ease: 'power2.inOut', onUpdate: () => paintEdges(st.y), onComplete: () => paintEdges(y) });
		if (!duration) paintEdges(y);
	}

	async function start() {
		if (!daily) return;
		const key = `${lang}-${daily.number}`;
		if (!pack && saved.days[key]) {
			results = saved.days[key];
			phase = 'end';
			moveCam(total * K, 1.2);
			return;
		}
		const run = readRun();
		if (run && run.results.length <= 7) {
			// pick up exactly where the player left
			results = run.results;
			i = run.i;
			shownKm = total * 1000;
			moveCam(total * K, 0);
			if (results.length > i) return next();
			return ask(run.deadline ?? undefined);
		}
		results = [];
		i = 0;
		shownKm = 0;
		moveCam(0, 0);
		track('game_started', mode());
		await ask();
	}

	async function ask(until?: number) {
		phase = 'ask';
		answer = '';
		err = '';
		revealed = false;
		crossed = [];
		deadline = until ?? Date.now() + TIME * 1000;
		saveRun(deadline);
		time = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
		clearInterval(timer);
		if (time <= 0) {
			submit(true);
			return;
		}
		timer = setInterval(() => {
			time = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
			if (time > 0 && time <= 5) sfx.tick(time);
			if (time <= 0) {
				if (!answer.trim()) sfx.deflate();
				submit(true);
			}
		}, 1000);
		await tick();
		if (flyEl) gsap.fromTo(flyEl, { y: 30, opacity: 0, rotation: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'back.out(2)' });
		inputEl?.focus();
	}

	let checking = $state(false);
	/** AI verdicts asked while the player is still typing, so pressing Enter feels instant. */
	const early = new Map<string, Promise<AiVerdict>>();
	let typingTimer: ReturnType<typeof setTimeout> | undefined;
	const earlyKey = (text: string, w: string) => `${text}|${w.trim().toLowerCase()}`;
	function checkEarly(p: NonNullable<typeof prompt>, w: string) {
		const k = earlyKey(p.text, w);
		if (!early.has(k)) early.set(k, aiCheck(p.text, w.trim(), lang, p.answers.map((a) => a.w)));
		return early.get(k)!;
	}
	function onType() {
		err = '';
		hint = null;
		clearTimeout(typingTimer);
		const p = prompt;
		const w = answer.trim();
		if (!p || phase !== 'ask' || w.length < 3) return;
		// Only words that the lists can't answer, after a short pause in typing
		typingTimer = setTimeout(() => {
			if (prompt !== p || answer.trim() !== w) return;
			if (findAnswer(p, w) || isBanned(p, w) || suggest(p, w)) return;
			checkEarly(p, w);
		}, 450);
	}
	$effect(() => {
		if (err) sfx.wrong();
	});

	async function submit(force = false) {
		if (phase !== 'ask' || !prompt) return;
		if (!force && answer.trim() && isBanned(prompt, answer)) {
			err = t(lang, 'banned', { w: answer.trim() });
			return;
		}
		// Unknown word: suggest the right spelling, or let the player try again while time runs
		if (!force && answer.trim() && !findAnswer(prompt, answer)) {
			const sug = suggest(prompt, answer);
			if (sug && !saved.settings.corrections) {
				answer = sug;
			} else if (!sug) {
				// Not in the lists: ask the AI check (it remembers every verdict)
				const asked = answer.trim();
				const p = prompt;
				checking = true;
				const v = await checkEarly(p, asked);
				if (v.ok === null) early.delete(earlyKey(p.text, asked));
				checking = false;
				if (phase !== 'ask' || prompt !== p) return;
				// AI said yes, or couldn't answer and the word looks real: it counts (never lose a good rare answer)
				// Same thing as a listed answer (e.g. "cristal" = "vaso"): it scores as that one
				const twin = v.ok && v.same ? findAnswer(p, v.same) : null;
				if (twin) {
					twin.alt = [...(twin.alt ?? []), asked];
					return submit();
				}
				if (v.ok || (v.ok === null && fallbackOk(asked))) {
					p.answers.push({ w: v.canonical || asked, p: aiShare(v.rarity, v.ok === true, p.answers, v.share), alt: [asked] });
					return submit();
				}
				track('answer_rejected', { ...mode(), round: i + 1 });
				err = t(lang, 'tryAgain', { w: asked });
				if (saved.settings.clearRejected) answer = '';
				else inputEl?.select();
				return;
			} else {
				hint = sug;
				err = hint ? '' : t(lang, 'unknownWord', { w: answer.trim() });
				if (!hint && saved.settings.clearRejected) answer = '';
				else if (!hint) inputEl?.select();
				return;
			}
		}
		hint = null;
		clearInterval(timer);
		const r = score(prompt, force && answer.trim() && isBanned(prompt, answer) ? '' : answer);
		results = [...results, r];
		track('answer_given', { ...mode(), round: i + 1, prompt_id: prompt.id, tier: r.tier, pts: r.pts, valid: r.valid, timed_out: !r.answer });
		saveRun(null);
		phase = 'fly';
		fly(r);
	}

	function fly(r: Result) {
		const from = base;
		const dist = r.pts * K;
		const tl = gsap.timeline({
			onComplete: () => {
				revealed = true;
				if (r.valid) sfx.chime(r.tier);
			}
		});
		if (r.valid) {
			sfx.launch(r.pts);
			sfx.buddy(saved.companion ?? 'globo');
		} else if (r.answer) sfx.wrong();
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

	function acceptHint() {
		if (!hint) return;
		answer = hint;
		hint = null;
		submit();
	}

	const pct = (p: number) => {
		const v = p >= 10 ? Math.round(p) : p >= 1 ? Math.round(p * 10) / 10 : p >= 0.1 ? Math.round(p * 10) / 10 : 0.1;
		const txt = String(v).replace('.', lang === 'en' ? '.' : ',');
		return p < 0.1 ? `<${txt} %` : lang === 'en' ? `${txt}%` : `${txt} %`;
	};

	// Where the answer sits between "everyone said it" and "only you said it"
	const specPos = (share: number) => {
		const c = Math.log10(share / 0.03) / Math.log10(50 / 0.03);
		return Math.round((1 - Math.min(1, Math.max(0, c))) * 92 + 4);
	};

	// What people said most (anonymous), with the player's answer marked
	const topRows = $derived.by(() => {
		if (!daily || !last) return [];
		const pr = daily.prompts.find((x) => x.id === last.promptId);
		if (!pr) return [];
		const top = pr.answers[0].p;
		const rows = pr.answers.slice(0, 5).map((a) => ({ w: a.w, p: a.p, width: Math.max(3, (a.p / top) * 100), mine: a.w === last.hit }));
		if (last.hit && !rows.some((r) => r.mine)) {
			const a = pr.answers.find((x) => x.w === last.hit);
			if (a) rows.push({ w: a.w, p: a.p, width: Math.max(3, (a.p / top) * 100), mine: true });
		}
		return rows;
	});

	const totals = $derived(phase === 'end' && daily ? simulateTotals(daily) : []);
	const better = $derived(percentile(totals, total));
	const curve = $derived(curvePath(totals, 320, 96));
	const LEVELS: [Tier, string][] = [['ditoo', '100'], ['luna', '80–99'], ['orbita', '60–79'], ['estratosfera', '40–59'], ['nubes', '20–39'], ['tierra', '0–19']];

	function next() {
		if (!daily) return;
		if (i < 6) {
			i += 1;
			ask();
		} else {
			if (pack) {
				// last round (for the themes page) + every round kept, so no prompt comes back
				saved = { ...saved, packs: { ...saved.packs, [`${lang}-${pack.id}`]: results, [`${lang}-${pack.id}#${Date.now()}`]: results } };
				syncPlay(pack.id, lang, 0, results);
			} else {
				const first = !saved.days[`${lang}-${daily.number}`];
				if (testDay) {
					// A past day from the archive: kept in the history, the streak is not touched
					// a future day (owner preview) is never saved, so the real day stays fresh
					const past = daily.number < dayNumber();
					if (first && past) saved = { ...saved, days: { ...saved.days, [`${lang}-${daily.number}`]: results } };
					if (first && past) syncPlay('archive', lang, daily.number, results);
				} else {
					saved = finishDay(saved, lang, daily.number, results);
					if (first) syncPlay('daily', lang, daily.number, results);
				}
			}
			save(saved);
			clearRun();
			phase = 'end';
			track('game_completed', { ...mode(), km: Math.round(total * 1000), rank, valid_answers: results.filter((x) => x.valid).length, streak: saved.streak });
			sfx.fanfare();
		}
	}

	function home() {
		clearInterval(timer);
		phase = 'home';
		sheet = null;
		moveCam(0, 1.4);
	}

	function shareText(): string {
		if (!daily) return '';
		const rankTxt = t(lang, `rank.${rank}`);
		const km = fmt(total * 1000);
		const head = pack ? `Ditoo · ${pack.name[lang]} · ${km} km · ${rankTxt}` : t(lang, 'shareLine', { n: daily.number, km, rank: rankTxt });
		return `${head}\n${t(lang, 'shareInvite')}${saved.settings.shareLink ? ' · playditoo.com' : ''}`;
	}

	let copiedText = $state(false);
	/** What kind of game is on, sent with every game event. */
	function mode() {
		return { mode: pack ? 'theme' : testDay ? 'archive' : 'daily', theme: pack?.id ?? null, day: daily?.number ?? null, lang };
	}

	async function copyText() {
		track('result_copied', mode());
		await navigator.clipboard?.writeText(shareText()).catch(() => {});
		copiedText = true;
		setTimeout(() => (copiedText = false), 2000);
	}

	async function share() {
		if (!daily) return;
		track('result_shared', mode());
		const rankTxt = t(lang, `rank.${rank}`);
		const km = fmt(total * 1000);
		const link = saved.settings.shareLink;
		const text = shareText();
		try {
			const blob = await shareImage({ day: daily.number, label: pack ? pack.name[lang] : `#${daily.number}`, km, rank: rankTxt, better: t(lang, 'better', { p: better }), invite: t(lang, 'shareInvite'), link, results });
			const file = blob ? new File([blob], `ditoo-${daily.number}.png`, { type: 'image/png' }) : null;
			if (file && navigator.canShare?.({ files: [file] })) {
				await navigator.share({ files: [file], text });
				return;
			}
			if (navigator.share && !file) {
				await navigator.share({ text });
				return;
			}
			if (file) {
				const a = document.createElement('a');
				a.href = URL.createObjectURL(file);
				a.download = file.name;
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 4000);
			}
			await navigator.clipboard?.writeText(text).catch(() => {});
			copied = true;
			setTimeout(() => (copied = false), 2500);
		} catch {
			/* user closed the share sheet */
		}
	}

	const tierName = (tr: Tier) => t(lang, `tier.${tr}`);
	const rank = $derived(rankOf(results));
	/** Labels and lines sit on light sky low down and on night sky higher up. */
	const onNight = (y: number) => y > 1300;
</script>

<svelte:head><title>Ditoo · {t(lang, 'tagline').replace(/\.$/, '')}</title></svelte:head>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (sheet = null)} />

<main class="game">
	<!-- One continuous sky: it gets darker with every question, because you are getting closer to space -->
	<div class="world" bind:this={worldEl} aria-hidden="true">
		{#each STARS as s}
			<span class="star" style="left:{s.x}%; bottom:{s.y}px; width:{s.s}px; height:{s.s}px; animation-delay:{s.d}s"></span>
		{/each}
		<svg class="cloud" viewBox="0 0 100 46" style="left:8%; bottom:330px; width:96px"><use href="#dt-cloud" /></svg>
		<svg class="cloud" viewBox="0 0 100 46" style="right:10%; bottom:520px; width:70px"><use href="#dt-cloud" /></svg>
		<svg class="cloud" viewBox="0 0 100 46" style="left:26%; bottom:760px; width:84px"><use href="#dt-cloud" /></svg>
		<svg class="cloud" viewBox="0 0 100 46" style="right:18%; bottom:980px; width:60px"><use href="#dt-cloud" /></svg>
		<svg class="cloud" viewBox="0 0 100 46" style="left:12%; bottom:1240px; width:72px; opacity:.5"><use href="#dt-cloud" /></svg>
		<span class="moon" class:dim={phase === 'end'}></span>
		{#if phase === 'ask' || phase === 'fly'}
			{#each LANDMARKS as [y, txt]}
				<div class="landmark" class:night={onNight(y)} style="bottom:{y}px">{txt[lang]}</div>
			{/each}
		{/if}
		{#if phase === 'ask' || phase === 'fly'}
			{#each TIERS as [p, tr], k}
				{@const y = base + L + 60 + p * K}
				<div class="tier" class:night={onNight(y)} class:hit={phase === 'fly' && revealed && last?.tier === tr} class:crossed={crossed.includes(p)} style="bottom:{y}px; animation-delay:{k * 0.06}s">
					<span>{tierName(tr)}</span>
				</div>
			{/each}
		{/if}
		<svg class="hills" viewBox="0 0 400 150" preserveAspectRatio="none">
			<g filter="url(#dt-rough2)" stroke="#3f3347" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke">
				<path d="M-10 70 C 60 24 150 26 230 64 C 280 40 350 36 410 60 L 410 160 L -10 160 Z" fill="#f2b8a6" />
				<path d="M-10 110 C 80 70 160 76 240 104 C 300 86 370 88 410 100 L 410 160 L -10 160 Z" fill="#e8998c" />
				<path d="M50 84 l3 -9 M58 82 l1 -8 M310 70 l2 -8 M318 72 l0 -8 M160 112 l2 -7" fill="none" stroke-width="2" />
			</g>
		</svg>
	</div>

	<!-- The balloon carrying your answer -->
	{#if phase !== 'end'}
		<div class="flyer" bind:this={flyEl} class:idle={phase === 'home'}>
			{#if phase === 'fly'}
				{#each sparks as s (s.id)}
					<span class="puff" style="left:calc(50% + {s.x}px)"></span>
				{/each}
			{/if}
			{#if saved.companion && saved.companion !== 'globo'}
				<div class="buddy"><Companion id={saved.companion} size={46} /></div>
			{/if}
			<div class="balloon" class:deflate={phase === 'ask' && time <= 5} style="width:{Math.min(230, Math.max(104, word.length * 12 + 56))}px; --air:{phase === 'ask' && time <= 5 ? 0.72 + time * 0.056 : 1}">
				<svg viewBox="0 0 120 190" preserveAspectRatio="none" aria-hidden="true">
					<g filter="url(#dt-rough)" stroke="#3f3347" stroke-linecap="round" stroke-linejoin="round">
						<path d="M60 8 C 98 8 114 38 110 70 C 106 104 80 124 66 132 L 54 132 C 40 124 14 104 10 70 C 6 38 22 8 60 8 Z" fill={phase !== 'home' && prompt?.type === 'eclipse' ? '#f4b6c2' : '#f6c9a8'} stroke-width="3" vector-effect="non-scaling-stroke" />
						<path d="M60 10 C 44 30 40 90 56 132 M60 10 C 76 30 82 90 66 132" fill="none" stroke-width="2" opacity=".35" vector-effect="non-scaling-stroke" />
						<path d="M26 48 C 30 34 38 24 48 20" fill="none" stroke="#fff" stroke-width="5" vector-effect="non-scaling-stroke" />
						<path d="M54 132 L 47 160 M66 132 L 73 160" fill="none" stroke-width="2" vector-effect="non-scaling-stroke" />
					</g>
				</svg>
				<div class="basket"><svg viewBox="0 0 40 26" aria-hidden="true"><g filter="url(#dt-rough)" stroke="#3f3347" stroke-width="2.5" stroke-linejoin="round"><path d="M3 3 L 37 3 L 33 23 L 7 23 Z" fill="#c99876" /><path d="M14 5 V 21 M20 5 V 21 M26 5 V 21" stroke-width="1.6" opacity=".6" /></g></svg></div>
				<span>{word}</span>
			</div>
		</div>
	{/if}

	{#if phase === 'ask' && time <= 5}<div class="danger" aria-hidden="true"></div>{/if}

	<!-- Top: big score like a casual game -->
	{#if phase === 'ask' || phase === 'fly'}
		<header class="top">
			<button class="round" onclick={() => (sheet = 'menu')} aria-label={t(lang, 'menu')}>
				<Icon name="menu" />
			</button>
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
			<div class="qhead">
				<span class="kind" class:ecl={prompt.type === 'eclipse'}>{t(lang, 'soloKind', { n: i + 1 })}</span>
			</div>
			<h2>{prompt.text}</h2>
			<form class="field" onsubmit={(e) => { e.preventDefault(); submit(); }}>
				<label for="resp" class="sr">{prompt.text}</label>
				<input id="resp" bind:this={inputEl} bind:value={answer} oninput={onType} placeholder={t(lang, 'placeholder')} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24" />
				<button type="submit" class="go" disabled={checking}>{checking ? '…' : t(lang, 'launch')}</button>
			</form>
			<div class="timer" class:low={time <= 5} aria-label="{time} {t(lang, 'secs')}">
				<span class="tline" aria-hidden="true"><i style="width:{(time / TIME) * 100}%"></i></span>
				<b>{time}</b>
			</div>
			{#if hint}
				<button class="sugg" onclick={acceptHint}>{t(lang, 'didYouMean')} <b>{hint}</b>?</button>
			{:else if err}<p class="err" role="alert">{err}</p>{/if}
		</section>
	{/if}

	<!-- What happened -->
	{#if phase === 'fly' && revealed && last}
		<section class="center reveal" aria-live="polite">
			<h3>{tierName(last.tier)}</h3>
			{#if last.answer}<p class="said-word">“{last.answer}”</p>{/if}
			<p class="gain">{t(lang, 'km', { pts: last.pts, km: fmt(last.pts * 1000) })}</p>
			<p class="quip">{last.valid ? t(lang, `q.${last.type}.${last.tier}`) : last.answer ? t(lang, 'unknownWord', { w: last.answer }) : t(lang, 'noAnswer')}</p>
		</section>
		<div class="bottom"><button class="play" onclick={next}>{i < 6 ? t(lang, 'continue') : t(lang, 'seeResult')}</button></div>
	{/if}

	<!-- Home -->
	{#if phase === 'home'}
		<header class="top">
			<button class="round" onclick={() => (sheet = 'menu')} aria-label={t(lang, 'menu')}>
				<Icon name="menu" />
			</button>
			<div class="row">
				<a class="chip" href={link('/mi/')} title={t(lang, 'streak')}><Icon name="fire" /> {streak}</a>
				<a class="round" href={link('/amigos/')} aria-label={t(lang, 'nav.friends')}><Icon name="trophy" /></a>
				<button class="round" onclick={() => (sheet = 'lang')} aria-label={t(lang, 'language')}>{lang.toUpperCase()}</button>
			</div>
		</header>
		<section class="center home">
			<h1><Logo /></h1>
			<p class="tag">{t(lang, 'tagline')}</p>
		</section>
		<div class="bottom col">
			<button class="play" onclick={start}>{playedToday ? t(lang, 'played') : t(lang, 'play')}</button>
			<!-- group mode: a real button, not a tiny link -->
			<a class="groupbtn" href={link('/grupo/')}><span class="gb-balls" aria-hidden="true"><i></i><i></i><i></i></span>{t(lang, 'group')}</a>
			<nav class="links">
				<button onclick={() => (sheet = 'how')}>{t(lang, 'how')}</button>
				<a href={link('/temas/')}>{t(lang, 'nav.themes').toUpperCase()}</a>
				<a href={link('/mi/')}>{t(lang, 'nav.mine').toUpperCase()}</a>
			</nav>
			<p class="foot">{#if pack}{t(lang, 'pack.label', { name: pack.name[lang] })} · <a href={link('/')}>{t(lang, 'nav.game')}</a>{:else}{t(lang, 'mission')} #{daily?.number} · {t(lang, 'next')} {countdown}{/if} · <a href={link('/privacidad/')}>{NOTICE[lang].privacy}</a> · <a href={link('/terminos/')}>{NOTICE[lang].terms}</a>{#if lang === 'fr'} · <a href={link('/fr/jeux-quotidiens/')}>Jeux quotidiens</a>{:else} · <a href={link('/como-se-juega/')}>Cómo se juega</a> · <a href={link('/juegos-diarios/')}>Juegos diarios</a>{/if}</p>
		</div>
	{/if}

	<!-- End, among the stars (Krillion-style summary) -->
	{#if phase === 'end'}
		<section class="endpage">
			<div class="endinner">
				<div class="endlogo"><Logo balloons={false} color="#f7efd8" /></div>
				<p class="eyebrow">{pack ? t(lang, 'pack.label', { name: pack.name[lang] }) : t(lang, 'complete', { n: daily?.number ?? 1 })}</p>
				<div class="bigscore"><b>{fmt(total * 1000)}</b><small>km</small></div>
				<p class="you">{t(lang, 'youAre')}</p>
				<h2>{t(lang, `rank.${rank}`)}</h2>

				<figure class="curve">
					<svg viewBox="0 0 320 120" aria-label={t(lang, 'better', { p: better })}>
						<path d={curve.area} fill="rgba(247,239,216,.12)" />
						<path d={curve.line} fill="none" stroke="#f7efd8" stroke-width="2" />
						{#each [0, 100, 200, 300, 400, 500, 600, 700] as v}
							<text x={(v / 700) * 316 + 2} y="116" text-anchor="middle">{v}</text>
						{/each}
						<line x1={(Math.min(total, 700) / 700) * 320} x2={(Math.min(total, 700) / 700) * 320} y1="8" y2="96" stroke="#f4b6c2" stroke-width="2" stroke-dasharray="3 4" />
						<circle cx={(Math.min(total, 700) / 700) * 320} cy="96" r="5" fill="#f4b6c2" />
						<text class="me" x={Math.min(300, Math.max(16, (Math.min(total, 700) / 700) * 320))} y="6" text-anchor="middle">{t(lang, 'you').toUpperCase()}</text>
					</svg>
					<figcaption>{t(lang, 'better', { p: better })}</figcaption>
				</figure>

				<h4 class="sect">{t(lang, 'flightLog')} <span>{t(lang, 'flightSub')}</span></h4>
				<div class="log">
					{#each results as r, k}
						<div class="col" style="animation-delay:{0.2 + k * 0.08}s">
							<div class="air">
								<span class="string" style="height:{8 + r.pts * 0.8}%"></span>
								<span class="bal" style="bottom:{8 + r.pts * 0.8}%; background:{r.valid ? TIER_FILL[r.tier] : 'rgba(255,255,255,.25)'}" title={String(r.pts)}></span>
							</div>
							<span class="num">{k + 1}</span>
							<span class="ans">{r.answer || '—'}</span>
						</div>
					{/each}
				</div>

				<h4 class="sect">{t(lang, 'levels')}</h4>
				<ul class="legend">
					{#each LEVELS as [tr, range]}
						<li class:on={results.some((r) => r.tier === tr)}>
							<i style="background:{TIER_FILL[tr]}"></i>
							<span class="rng">{range}</span>
							<b>{tierName(tr)}</b>
							<span class="d">{t(lang, `td.${tr}`)}</span>
						</li>
					{/each}
				</ul>

				{#if daily}
					<EndExtras {lang} {daily} {results} {saved} {plus} {countdown} copied={copiedText} onshare={share} oncopy={copyText} />
				{/if}
				<button class="textbtn" onclick={home}>{t(lang, 'home')}</button>
			</div>
		</section>
	{/if}

	<!-- Sheets -->
	{#if sheet}
		<div class="scrim" role="presentation" onclick={() => (sheet = null)}>
			<div class="sheet" role="dialog" aria-modal="true" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
				<div class="row between">
					<h2>{sheet === 'menu' ? t(lang, 'menu') : sheet === 'board' ? t(lang, 'board') : sheet === 'how' ? t(lang, 'how') : sheet === 'lang' ? t(lang, 'language') : sheet === 'settings' ? t(lang, 'set.title') : t(lang, 'unlimited')}</h2>
					<button class="round" onclick={() => { if (sheet === 'settings') saved = load(); sheet = null; }} aria-label={t(lang, 'close')}>×</button>
				</div>
				{#if sheet === 'menu'}
					<button class="item" onclick={() => (sheet = 'how')}>{t(lang, 'how')}</button>
					<a class="item" href={link('/mi/')}>{t(lang, 'nav.mine')}</a>
					<a class="item" href={link('/amigos/')}>{t(lang, 'nav.friends')}</a>
					<a class="item" href={link('/temas/')}>{t(lang, 'nav.themes')}</a>
					<a class="item" href={link('/archivo/')}>{t(lang, 'nav.archive')}</a>
					<a class="item" href={link('/grupo/')}>{t(lang, 'nav.group')}</a>
					<a class="item" href={link('/plus/')}>{t(lang, 'nav.plus')}</a>
					<button class="item" onclick={() => (sheet = 'settings')}>{t(lang, 'set.title')}</button>
					<button class="item" onclick={() => (sheet = 'lang')}>{t(lang, 'language')} · {LANGS.find((l) => l.code === lang)?.label}</button>
					{#if phase !== 'home'}<button class="item" onclick={home}>{t(lang, 'home')}</button>{/if}
				{:else if sheet === 'how'}
					{#each [1, 2, 3, 4] as n}
						<div class="step"><span>{n}</span><p>{t(lang, `how.${n}`)}</p></div>
					{/each}
				{:else if sheet === 'board'}
					<p>{t(lang, 'board.soon')}</p>
					<span class="chip"><Icon name="fire" /> {t(lang, 'streak')}: {streak}</span>
				{:else if sheet === 'settings'}
					<Settings {lang} />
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
		/* The sky fills the whole phone, also behind the browser's see-through bars:
		   100lvh is the full screen height; buttons stay in the visible part (--under) */
		--under: calc(100lvh - 100svh);
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		height: 100vh;
		height: 100lvh;
		overflow: clip;
		contain: strict;
		background: #f7e4d8;
		font-family: 'Patrick Hand', 'Comic Sans MS', system-ui, sans-serif;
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
	.cloud { position: absolute; height: auto; opacity: 0.95; }
	.hills { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: 160px; }
	.balloon { position: relative; height: 150px; display: flex; justify-content: center; transition: width 0.25s; }
	.balloon > svg { position: absolute; inset: 0 0 auto; width: 100%; height: 150px; overflow: visible; }
	.balloon .basket { position: absolute; left: 50%; top: 125px; width: 30px; transform: translateX(-50%); }
	.balloon .basket svg { display: block; width: 100%; overflow: visible; }
	.balloon span {
		position: relative;
		margin-top: 36px;
		max-width: 80%;
		height: 32px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 22px;
		color: var(--ink);
	}
	.endlogo { width: 150px; margin-bottom: 14px; animation: rise 0.5s ease-out both; }
	.moon {
		position: absolute;
		right: 14%;
		bottom: 4250px;
		width: 96px;
		height: 96px;
		border-radius: 50%;
		background: #f7efd8;
	}
	.moon.dim { opacity: 0; transition: opacity 0.8s; }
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
		font-weight: 400;
		letter-spacing: 0.05em;
		color: rgba(63, 51, 71, 0.55);
	}
	.tier.night span { color: rgba(255, 255, 255, 0.65); }
	.tier.crossed span { animation: flash 0.7s ease-out both; }
	.tier.hit { border-top: 2px solid #fff; }
	.tier.hit span { color: #fff; }
	/* The balloon */
	.flyer {
		position: absolute;
		left: 0;
		right: 0;
		bottom: calc(150px + var(--under, 0px));
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
		will-change: transform;
	}
	.flyer.idle { bottom: calc(190px + var(--under, 0px)); animation: float 3.2s ease-in-out infinite; }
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
		font-weight: 400;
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
		font-weight: 400;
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
		font-weight: 400;
		line-height: 1;
		letter-spacing: -0.01em;
	}
	.score small {
		font-size: 11px;
		font-weight: 400;
		letter-spacing: 0.05em;
	}
	.qn {
		min-width: 42px;
		height: 42px;
		padding: 0 12px;
		border-radius: 999px;
		display: grid;
		place-items: center;
		background: rgba(255, 255, 255, 0.85);
		font-weight: 400;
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
		font-weight: 400;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #c9953a;
	}
	.kind.ecl { color: #c4637a; }
	.ask h2 {
		margin: 10px 0 18px;
		font-size: clamp(25px, 6vw, 32px);
		font-weight: 400;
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
		font: 400 22px 'Patrick Hand', sans-serif;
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
		font-weight: 400;
		letter-spacing: 0.05em;
		transition: transform 0.15s;
	}
	.go:active { transform: scale(0.94); }
	.err {
		margin: 10px 0 0;
		font-size: 13px;
		color: var(--soft);
	}
	.err { color: #c4637a; font-weight: 400; }
	.reveal { top: 20%; }
	.reveal h3 {
		margin: 0;
		font-size: clamp(44px, 12vw, 68px);
		font-weight: 400;
		letter-spacing: 0.05em;
		line-height: 1;
		color: #fff;
		animation: pop 0.55s cubic-bezier(0.2, 0.9, 0.3, 1.3) both;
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
		bottom: calc(var(--under, 0px) + max(22px, env(safe-area-inset-bottom)));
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
		font-weight: 400;
		letter-spacing: 0.05em;
		box-shadow: 0 5px 0 rgba(0, 0, 0, 0.18);
		transition: transform 0.12s, box-shadow 0.12s;
	}
	.play:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.18); }
	.groupbtn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; width: min(100%, 280px); height: 50px; margin-top: -2px; border: 2.5px solid var(--ink); border-radius: 999px; background: #f4b6c2; color: var(--ink); font-size: 15px; letter-spacing: 0.05em; text-decoration: none; box-shadow: 0 4px 0 rgba(63, 51, 71, 0.25); }
	.groupbtn:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(63, 51, 71, 0.25); }
	.gb-balls { display: inline-flex; }
	.gb-balls i { width: 13px; height: 15px; margin-left: -4px; border: 2px solid var(--ink); border-radius: 50% 50% 45% 45%; background: #f6c9a8; }
	.gb-balls i:nth-child(2) { background: #fff; transform: translateY(-3px); }
	.gb-balls i:nth-child(3) { background: #b7a5ea; }
	.home { top: 15%; animation: in 0.6s ease-out both; }
	.home h1 { width: min(86%, 340px); margin: 0; }
	.tag {
		margin: 14px 0 0;
		font-size: clamp(17px, 4.2vw, 21px);
		color: var(--ink);
	}
	.links { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; max-width: 340px; white-space: nowrap; }
	.links button {
		border: 0;
		background: none;
		color: var(--ink);
		font-size: 12px;
		font-weight: 400;
		letter-spacing: 0.05em;
		opacity: 0.75;
	}
	.foot {
		margin: 0;
		font-size: 11px;
		letter-spacing: 0.05em;
		color: var(--ink);
		opacity: 0.6;
	}
	.you { margin: 14px 0 0; font-size: 16px; letter-spacing: 0.05em; animation: rise 0.4s ease-out 0.15s both; }
	.textbtn {
		margin-top: 12px;
		border: 0;
		background: none;
		color: #fff;
		font-size: 12px;
		font-weight: 400;
		letter-spacing: 0.05em;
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
	.sheet h2 { margin: 0; font-size: 22px; font-weight: 400; }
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
		font-weight: 400;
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
		font-weight: 400;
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
	/* last seconds: red glow on the sides and the balloon losing air */
	.danger { position: fixed; inset: 0; z-index: 3; pointer-events: none; box-shadow: inset 0 0 0 0 rgba(232, 80, 96, 0); animation: alarm 1s ease-in-out infinite; }
	@keyframes alarm { 0%, 100% { box-shadow: inset 0 0 40px 6px rgba(232, 80, 96, 0.25); } 50% { box-shadow: inset 0 0 120px 34px rgba(232, 80, 96, 0.55); } }
	.balloon { transform: scale(var(--air, 1)); transform-origin: 50% 85%; transition: transform 0.9s ease-in, width 0.25s; }
	.balloon.deflate svg { animation: wobble 0.35s ease-in-out infinite; transform-origin: 50% 70%; }
	@keyframes wobble { 0%, 100% { transform: rotate(-2.5deg) scaleX(0.97); } 50% { transform: rotate(2.5deg) scaleY(0.96); } }
	@media (prefers-reduced-motion: reduce) { .danger, .balloon.deflate svg { animation: none; } .danger { box-shadow: inset 0 0 60px 14px rgba(232, 80, 96, 0.35); } }
	/* question header: kind + seconds left */
	.qhead { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
	.qhead .kind { text-align: left; }
	.timer { align-self: stretch; width: 100%; margin-top: 12px; text-align: center; }
	.timer b { display: block; margin-top: 4px; font-size: 26px; font-weight: 400; line-height: 1; color: var(--ink); }
	.timer.low b { color: var(--rose); animation: beat 1s ease-in-out infinite; }
	@keyframes beat { 50% { transform: scale(1.18); } }
	.tline { display: block; width: 100%; height: 8px; box-sizing: border-box; border: 2px solid var(--ink); border-radius: 999px; overflow: hidden; background: rgba(255, 255, 255, 0.6); }
	.tline i { display: block; height: 100%; background: #f6c9a8; transition: width 1s linear; }
	.timer.low .tline i { background: var(--rose); }
	.ask h2 { margin-top: 4px; }
	.sugg {
		margin: 12px 0 0;
		padding: 9px 16px;
		border: 2px dashed var(--ink);
		border-radius: 999px;
		background: #fff3e8;
		color: var(--ink);
		font: 400 18px 'Patrick Hand', sans-serif;
		animation: pop 0.3s ease-out both;
	}
	.sugg b { font-weight: 400; text-decoration: underline; text-decoration-thickness: 2px; }
	/* after each answer: a card with the spectrum and what people said most */
	.center.reveal {
		top: 13%;
		padding: 18px 20px 16px;
		border-radius: 26px;
		background: rgba(255, 250, 246, 0.96);
		box-shadow: 0 12px 30px rgba(20, 21, 47, 0.18);
		color: var(--ink);
		align-items: center;
		text-align: center;
		animation: in 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	.center.reveal h3 { margin: 0; min-width: 0; overflow-wrap: anywhere; font-size: clamp(30px, 9vw, 46px); font-weight: 400; letter-spacing: 0.12em; line-height: 1; color: var(--ink); animation: pop 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.3) both; }
	.center.reveal .quip { margin: 10px 0 0; font-size: 17px; letter-spacing: 0.04em; color: var(--soft); opacity: 1; animation: none; }
	.said-word { margin: 10px 0 0; font-size: 26px; overflow-wrap: anywhere; }
	.gain { margin: 8px 0 0; font-size: 21px; letter-spacing: 0.04em; color: #c9953a; animation: pop 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.3) 0.15s both; }
	/* end page */
	.endpage { position: absolute; inset: 0; z-index: 20; padding-bottom: var(--under, 0px); overflow-y: auto; overscroll-behavior: contain; color: #f7efd8; }
	.endinner { width: min(100% - 32px, 440px); margin: 0 auto; padding: max(28px, env(safe-area-inset-top)) 0 48px; display: flex; flex-direction: column; align-items: center; text-align: center; }
	.endpage .endlogo { width: 120px; margin-bottom: 10px; }
	.eyebrow { margin: 0; font-size: 14px; letter-spacing: 0.12em; opacity: 0.75; }
	.bigscore { display: flex; align-items: baseline; gap: 8px; margin-top: 6px; animation: pop 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.3) 0.15s both; }
	.bigscore b { font-size: clamp(54px, 16vw, 78px); font-weight: 400; line-height: 1; }
	.bigscore small { font-size: 20px; }
	.endpage .you { margin: 14px 0 0; font-size: 16px; letter-spacing: 0.1em; }
	.endpage h2 { margin: 2px 0 0; font-size: clamp(34px, 9vw, 46px); font-weight: 400; line-height: 1.05; color: #f2c55b; animation: pop 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.3) 0.3s both; }
	.curve { width: 100%; margin: 26px 0 0; }
	.curve svg { width: 100%; height: auto; overflow: visible; }
	.curve text { fill: rgba(247, 239, 216, 0.55); font: 400 11px 'Patrick Hand', sans-serif; }
	.curve text.me { fill: #f4b6c2; font-size: 14px; }
	.curve figcaption { margin-top: 8px; font-size: 15px; letter-spacing: 0.06em; color: #8fc1e8; }
	.sect { width: 100%; margin: 30px 0 10px; padding-bottom: 6px; border-bottom: 1px dashed rgba(247, 239, 216, 0.3); font-size: 15px; font-weight: 400; letter-spacing: 0.1em; text-align: left; }
	.sect span { margin-left: 8px; font-size: 13px; opacity: 0.55; letter-spacing: 0.04em; }
	.log { width: 100%; display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
	.log .col { display: flex; flex-direction: column; align-items: center; min-width: 0; animation: rise 0.4s ease-out both; }
	.log .air { position: relative; width: 100%; height: 170px; border-bottom: 1.5px solid rgba(247, 239, 216, 0.35); }
	.log .string { position: absolute; left: 50%; bottom: 0; width: 1.5px; background: rgba(247, 239, 216, 0.5); }
	.log .bal { position: absolute; left: 50%; width: 22px; height: 27px; margin-left: -11px; border-radius: 50% 50% 46% 46%; border: 2px solid #f7efd8; }
	.log .num { margin-top: 4px; font-size: 13px; opacity: 0.55; }
	.log .ans { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
	.legend { width: 100%; list-style: none; margin: 0 0 26px; padding: 0; display: grid; }
	.legend li { display: grid; grid-template-columns: 14px 46px auto 1fr; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid rgba(247, 239, 216, 0.12); text-align: left; font-size: 15px; opacity: 0.55; }
	.legend li.on { opacity: 1; }
	.legend i { width: 14px; height: 17px; border-radius: 50% 50% 46% 46%; }
	.legend .rng { font-size: 13px; opacity: 0.7; }
	.legend b { font-weight: 400; letter-spacing: 0.05em; }
	.legend .d { font-size: 14px; opacity: 0.8; }
	@keyframes pulse { 50% { transform: scale(1.15); } }
	@keyframes grow { from { transform: scaleX(0); } }
	@keyframes slide { from { left: 50%; opacity: 0; } }
	.buddy { position: absolute; left: calc(50% - 118px); top: 34px; animation: bob 2.8s ease-in-out infinite; }
	a.round, button.round { display: grid; place-items: center; text-decoration: none; }
	a.chip { color: var(--ink); text-decoration: none; }
	a.item { display: flex; align-items: center; text-decoration: none; }
	.links a { color: var(--ink); text-decoration: none; font-size: 12px; letter-spacing: 0.05em; opacity: 0.75; }
	.foot a { color: inherit; }
	@keyframes bob { 50% { transform: translateY(-8px) rotate(4deg); } }
	@media (prefers-reduced-motion: reduce) {
		.star, .flyer.idle { animation: none; }
	}
	@media (max-height: 680px) {
		.center.reveal { top: 9%; padding-top: 12px; }
		.ask { top: 12%; }
		.home { top: 10%; }
	}
</style>
