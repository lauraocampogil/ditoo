<script lang="ts">
	// The little glowing spore that carries your answer up through the sky.
	let { color = '#5ef2e0', size = 84 }: { color?: string; size?: number } = $props();
</script>

<svg width={size} height={size * 1.25} viewBox="0 0 80 100" aria-hidden="true" class="spore">
	<defs>
		<radialGradient id="sporeBody" cx="40%" cy="35%" r="65%">
			<stop offset="0" stop-color="#ffffff" />
			<stop offset="0.45" stop-color={color} />
			<stop offset="1" stop-color="#2a6bff" />
		</radialGradient>
		<filter id="sporeGlow" x="-60%" y="-60%" width="220%" height="220%">
			<feGaussianBlur stdDeviation="6" />
		</filter>
	</defs>
	<g class="tendrils" stroke={color} stroke-width="3" stroke-linecap="round" fill="none" opacity="0.85">
		<path d="M30 62 C26 74 34 80 28 94" />
		<path d="M40 64 C40 76 46 82 40 96" />
		<path d="M50 62 C54 74 46 80 52 94" />
	</g>
	<circle cx="28" cy="94" r="3" fill="#fff" /><circle cx="40" cy="96" r="3" fill="#fff" /><circle cx="52" cy="94" r="3" fill="#fff" />
	<circle cx="40" cy="40" r="30" fill={color} opacity="0.55" filter="url(#sporeGlow)" />
	<circle cx="40" cy="40" r="26" fill="url(#sporeBody)" stroke="#1a0b4a" stroke-width="3" />
	<ellipse cx="31" cy="29" rx="8" ry="5" fill="#fff" opacity="0.7" transform="rotate(-25 31 29)" />
	<circle cx="33" cy="42" r="3.4" fill="#1a0b4a" /><circle cx="47" cy="42" r="3.4" fill="#1a0b4a" />
	<circle cx="34" cy="41" r="1.1" fill="#fff" /><circle cx="48" cy="41" r="1.1" fill="#fff" />
	<path d="M35 50 Q40 55 45 50" stroke="#1a0b4a" stroke-width="2.6" fill="none" stroke-linecap="round" />
	<circle cx="27" cy="48" r="3" fill="#ff8fc4" opacity="0.6" /><circle cx="53" cy="48" r="3" fill="#ff8fc4" opacity="0.6" />
</svg>

<style>
	.spore {
		display: block;
		overflow: visible;
	}
	.tendrils {
		transform-origin: 40px 62px;
		animation: sway 1.6s ease-in-out infinite alternate;
	}
	@keyframes sway {
		from { transform: rotate(-6deg); }
		to { transform: rotate(6deg); }
	}
</style>
