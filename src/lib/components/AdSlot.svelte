<script lang="ts">
	// One ad, only when ads are set up, the player has no Ditoo+, and they accepted ads cookies.
	import { onMount } from 'svelte';
	import { ADS_CLIENT, ADS_SLOTS } from '../money';
	import { cachedPlus } from '../plus';

	let { place }: { place: keyof typeof ADS_SLOTS } = $props();
	let show = $state(false);

	onMount(() => {
		const slot = ADS_SLOTS[place];
		if (!ADS_CLIENT || !slot || cachedPlus()) return;
		show = true;
		if (!document.querySelector('script[data-ditoo-ads]')) {
			const s = document.createElement('script');
			s.async = true;
			s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS_CLIENT}`;
			s.crossOrigin = 'anonymous';
			s.dataset.ditooAds = '1';
			document.head.appendChild(s);
		}
		setTimeout(() => {
			try {
				((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({});
			} catch {
				/* blocked */
			}
		}, 50);
	});
</script>

{#if show}
	<div class="ad">
		<ins class="adsbygoogle" style="display:block" data-ad-client={ADS_CLIENT} data-ad-slot={ADS_SLOTS[place]} data-ad-format="auto" data-full-width-responsive="true"></ins>
	</div>
{/if}

<style>
	.ad { width: 100%; min-height: 90px; margin: 24px 0; overflow: hidden; border-radius: 18px; }
</style>
