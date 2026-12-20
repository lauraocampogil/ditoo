<script lang="ts">
	import { onMount } from 'svelte';
	import { link } from '../../lib/nav';
	import PageShell from '../../lib/components/PageShell.svelte';
	import { t, detectLang } from '../../lib/i18n';
	import { load, type Saved } from '../../lib/game/storage';
	import { dayNumber } from '../../lib/game/daily';
	import { cachedPlus, checkPlus } from '../../lib/plus';
	import type { Lang } from '../../lib/game/types';

	let lang = $state<Lang>('es');
	let saved = $state<Saved | null>(null);
	let plus = $state(false);
	const today = dayNumber();
	const days = Array.from({ length: today - 1 }, (_, k) => today - 1 - k);
	const scoreOf = (d: number) => saved?.days[`${lang}-${d}`]?.reduce((s, r) => s + r.pts, 0);

	onMount(() => {
		saved = load();
		lang = saved.lang ?? detectLang();
		document.documentElement.lang = lang;
		plus = cachedPlus();
		checkPlus().then((v) => (plus = v));
	});
</script>

<svelte:head><title>{t(lang, 'archive.title')} · Ditoo</title></svelte:head>

<PageShell {lang} eyebrow={t(lang, 'archive.eyebrow')} title={t(lang, 'archive.title')}>
	{#if !days.length}
		<p class="note">{t(lang, 'archive.empty')}</p>
	{:else}
		<div class="grid">
			{#each days as d}
				{@const sc = scoreOf(d)}
				<a class="day" class:done={sc != null} href={plus || sc != null ? link('/') + `?dia=${d}` : link('/plus/')}>
					<b>#{d}</b>
					<span>{sc != null ? `${sc} km` : plus ? t(lang, 'archive.play') : 'Ditoo+'}</span>
				</a>
			{/each}
		</div>
	{/if}
	{#if !plus}
		<a class="btn pink" href={link('/plus/')}>{t(lang, 'plus.locked')} · 5 €</a>
	{/if}
</PageShell>

<style>
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 10px; margin-top: 18px; }
	.day { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 14px 8px; border: 2px solid #3f3347; border-radius: 18px; background: rgba(255, 250, 246, 0.92); color: #3f3347; text-decoration: none; }
	.day b { font-size: 22px; font-weight: 400; }
	.day span { font-size: 15px; opacity: 0.75; }
	.day.done { background: #f6c9a8; }
</style>
