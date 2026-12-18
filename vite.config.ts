import adapterStatic from '@sveltejs/adapter-static';

// Ditoo is a fully static site (Cloudflare Pages serves the "build" folder).
// STATIC=1 builds a copy in "build-static" for the Claude preview page.
const adapter = () =>
	process.env.STATIC
		? adapterStatic({ pages: 'build-static', assets: 'build-static' })
		: adapterStatic({ pages: 'build', assets: 'build', fallback: '404.html' });
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// PUBLIC_ variables (the PostHog token and host) are exposed to the browser through import.meta.env
	envPrefix: ['VITE_', 'PUBLIC_'],
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			adapter: adapter(),
			// Required for PostHog session replay to work correctly
			paths: { relative: false },
			...(process.env.STATIC ? { appDir: 'app' } : {})
		})
	]
});
