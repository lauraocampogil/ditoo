import type { Handle } from '@sveltejs/kit/hooks';

// The home page (the game) renders only in the browser, so its HTML file would reach Google without a title.
// At build time, any page without a <title> gets the home search info here.
const SITE = 'https://playditoo.com';
const DESC =
	'Ditoo es un juego de palabras diario gratis: 7 preguntas, 25 segundos cada una. Cuanto más rara sea tu respuesta correcta, más alto vuela tu globo. En español, francés e inglés.';
const LD = JSON.stringify({
	'@context': 'https://schema.org',
	'@type': 'WebApplication',
	name: 'Ditoo',
	url: SITE + '/',
	applicationCategory: 'GameApplication',
	operatingSystem: 'Web',
	inLanguage: ['es', 'fr', 'en'],
	description: DESC,
	offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }
});

export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		transformPageChunk: ({ html }) => {
			if (html.includes('<title>') || !html.includes('</head>')) return html;
			const url = SITE + event.url.pathname;
			const head = [
				'<title>Ditoo · Juego de palabras diario: di lo que nadie más diría</title>',
				`<meta name="description" content="${DESC}" />`,
				`<link rel="canonical" href="${url}" />`,
				`<meta property="og:url" content="${url}" />`,
				'<meta property="og:title" content="Ditoo · Di lo que nadie más diría" />',
				'<meta property="og:description" content="7 preguntas al día. Cuanto más rara tu respuesta, más alto vuelas. ES · FR · EN" />',
				'<link rel="alternate" hreflang="es" href="https://playditoo.com/" />',
				`<script type="application/ld+json">${LD}</script>`
			].join('\n\t\t');
			return html.replace('</head>', `\t${head}\n\t</head>`);
		}
	});
