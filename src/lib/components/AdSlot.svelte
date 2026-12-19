<script lang="ts">
	// One ad, only when ads are set up, the player has no Ditoo+, and they accepted ads cookies.
	import { onMount } from 'svelte';
	import { ADS_CLIENT, ADS_SLOTS } from '../money';
	import { cachedPlus } from '../plus';
	import { loadAds } from '../ads';

	let { place }: { place: keyof typeof ADS_SLOTS } = $props();
	let show = $state(false);

	onMount(() => {
		const slot = ADS_SLOTS[place];
		if (!ADS_CLIENT || !slot || cachedPlus()) return;
		show = true;
		loadAds();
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
	<!-- Takes no space until Google actually fills it (no empty gap while the site is in review) -->
	<div class="ad">
		<ins class="adsbygoogle" style="display:block;max-height:280px" data-ad-client={ADS_CLIENT} data-ad-slot={ADS_SLOTS[place]} data-ad-format="horizontal" data-full-width-responsive="true"></ins>
	</div>
{/if}

<style>
	.ad { width: 100%; max-height: 300px; overflow: hidden; border-radius: 18px; }
	.ad:has(:global(ins[data-ad-status='filled'])) { margin: 24px 0; }
	.ad :global(ins:not([data-ad-status='filled'])) { height: 0 !important; min-height: 0 !important; }
</style>
