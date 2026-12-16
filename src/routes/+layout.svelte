<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	:global(html, body) {
		margin: 0;
		height: 100%;
		background: #05020f;
		color: #fff;
		font-family: 'Nunito', system-ui, sans-serif;
		-webkit-font-smoothing: antialiased;
		overscroll-behavior: none;
	}
	:global(*) {
		box-sizing: border-box;
	}
	:global(button) {
		font: inherit;
	}
</style>
