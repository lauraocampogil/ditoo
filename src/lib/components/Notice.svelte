<script lang="ts">
	import { onMount } from 'svelte';
	import { link } from '../nav';
	import { NOTICE } from '../legal';
	import { detectLang } from '../i18n';
	import { load } from '../game/storage';
	import type { Lang } from '../game/types';

	const KEY = 'ditoo:notice';
	let show = $state(false);
	let lang = $state<Lang>('es');

	onMount(() => {
		try {
			if (localStorage.getItem(KEY)) return;
		} catch {
			return;
		}
		lang = load().lang ?? detectLang();
		show = true;
	});

	function ok() {
		show = false;
		try {
			localStorage.setItem(KEY, '1');
		} catch {
			/* storage unavailable */
		}
	}
</script>

{#if show}
	<div class="notice" role="region" aria-label={NOTICE[lang].more}>
		<p>{NOTICE[lang].text} <a href={link('/privacidad/')}>{NOTICE[lang].more}</a></p>
		<button onclick={ok}>{NOTICE[lang].ok}</button>
	</div>
{/if}

<style>
	.notice {
		position: fixed;
		z-index: 50;
		left: 50%;
		bottom: max(12px, env(safe-area-inset-bottom));
		transform: translateX(-50%);
		width: min(100% - 24px, 520px);
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px 10px 16px;
		border: 2px solid #3f3347;
		border-radius: 18px;
		background: #fffaf6;
		color: #3f3347;
		box-shadow: 0 8px 22px rgba(63, 51, 71, 0.18);
		font-family: 'Patrick Hand', cursive;
	}
	p { margin: 0; flex: 1; font-size: 15px; line-height: 1.3; }
	a { color: inherit; }
	button {
		font: inherit;
		font-size: 16px;
		padding: 6px 16px;
		border: 2px solid #3f3347;
		border-radius: 999px;
		background: #3f3347;
		color: #fff;
		cursor: pointer;
	}
</style>
