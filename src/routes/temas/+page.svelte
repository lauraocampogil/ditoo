<script lang="ts">
	import { onMount } from 'svelte';
	import { link } from '../../lib/nav';
	import PageShell from '../../lib/components/PageShell.svelte';
	import { t, detectLang } from '../../lib/i18n';
	import { load, type Saved } from '../../lib/game/storage';
	import { PACKS } from '../../lib/data/packs';
	import type { Lang } from '../../lib/game/types';

	let lang = $state<Lang>('es');
	let saved = $state<Saved | null>(null);
	const fmt = (n: number) => n.toLocaleString(lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES');

	onMount(() => {
		saved = load();
		lang = saved.lang ?? detectLang();
		document.documentElement.lang = lang;
	});
</script>

<svelte:head><title>{t(lang, 'themes.title')} · Ditoo</title></svelte:head>

<PageShell {lang} eyebrow={t(lang, 'themes.eyebrow')} title={t(lang, 'themes.title')} sub={t(lang, 'themes.sub')}>
	{#each PACKS as p}
		{@const done = saved?.packs[`${lang}-${p.id}`]}
		<a class="card pack" href={link('/') + `?tema=${p.id}`} style="--c:{p.color}">
			<span class="dot"></span>
			<div>
				<h2>{p.name[lang]}</h2>
				<p>{p.blurb[lang]}</p>
				<p class="note">{done ? t(lang, 'themes.done', { km: fmt(done.reduce((s, r) => s + r.pts, 0) * 1000) }) : t(lang, 'themes.notDone')}</p>
			</div>
			<span class="btn">{done ? t(lang, 'themes.again') : t(lang, 'themes.play')} →</span>
		</a>
	{/each}
</PageShell>

<style>
	.pack { display: grid; grid-template-columns: 44px 1fr auto; gap: 16px; align-items: center; color: inherit; text-decoration: none; transition: transform 0.15s; }
	.pack:hover { transform: translateY(-2px); }
	.dot { width: 40px; height: 48px; border-radius: 50% 50% 46% 46%; background: var(--c); border: 2.5px solid #3f3347; }
	.pack :global(.btn) { margin-top: 0; }
	@media (max-width: 520px) {
		.pack { grid-template-columns: 36px 1fr; }
		.pack :global(.btn) { grid-column: 1 / -1; }
	}
</style>
