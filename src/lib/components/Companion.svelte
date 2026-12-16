<script lang="ts">
	// Hand-drawn companions (ink outline + pastel fill), shown greyed out while locked.
	let { id = 'globo', locked = false, size = 56 }: { id?: string; locked?: boolean; size?: number } = $props();
</script>

<svg class="comp" class:locked width={size} height={size} viewBox="0 0 60 60" aria-hidden="true">
	<g filter="url(#dt-rough)" stroke="#3f3347" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
		{#if id === 'globo'}
			<path d="M30 6 C 44 6 49 18 47 28 C 45 38 37 43 33 45 L 27 45 C 23 43 15 38 13 28 C 11 18 16 6 30 6 Z" fill="#f6c9a8" />
			<path d="M20 20 C 21 15 24 12 28 11" fill="none" stroke="#fff" stroke-width="3" />
			<path d="M30 45 C 27 50 33 52 29 57" fill="none" stroke-width="1.8" />
		{:else if id === 'cometa'}
			<path d="M30 4 L 48 24 L 30 44 L 12 24 Z" fill="#f4b6c2" />
			<path d="M30 4 V 44 M12 24 H 48" fill="none" stroke-width="1.6" />
			<path d="M30 44 C 26 49 34 51 30 56" fill="none" stroke-width="1.8" />
			<path d="M28 49 l 4 2 M27 54 l 5 1" fill="none" stroke="#e8738a" stroke-width="3" />
		{:else if id === 'pajaro'}
			<path d="M12 34 C 12 22 22 16 32 18 C 42 20 48 28 46 36 C 44 44 34 47 24 45 C 17 44 12 40 12 34 Z" fill="#8fc1e8" />
			<path d="M24 30 C 28 24 36 26 36 32 C 32 34 27 34 24 30 Z" fill="#cfe4f5" />
			<path d="M46 30 L 54 32 L 46 35" fill="#f2b35b" />
			<circle cx="40" cy="28" r="2" fill="#3f3347" stroke="none" />
			<path d="M24 46 l -2 6 M30 46 l 0 6" fill="none" stroke-width="1.8" />
		{:else if id === 'avion'}
			<path d="M6 30 L 54 12 L 36 48 L 30 34 Z" fill="#fffaf6" />
			<path d="M30 34 L 54 12 M30 34 L 28 46 L 36 40" fill="none" stroke-width="1.8" />
			<path d="M4 44 C 10 42 14 46 20 44" fill="none" stroke-width="1.6" stroke-dasharray="2 4" />
		{:else if id === 'dirigible'}
			<path d="M6 24 C 6 14 22 10 34 10 C 48 10 56 16 56 24 C 56 32 48 36 34 36 C 22 36 6 34 6 24 Z" fill="#b8a6e3" />
			<path d="M16 14 C 20 22 20 28 16 34 M30 10 V 36 M44 11 C 48 18 48 30 44 35" fill="none" stroke-width="1.5" opacity=".6" />
			<path d="M4 18 L 10 24 L 4 30 Z" fill="#f4b6c2" />
			<path d="M24 38 H 38 V 44 H 24 Z" fill="#c99876" />
		{:else if id === 'medusa'}
			<path d="M10 30 C 10 14 20 8 30 8 C 40 8 50 14 50 30 C 44 27 38 32 30 29 C 22 32 16 27 10 30 Z" fill="#d6c4e6" />
			<path d="M16 30 C 14 38 20 42 16 52 M26 31 C 24 40 30 44 26 55 M35 31 C 37 40 31 44 35 55 M44 30 C 46 38 40 42 44 52" fill="none" stroke-width="1.8" />
			<circle cx="24" cy="20" r="2" fill="#3f3347" stroke="none" /><circle cx="36" cy="20" r="2" fill="#3f3347" stroke="none" />
		{:else if id === 'ovni'}
			<path d="M20 24 C 20 14 40 14 40 24 Z" fill="#cfe4f5" />
			<path d="M4 30 C 4 22 56 22 56 30 C 56 38 4 38 4 30 Z" fill="#8f98d6" />
			<circle cx="16" cy="30" r="2.5" fill="#f2b35b" /><circle cx="30" cy="32" r="2.5" fill="#f2b35b" /><circle cx="44" cy="30" r="2.5" fill="#f2b35b" />
			<path d="M22 40 L 16 56 H 44 L 38 40" fill="#f7efd8" stroke-width="1.5" opacity=".7" />
		{:else if id === 'cohete'}
			<path d="M30 4 C 40 12 42 26 40 42 H 20 C 18 26 20 12 30 4 Z" fill="#fffaf6" />
			<circle cx="30" cy="22" r="5" fill="#8fc1e8" />
			<path d="M20 32 L 12 46 L 20 44 Z M40 32 L 48 46 L 40 44 Z" fill="#e8738a" />
			<path d="M24 44 C 24 50 30 54 30 58 C 30 54 36 50 36 44 Z" fill="#f2b35b" />
		{:else}
			<path d="M4 32 C 6 18 22 12 36 14 C 48 16 54 24 56 30 C 52 40 40 46 26 44 C 14 43 6 40 4 32 Z" fill="#8f98d6" />
			<path d="M10 36 C 20 40 34 42 50 34" fill="none" stroke-width="1.6" />
			<path d="M56 30 L 60 22 M56 30 L 60 36" fill="none" />
			<path d="M24 12 C 22 6 28 4 28 8 M30 12 C 32 4 38 6 34 11" fill="none" stroke="#8fc1e8" stroke-width="2" />
			<circle cx="18" cy="28" r="2" fill="#3f3347" stroke="none" />
			<path d="M40 40 C 44 46 50 46 52 42" fill="#b8bde8" />
		{/if}
	</g>
</svg>

<style>
	.comp { display: block; overflow: visible; }
	.locked { filter: grayscale(1); opacity: 0.3; }
</style>
