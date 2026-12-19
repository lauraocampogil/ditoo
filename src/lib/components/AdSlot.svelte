<script lang="ts">
	// One ad space for players without Ditoo+. Google's ad shows here as soon as AdSense fills it;
	// until then (site in review, no ad available, ad blocker) Ditoo's own ad for Ditoo+ fills the space.
	import { onMount } from 'svelte';
	import { ADS_CLIENT, ADS_SLOTS } from '../money';
	import { cachedPlus } from '../plus';
	import { loadAds } from '../ads';
	import { link } from '../nav';
	import { t } from '../i18n';
	import type { Lang } from '../game/types';
	import { track } from '../analytics';

	let { place, lang = 'es' }: { place: keyof typeof ADS_SLOTS; lang?: Lang } = $props();
	let show = $state(false);
	let filled = $state(false);
	let insEl: HTMLElement | undefined = $state();

	onMount(() => {
		if (cachedPlus()) return;
		show = true;
		const slot = ADS_SLOTS[place];
		if (!ADS_CLIENT || !slot) return;
		loadAds();
		setTimeout(() => {
			try {
				((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({});
			} catch {
				/* blocked */
			}
		}, 50);
		// Google marks the ad as filled or unfilled; switch from our own ad when it's filled
		const watch = new MutationObserver(() => (filled = insEl?.getAttribute('data-ad-status') === 'filled'));
		setTimeout(() => insEl && watch.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] }), 60);
		return () => watch.disconnect();
	});
</script>

{#if show}
	<div class="ad" class:filled>
		<span class="lbl">{t(lang, 'ad.label')}</span>
		{#if ADS_CLIENT && ADS_SLOTS[place]}
			<ins bind:this={insEl} class="adsbygoogle" style="display:block" data-ad-client={ADS_CLIENT} data-ad-slot={ADS_SLOTS[place]} data-ad-format="auto" data-full-width-responsive="true"></ins>
		{/if}
		{#if !filled}
			<a class="house" href={link('/plus/')} onclick={() => track('house_ad_clicked', { place, lang })}>
				<svg viewBox="0 0 120 90" aria-hidden="true">
					<g stroke="#3f3347" stroke-width="3">
						<path d="M34 10 C 54 10 60 26 58 40 C 56 54 44 62 38 64 L 30 64 C 24 62 12 54 10 40 C 8 26 14 10 34 10 Z" fill="#f6c9a8" />
						<path d="M84 4 C 104 4 110 20 108 34 C 106 48 94 56 88 58 L 80 58 C 74 56 62 48 60 34 C 58 20 64 4 84 4 Z" fill="#f4b6c2" />
						<path d="M34 64 C 30 72 38 78 34 88 M84 58 C 88 68 80 76 86 88" fill="none" stroke-width="2" />
					</g>
				</svg>
				<div>
					<b>Ditoo+</b>
					<span>{t(lang, 'plus.items')}</span>
					<em>{t(lang, 'plus.buy')}</em>
				</div>
			</a>
		{/if}
	</div>
{/if}

<style>
	.ad { position: relative; width: 100%; min-height: 250px; margin: 24px 0; padding: 26px 14px 14px; box-sizing: border-box; border-radius: 22px; background: rgba(255, 250, 246, 0.95); box-shadow: 0 10px 26px rgba(20, 21, 47, 0.25); overflow: hidden; }
	.lbl { position: absolute; top: 8px; left: 14px; font-size: 11px; letter-spacing: 0.14em; color: #8a6f8f; text-transform: uppercase; }
	/* while Google hasn't filled it, its box takes no room so our own ad shows */
	.ad:not(.filled) :global(ins) { height: 0 !important; min-height: 0 !important; overflow: hidden; }
	.house { display: flex; align-items: center; gap: 16px; min-height: 200px; padding: 0 8px; color: #3f3347; text-decoration: none; }
	.house svg { flex: 0 0 110px; width: 110px; }
	.house b { display: block; font-size: 34px; font-weight: 400; line-height: 1; }
	.house span { display: block; margin-top: 8px; font-size: 18px; line-height: 1.3; color: #6e5d74; }
	.house em { display: inline-block; margin-top: 14px; padding: 10px 18px; border: 2.5px solid #3f3347; border-radius: 999px; background: #f4b6c2; font-style: normal; font-size: 16px; letter-spacing: 0.06em; box-shadow: 0 4px 0 rgba(63, 51, 71, 0.25); }
</style>
