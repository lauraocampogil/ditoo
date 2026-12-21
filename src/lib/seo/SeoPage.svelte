<script lang="ts">
	import PageShell from '../components/PageShell.svelte';
	import { link } from '../nav';
	import { SEO_PAGES, type SeoPage } from './pages';

	let { page }: { page: SeoPage } = $props();
	const SITE = 'https://playditoo.com';
	const url = $derived(SITE + page.path);
	// structured data: the FAQ (rich results) + the list of games when the page has one
	const ld = $derived(
		JSON.stringify([
			{
				'@context': 'https://schema.org',
				'@type': 'FAQPage',
				mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
			},
			...(page.games
				? [{
						'@context': 'https://schema.org',
						'@type': 'ItemList',
						name: page.h1,
						itemListElement: page.games.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.name, url: g.url }))
					}]
				: [])
		]).replace(/</g, '\\u003c')
	);
	// internal links: the other search pages in the same language
	const related = $derived(SEO_PAGES.filter((p) => p.lang === page.lang && p.path !== page.path));
	const ctaHref = $derived(page.path.includes('clase') ? link('/grupo/') : link('/'));
</script>

<svelte:head>
	<title>{page.title}</title>
	<meta name="description" content={page.description} />
	<link rel="canonical" href={url} />
	<meta property="og:url" content={url} />
	<meta property="og:title" content={page.title} />
	<meta property="og:description" content={page.description} />
	<link rel="alternate" hreflang={page.lang} href={url} />
	{#each Object.entries(page.alternates ?? {}) as [l, p]}<link rel="alternate" hreflang={l} href={SITE + p} />{/each}
	{@html `<script type="application/ld+json">${ld}</script>`}
</svelte:head>

<PageShell lang={page.lang} eyebrow={page.eyebrow} title={page.h1}>
	<article class="seo">
		<p class="summary">{page.summary}</p>
		<a class="btn pink cta" href={ctaHref}>{page.cta}</a>

		{#if page.games}
			<ol class="games">
				{#each page.games as g, i}
					<li>
						<span class="n">{String(i + 1).padStart(2, '0')}</span>
						<div>
							<h2>{#if g.name === 'Ditoo'}<a href={link('/')}>{g.name}</a>{:else}<a href={g.url} rel="noopener" target="_blank">{g.name}</a>{/if}</h2>
							<p>{g.what}</p>
							<p class="meta">{g.lang} · {page.lang === 'fr' ? 'gratuit' : 'gratis'}</p>
						</div>
					</li>
				{/each}
			</ol>
		{/if}

		{#each page.sections as s}
			<section>
				<h2>{s.h}</h2>
				{#each s.p ?? [] as p}<p>{p}</p>{/each}
				{#if s.list}<ul>{#each s.list as li}<li>{li}</li>{/each}</ul>{/if}
			</section>
		{/each}

		<section>
			<h2>{page.lang === 'fr' ? 'Questions fréquentes' : 'Preguntas frecuentes'}</h2>
			{#each page.faq as f}
				<details>
					<summary>{f.q}</summary>
					<p>{f.a}</p>
				</details>
			{/each}
		</section>

		<a class="btn pink cta" href={ctaHref}>{page.cta}</a>

		{#if related.length}
			<nav class="related" aria-label={page.lang === 'fr' ? 'Voir aussi' : 'Ver también'}>
				<h2>{page.lang === 'fr' ? 'Voir aussi' : 'Ver también'}</h2>
				<ul>{#each related as r}<li><a href={link(r.path)}>{r.h1}</a></li>{/each}</ul>
			</nav>
		{/if}
	</article>
</PageShell>

<style>
	.seo { text-align: left; margin-top: 18px; font-size: 19px; line-height: 1.45; }
	.summary { font-size: 21px; background: rgba(255, 250, 246, 0.92); border: 2px solid #3f3347; border-radius: 20px; padding: 16px 18px; margin: 0 0 16px; }
	.cta { display: block; text-align: center; margin: 8px 0 22px; }
	h2 { font-size: 28px; font-weight: 400; margin: 26px 0 8px; line-height: 1.1; }
	section p, li { margin: 6px 0; }
	ul { padding-left: 22px; }
	.games { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
	.games li { display: flex; gap: 14px; align-items: flex-start; background: rgba(255, 250, 246, 0.92); border: 2px solid #3f3347; border-radius: 18px; padding: 12px 16px; }
	.games .n { font-size: 30px; color: #e8609f; line-height: 1; padding-top: 4px; }
	.games h2 { margin: 0; font-size: 26px; }
	.games h2 a { color: inherit; }
	.games p { margin: 2px 0; }
	.meta { font-size: 15px; opacity: 0.7; }
	details { background: rgba(255, 250, 246, 0.8); border-radius: 14px; padding: 10px 14px; margin: 8px 0; }
	.related a { color: inherit; }
	summary { cursor: pointer; font-size: 20px; }
</style>
