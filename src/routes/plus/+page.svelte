<script lang="ts">
	import { onMount } from 'svelte';
	import type { Session } from '@supabase/supabase-js';
	import { link } from '../../lib/nav';
	import PageShell from '../../lib/components/PageShell.svelte';
	import { t, detectLang } from '../../lib/i18n';
	import { load } from '../../lib/game/storage';
	import { supabase, getSession, signInWithGoogle } from '../../lib/supabase';
	import { cachedPlus, checkPlus, payUrl } from '../../lib/plus';
	import type { Lang } from '../../lib/game/types';
	import { track, variant, identify } from '../../lib/analytics';

	let lang = $state<Lang>('es');
	let session = $state<Session | null>(null);
	let plus = $state(false);
	let phase = $state<'idle' | 'waiting' | 'thanks' | 'slow'>('idle');
	/** A/B test `plus-cta`: control = «DESBLOQUEAR · 5 €», `forever` = «PARA SIEMPRE · 5 €». */
	let cta = $state('control');

	onMount(() => {
		lang = load().lang ?? detectLang();
		document.documentElement.lang = lang;
		plus = cachedPlus();
		const back = new URLSearchParams(location.search).get('ok') === '1';
		if (!back) track('plus_viewed', { has_plus: plus, lang });
		(async () => {
			session = await getSession();
			// the same player always sees the same button
			if (session) identify(session.user.id).then(() => variant('plus-cta')).then((v) => (cta = v));
			plus = await checkPlus();
			if (back && !plus) {
				// Stripe's notice can take a few seconds to reach us
				phase = 'waiting';
				for (let n = 0; n < 15 && !plus; n++) {
					await new Promise((r) => setTimeout(r, 2000));
					plus = await checkPlus();
				}
				phase = plus ? 'thanks' : 'slow';
			} else if (back && plus) phase = 'thanks';
			if (back) track(plus ? 'plus_purchased' : 'plus_purchase_slow', { lang, cta });
		})();
		const { data } = supabase.auth.onAuthStateChange(async (_e, s) => {
			session = s;
			plus = await checkPlus();
		});
		return () => data.subscription.unsubscribe();
	});
</script>

<svelte:head><title>Ditoo+</title></svelte:head>

<PageShell {lang} eyebrow="DITOO+" title={plus ? t(lang, phase === 'thanks' ? 'plus.thanks' : 'plus.have') : t(lang, 'plus.line')}>
	<div class="offer card">
		<svg class="balloon" viewBox="0 0 200 210" aria-hidden="true">
			<g filter="url(#dt-rough)" stroke="#3f3347" stroke-width="5" stroke-linecap="round">
				<path d="M100 20 C 142 20 154 54 149 84 C 144 115 121 131 108 136 L 92 136 C 79 131 56 115 51 84 C 46 54 58 20 100 20 Z" fill={plus ? '#f4b6c2' : '#f6c9a8'} />
				<path d="M70 56 C 74 44 82 36 92 34" fill="none" stroke="#fff" stroke-width="7" />
				<path d="M100 136 C 92 150 108 160 98 176" fill="none" stroke-width="3.5" />
				<rect x="86" y="176" width="28" height="22" rx="4" fill="#c99a6b" />
			</g>
			<path filter="url(#dt-rough)" d="M160 28 Q 160 40 172 40 Q 160 40 160 52 Q 160 40 148 40 Q 160 40 160 28 Z" fill="#f2b35b" stroke="#3f3347" stroke-width="2.5" stroke-linejoin="round" />
		</svg>
		<p class="items">{t(lang, 'plus.items')}</p>

		{#if plus}
			<a class="btn" href={link('/archivo/')}>{t(lang, 'plus.open')}</a>
		{:else if phase === 'waiting'}
			<p class="note">{t(lang, 'plus.waiting')}</p>
		{:else if phase === 'slow'}
			<p class="note">{t(lang, 'plus.slow')}</p>
		{:else if session}
			<a class="btn pink" href={payUrl(session.user.id, session.user.email)} onclick={() => track('plus_checkout_clicked', { lang, cta })}>{cta === 'forever' ? t(lang, 'plus.buyAlt') : t(lang, 'plus.buy')}</a>
			<p class="note">{t(lang, 'plus.once')}</p>
		{:else}
			<button class="btn pink" onclick={() => { track('signin_clicked', { from: 'plus', lang }); signInWithGoogle(); }}>{t(lang, 'plus.signin')}</button>
			<p class="note">{t(lang, 'plus.signinNote')}</p>
		{/if}
	</div>
</PageShell>

<style>
	.offer { text-align: center; }
	.balloon { display: block; width: 150px; margin: 0 auto; animation: bob 3.4s ease-in-out infinite; }
	.items { font-size: 19px !important; color: #3f3347 !important; }
	@keyframes bob { 50% { transform: translateY(-8px) rotate(2deg); } }
	@media (prefers-reduced-motion: reduce) { .balloon { animation: none; } }
</style>
