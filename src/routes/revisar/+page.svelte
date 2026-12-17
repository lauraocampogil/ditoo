<script lang="ts">
	// Owner-only review: every day of the bank, its 7 prompts and how many answers each knows.
	import { onMount } from 'svelte';
	import { link } from '../../lib/nav';
	import PageShell from '../../lib/components/PageShell.svelte';
	import { getDaily, dayNumber, TOTAL_DAYS } from '../../lib/game/daily';
	import { isOwner } from '../../lib/plus';
	import { signInWithGoogle } from '../../lib/supabase';
	import type { Lang } from '../../lib/game/types';

	let lang = $state<Lang>('es');
	let owner = $state<boolean | null>(null);
	const today = dayNumber();
	const days = Array.from({ length: TOTAL_DAYS + 3 }, (_, k) => today - 1 + k).filter((d) => d >= 1);
	const date = (d: number) => {
		const t = new Date();
		t.setDate(t.getDate() + (d - today));
		return t.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
	};
	onMount(() => {
		isOwner().then((v) => (owner = v));
	});
</script>

<svelte:head><title>Revisar · Ditoo</title><meta name="robots" content="noindex" /></svelte:head>

<PageShell lang="es" eyebrow="SOLO PARA TI" title="Revisar preguntas">
	{#if owner === false}
		<p>Inicia sesión con tu cuenta de Ditoo.</p>
		<button class="btn" onclick={() => signInWithGoogle()}>CONTINUAR CON GOOGLE</button>
	{:else if owner}
		<div class="langs">
			{#each ['es', 'fr', 'en'] as l}<button class:on={lang === l} onclick={() => (lang = l as Lang)}>{l.toUpperCase()}</button>{/each}
		</div>
		{#each days as d}
			{@const dl = getDaily(lang, d)}
			<section class="card day" class:today={d === today}>
				<header>
					<b>#{d}</b>
					<span>{date(d)}{d === today ? ' · HOY' : ''}</span>
					<a class="btn" href={link('/') + `?dia=${d}`}>JUGAR</a>
				</header>
				<ol>
					{#each dl.prompts as p}
						<li>{p.text} <small>{p.answers.length} respuestas</small></li>
					{/each}
				</ol>
			</section>
		{/each}
	{/if}
</PageShell>

<style>
	.langs { display: flex; gap: 6px; margin-bottom: 14px; }
	.langs button { font: inherit; padding: 4px 12px; border-radius: 999px; border: 2px solid #3f3347; background: #fffaf6; color: #3f3347; cursor: pointer; }
	.langs button.on { background: #3f3347; color: #fff; }
	.day { margin-bottom: 12px; }
	.day.today { outline: 3px solid #f4b6c2; }
	header { display: flex; align-items: center; gap: 10px; }
	header b { font-size: 24px; font-weight: 400; }
	header span { flex: 1; opacity: 0.7; }
	header .btn { padding: 8px 14px; font-size: 15px; }
	ol { margin: 10px 0 0; padding-left: 22px; }
	li { font-size: 17px; margin: 3px 0; }
	small { opacity: 0.55; }
</style>
