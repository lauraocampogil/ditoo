<script lang="ts">
	// Ditoo wordmark, drawn by hand. With balloons the two "o" float away as balloons;
	// without them it is the plain lettering (for small places and the end screen).
	let { balloons = true, color = '#3f3347', label = 'ditoo' }: { balloons?: boolean; color?: string; label?: string } = $props();
</script>

<svg class="logo" viewBox={balloons ? '0 0 400 190' : '0 0 400 165'} role="img" aria-label={label}>
	<g filter="url(#dt-rough)" fill="none" stroke={color} stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
		<circle cx="58" cy="112" r="33" />
		<path d="M92 30 V 146" />
		<path d="M132 82 V 146" />
		<path d="M172 44 V 128 Q 172 146 192 144 M154 84 H 196" />
		{#if !balloons}
			<circle cx="250" cy="112" r="33" />
			<circle cx="336" cy="112" r="33" />
		{/if}
	</g>
	<path class="spark" filter="url(#dt-rough)" d="M132 36 Q 132 54 150 54 Q 132 54 132 72 Q 132 54 114 54 Q 132 54 132 36 Z" fill="#f2b35b" stroke={color} stroke-width="3" stroke-linejoin="round" />
	{#if balloons}
		<g class="sway" filter="url(#dt-rough)" stroke={color} stroke-width="4" stroke-linecap="round">
			<path d="M250 64 C 282 64 292 90 288 112 C 284 136 266 148 256 152 L 244 152 C 234 148 216 136 212 112 C 208 90 218 64 250 64 Z" fill="#f6c9a8" />
			<path d="M225 90 C 228 80 234 74 242 72" fill="none" stroke="#fff" stroke-width="5" />
			<path d="M250 152 C 244 164 256 172 248 186" fill="none" stroke-width="2.5" />
		</g>
		<g class="sway late" filter="url(#dt-rough)" stroke={color} stroke-width="4" stroke-linecap="round">
			<path d="M340 56 C 372 56 382 82 378 104 C 374 128 356 140 346 144 L 334 144 C 324 140 306 128 302 104 C 298 82 308 56 340 56 Z" fill="#f4b6c2" />
			<path d="M315 82 C 318 72 324 66 332 64" fill="none" stroke="#fff" stroke-width="5" />
			<path d="M340 144 C 346 158 334 168 342 186" fill="none" stroke-width="2.5" />
		</g>
	{/if}
</svg>

<style>
	.logo { display: block; width: 100%; height: auto; overflow: visible; }
	.sway { animation: sway 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
	.late { animation-delay: -1.4s; }
	.spark { animation: tw 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
	@keyframes sway { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg) translateY(-5px); } }
	@keyframes tw { 50% { opacity: 0.4; transform: scale(0.7); } }
	@media (prefers-reduced-motion: reduce) { .sway, .spark { animation: none; } }
</style>
