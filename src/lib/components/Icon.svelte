<script lang="ts">
	// Small hand-drawn icons in Ditoo's ink-and-pastel style (instead of emojis).
	let { name, size = 22 }: { name: 'fire' | 'trophy' | 'menu'; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" class="ic">
	<g filter="url(#dt-rough)" stroke="#3f3347" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
		{#if name === 'fire'}
			<path d="M16 3 C 19 9 25 12 25 19 C 25 25 21 29 16 29 C 11 29 7 25 7 19 C 7 15 10 12 11 9 C 13 12 14 13 15 13 C 15 9 15 6 16 3 Z" fill="#f2a98f" />
			<path d="M16 17 C 18 19 20 21 20 23.5 C 20 26 18 27.5 16 27.5 C 14 27.5 12 26 12 23.5 C 12 21 14 20 16 17 Z" fill="#f2c55b" />
		{:else if name === 'trophy'}
			<path d="M9 5 H 23 V 12 C 23 17 20 20 16 20 C 12 20 9 17 9 12 Z" fill="#f2c55b" />
			<path d="M9 8 H 5 C 5 13 7 15 10 15 M23 8 H 27 C 27 13 25 15 22 15" fill="none" />
			<path d="M16 20 V 24 M11 27 H 21 L 20 24 H 12 Z" fill="#c99876" />
			<path d="M13 8 C 13 11 14 13 15 14" fill="none" stroke="#fff" stroke-width="2" />
		{:else}
			<path d="M7 10 C 12 9 20 11 25 10 M7 16 C 12 17 20 15 25 16 M7 22 C 12 21 20 23 25 22" fill="none" stroke-width="2.6" />
		{/if}
	</g>
</svg>

<style>
	.ic { display: block; overflow: visible; }
</style>
