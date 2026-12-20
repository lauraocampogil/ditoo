<script lang="ts">
	import { onMount } from 'svelte';
	import '@fontsource/patrick-hand/latin-400.css';
	import '@fontsource/patrick-hand/latin-ext-400.css';
	import favicon from '#lib/assets/favicon.svg';
	import { load } from '../lib/game/storage';
	import Notice from '../lib/components/Notice.svelte';
	import { tap, warmSound } from '../lib/sound';
	import { initAnalytics, identify } from '../lib/analytics';
	import { loadAds } from '../lib/ads';
	import { getSession } from '../lib/supabase';
	import type { LayoutProps } from './$types';
	import { page } from '$app/state';
	import { SEO_PAGES } from '../lib/seo/pages';

	let { children }: LayoutProps = $props();

	// default search info for every page that doesn't bring its own (the /seo pages do)
	const SITE = 'https://playditoo.com';
	const DESC = 'Ditoo es un juego de palabras diario gratis: 7 preguntas, 25 segundos cada una. Cuanto más rara sea tu respuesta correcta, más alto vuela tu globo. En español, francés e inglés.';
	// the home page runs only in the browser; its search info is added to the HTML at build time (hooks.server.ts)
	const own = $derived(page.url.pathname === '/' || SEO_PAGES.some((p) => p.path === page.url.pathname));

	onMount(() => {
		// soft pop on every button and button-like link
		// The sound is queued after the click, so pages and buttons react instantly.
		const onTap = (e: MouseEvent) => {
			const el = (e.target as HTMLElement | null)?.closest('button, a.btn, a.act, a.item, .langs button');
			if (el && !(el as HTMLButtonElement).disabled) setTimeout(tap, 0);
		};
		document.addEventListener('click', onTap);
		warmSound();
		// Analytics loads once the page is idle, so it never slows the first tap
		const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1200));
		// ads after the page is ready, never for Ditoo+ players
		idle(() => loadAds());
		idle(() => initAnalytics().then(() => getSession().then((s) => identify(s?.user.id))));
		// Hand-drawn "boiling" lines: switch the noise seed a few times a second
		const light = load().settings.light || matchMedia('(prefers-reduced-motion: reduce)').matches;
		document.documentElement.classList.toggle('light', light);
		if (light) return;
		let seed = 1;
		const id = setInterval(() => {
			seed = (seed % 3) + 1;
			document.querySelectorAll('.boil').forEach((b) => b.setAttribute('seed', String(seed)));
		}, 140);
		return () => clearInterval(id);
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	{#if !own}
		<meta name="description" content={DESC} />
		<link rel="canonical" href={SITE + page.url.pathname} />
		<meta property="og:url" content={SITE + page.url.pathname} />
		<meta property="og:title" content="Ditoo · Di lo que nadie más diría" />
		<meta property="og:description" content="7 preguntas al día. Cuanto más rara tu respuesta, más alto vuelas. ES · FR · EN" />
	{/if}
</svelte:head>


<svg class="defs" aria-hidden="true">
	<filter id="dt-rough" x="-25%" y="-25%" width="150%" height="150%"><feTurbulence class="boil" type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="1" /><feDisplacementMap in="SourceGraphic" scale="3.5" /></filter>
	<filter id="dt-rough2" x="-10%" y="-25%" width="120%" height="150%"><feTurbulence class="boil" type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="1" /><feDisplacementMap in="SourceGraphic" scale="5" /></filter>
	<symbol id="dt-cloud" viewBox="0 0 100 46"><path filter="url(#dt-rough)" d="M10 40 C 0 40 0 24 14 24 C 14 10 34 6 40 18 C 46 4 70 6 70 22 C 86 18 96 40 80 40 Z" fill="#fff" stroke="#3f3347" stroke-width="2.2" stroke-linejoin="round" /></symbol>
</svg>

{@render children()}
<Notice />

<style>
	:global(html, body) {
		margin: 0;
		height: 100%;
		background: #f7e4d8;
		color: #3f3347;
		font-family: 'Patrick Hand', 'Comic Sans MS', system-ui, sans-serif;
		-webkit-font-smoothing: antialiased;
		overscroll-behavior: none;
	}
	:global(*) {
		box-sizing: border-box;
	}
	:global(button) {
		font: inherit;
	}
	:global(.defs) {
		position: absolute;
		width: 0;
		height: 0;
	}
	:global(html.light *) {
		animation-duration: 0.01ms !important;
		animation-iteration-count: 1 !important;
	}
</style>
