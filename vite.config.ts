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
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			adapter: adapter(),
			...(process.env.STATIC ? { appDir: 'app' } : {})
		})
	]
});
