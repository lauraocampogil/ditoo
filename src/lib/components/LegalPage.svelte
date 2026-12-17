<script lang="ts">
	import { onMount } from 'svelte';
	import PageShell from './PageShell.svelte';
	import { detectLang } from '../i18n';
	import { load } from '../game/storage';
	import { NOTICE, type LegalDoc } from '../legal';
	import type { Lang } from '../game/types';

	let { docs }: { docs: Record<Lang, LegalDoc> } = $props();
	let lang = $state<Lang>('es');
	const doc = $derived(docs[lang]);

	onMount(() => {
		const q = new URLSearchParams(location.search).get('lang');
		lang = q === 'es' || q === 'fr' || q === 'en' ? q : (load().lang ?? detectLang());
		document.documentElement.lang = lang;
	});
</script>

<svelte:head><title>{doc.title} · Ditoo</title></svelte:head>

<PageShell {lang} eyebrow={doc.eyebrow} title={doc.title} sub={doc.updated}>
	<div class="langs">
		{#each ['es', 'fr', 'en'] as l}<button class:on={lang === l} onclick={() => (lang = l as Lang)}>{l.toUpperCase()}</button>{/each}
	</div>
	<p class="by">{NOTICE[lang].by}</p>
	<article class="card legal">
		{#each doc.sections as s}
			<h2>{s.h}</h2>
			{#each s.p as p}<p>{p}</p>{/each}
		{/each}
	</article>
</PageShell>

<style>
	.langs { display: flex; gap: 6px; margin: 4px 0 14px; }
	.langs button { font: inherit; font-size: 15px; padding: 4px 12px; border-radius: 999px; border: 2px solid #3f3347; background: rgba(255, 255, 255, 0.6); color: #3f3347; cursor: pointer; }
	.langs button.on { background: #3f3347; color: #fff; }
	.by { margin: 0; font-size: 18px; }
	.legal h2 { font-size: 21px; margin: 18px 0 4px; }
	.legal h2:first-child { margin-top: 0; }
	.legal p { margin: 0 0 8px; font-size: 17px; line-height: 1.45; }
</style>
