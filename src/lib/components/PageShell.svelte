<script lang="ts">
	import type { Snippet } from 'svelte';
	import { link } from '../nav';
	import Logo from './Logo.svelte';
	import { onMount } from 'svelte';
	// the phone's top bar takes the colour of the sky at the top of these pages
	onMount(() => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#d6c4e6'));
	import { t } from '../i18n';
	import { NOTICE } from '../legal';
	import type { Lang } from '../game/types';

	let { lang, eyebrow, title, sub = '', compact = false, children }: { lang: Lang; eyebrow: string; title: string; sub?: string; compact?: boolean; children: Snippet } = $props();
	const links = [
		['nav.mine', '/mi/'],
		['nav.friends', '/amigos/'],
		['nav.themes', '/temas/'],
		['nav.group', '/grupo/']
	];
</script>

<div class="shell" class:compact>
	<svg class="cloud c1" viewBox="0 0 100 46" aria-hidden="true"><use href="#dt-cloud" /></svg>
	<svg class="cloud c2" viewBox="0 0 100 46" aria-hidden="true"><use href="#dt-cloud" /></svg>
	<nav class="top">
		<a class="back" href={link('/')}>{t(lang, 'nav.back')}</a>
		<div class="links">
			{#each links as [k, href]}<a href={link(href)}>{t(lang, k)}</a>{/each}
		</div>
	</nav>
	<main class="col">
		{#if !compact}
			<a class="logo" href={link('/')} aria-label="Ditoo"><Logo balloons={false} /></a>
			<p class="eyebrow">{eyebrow}</p>
			<h1>{title}</h1>
			{#if sub}<p class="sub">{sub}</p>{/if}
		{/if}
		{@render children()}
		{#if !compact}<p class="legal"><a href={link('/privacidad/')}>{NOTICE[lang].privacy}</a> · <a href={link('/terminos/')}>{NOTICE[lang].terms}</a>{#if lang === 'fr'} · <a href={link('/fr/krillion-en-francais/')}>Krillion en français</a> · <a href={link('/fr/jeux-quotidiens/')}>Jeux quotidiens</a>{:else} · <a href={link('/como-se-juega/')}>Cómo se juega</a> · <a href={link('/juegos-diarios/')}>Juegos diarios</a> · <a href={link('/juegos-como-wordle/')}>Juegos como Wordle</a> · <a href={link('/juegos-para-jugar-en-clase/')}>Juegos para clase</a> · <a href={link('/krillion-en-espanol/')}>Krillion en español</a>{/if} · Unix Creative Studio</p>{/if}
	</main>
	{#if !compact}<svg class="hills" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true">
		<g filter="url(#dt-rough2)" stroke="#3f3347" stroke-width="2.5" stroke-linejoin="round">
			<path d="M-10 70 C 60 24 150 26 230 64 C 280 40 350 36 410 60 L 410 160 L -10 160 Z" fill="#f2b8a6" vector-effect="non-scaling-stroke" />
			<path d="M-10 110 C 80 70 160 76 240 104 C 300 86 370 88 410 100 L 410 160 L -10 160 Z" fill="#e8998c" vector-effect="non-scaling-stroke" />
		</g>
	</svg>{/if}
</div>

<style>
	.shell {
		position: relative;
		min-height: 100vh;
		min-height: 100dvh;
		padding-bottom: 150px;
		overflow-x: hidden;
		background: linear-gradient(to top, #f7e4d8 0%, #f4d3cf 35%, #ecc6d6 70%, #d6c4e6 100%);
		color: #3f3347;
	}
	.cloud { position: absolute; z-index: 0; width: 90px; opacity: 0.55; pointer-events: none; }
	.c1 { right: 6%; top: 96px; }
	.c2 { left: 4%; top: 320px; width: 64px; }
	.top { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 16px 18px; }
	.top a { color: #3f3347; text-decoration: none; font-size: 17px; }
	.links { display: flex; flex-wrap: wrap; gap: 6px; }
	.links a { padding: 6px 12px; border-radius: 999px; background: rgba(255, 255, 255, 0.6); font-size: 15px; }
	.links a:hover, .back:hover { text-decoration: underline; }
	.col { position: relative; z-index: 2; width: min(100% - 32px, 620px); margin: 0 auto; padding-top: 10px; }
	.logo { display: block; width: 110px; }
	.eyebrow { margin: 26px 0 0; font-size: 14px; letter-spacing: 0.12em; color: #8a6f8f; }
	h1 { margin: 4px 0 0; font-size: clamp(44px, 11vw, 64px); font-weight: 400; line-height: 1; }
	.sub { margin: 12px 0 0; font-size: 19px; color: #6e5d74; }
	.hills { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: 130px; pointer-events: none; }
	.legal { margin: 28px 0 0; font-size: 14px; opacity: 0.7; }
	.legal a { color: inherit; }
	/* shared card styles for the pages */
	.col :global(.card) { margin-top: 22px; padding: 22px; border-radius: 24px; background: rgba(255, 250, 246, 0.92); box-shadow: 0 10px 26px rgba(63, 51, 71, 0.1); }
	.col :global(.card h2) { margin: 0; font-size: 26px; font-weight: 400; }
	.col :global(.card p) { margin: 8px 0 0; font-size: 17px; line-height: 1.4; color: #6e5d74; }
	.col :global(.btn) { display: inline-flex; align-items: center; justify-content: center; gap: 8px; margin-top: 16px; padding: 14px 26px; border: 0; border-radius: 999px; background: #3f3347; color: #fff; font: 400 17px 'Patrick Hand', sans-serif; letter-spacing: 0.08em; text-decoration: none; box-shadow: 0 5px 0 rgba(0, 0, 0, 0.18); cursor: pointer; }
	.col :global(.btn:active) { transform: translateY(3px); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.18); }
	.col :global(.btn.soft) { background: #fff; color: #3f3347; border: 2px solid #3f3347; box-shadow: 0 4px 0 rgba(63, 51, 71, 0.25); }
	.col :global(.btn.pink) { background: #e8738a; }
	.col :global(.sect) { margin: 34px 0 10px; padding-bottom: 6px; border-bottom: 1.5px dashed rgba(63, 51, 71, 0.3); font-size: 15px; font-weight: 400; letter-spacing: 0.12em; color: #8a6f8f; }
	.col :global(.note) { margin: 10px 0 0; font-size: 15px; color: #8a6f8f; }
	.col :global(input.text) { width: 100%; height: 48px; padding: 0 14px; border: 2px solid #3f3347; border-radius: 14px; background: #fff; color: #3f3347; font: 400 19px 'Patrick Hand', sans-serif; outline: none; }
	/* during a game: no logo, title or hills, so the question and the input fit on a phone */
	.shell.compact { padding-bottom: 24px; }
	.shell.compact .top { padding: 10px 14px; }
	.shell.compact .links, .shell.compact .cloud { display: none; }
	.shell.compact .col { padding-top: 0; }
	@media (max-width: 520px) {
		.top { padding: 12px 14px; gap: 8px; }
		.links a { font-size: 14px; padding: 5px 10px; }
		.logo { width: 84px; }
		.eyebrow { margin-top: 14px; }
		h1 { font-size: 40px; }
		.col :global(.card) { margin-top: 16px; padding: 18px; }
		.col :global(.sect) { margin-top: 24px; }
	}
</style>
