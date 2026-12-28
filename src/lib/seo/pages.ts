// Search pages: one real question people type into Google, answered in short, plain sentences.
// Chosen from Google Trends (Spain, last 90 days, Dec 2026): "krillion" grew ~10x since October,
// "krillion español" and "juegos diarios" are rising, "juegos para jugar en clase" has steady interest.
// Dec 21: "krillion en español" and "krillion unlimited" (people who want more than one game a day) are rising in Spain.
// Dec 28: Search Console shows /juegos-como-wordle/ with ~200 impressions at position ~80 (alternativas / parecidos / tipo / estilo a wordle); "krillion en español" + "castellano" variants at position 10-14 with low CTR.
// Rule: facts only. No invented numbers, no claims about other games beyond what they show on their own site.

export type Faq = { q: string; a: string };
export type Game = { name: string; url: string; what: string; lang: string };
export type SeoPage = {
	path: string; // with leading and trailing slash
	lang: 'es' | 'fr' | 'en';
	title: string; // <title>, ~55 chars
	description: string; // ~150 chars
	eyebrow: string;
	h1: string;
	summary: string; // the answer, at the very top
	sections: { h: string; p?: string[]; list?: string[] }[];
	games?: Game[];
	faq: Faq[];
	cta: string;
	alternates?: Partial<Record<'es' | 'fr' | 'en', string>>;
};

const G = {
	ditoo: { name: 'Ditoo', url: 'https://playditoo.com/', what: '7 preguntas al día. Cuanto más rara sea tu respuesta correcta, más sube tu globo.', lang: 'Español, francés, inglés' },
	wordle: { name: 'Wordle en español', url: 'https://wordle.danielfrg.com/', what: 'Adivina una palabra de 5 letras en 6 intentos.', lang: 'Español' },
	worldle: { name: 'Worldle', url: 'https://worldle.teuteuf.fr/', what: 'Adivina el país por su silueta.', lang: 'Varios idiomas' },
	krillion: { name: 'Krillion', url: 'https://krillion.io/', what: 'Respuestas raras para bajar más hondo. 7 preguntas al día.', lang: 'Inglés' },
	framed: { name: 'Framed', url: 'https://framed.wtf/', what: 'Adivina la película por sus fotogramas.', lang: 'Inglés (títulos de películas)' },
	globle: { name: 'Globle', url: 'https://globle-game.com/', what: 'Adivina el país misterioso: el mapa te dice si estás cerca.', lang: 'Varios idiomas' },
	bandle: { name: 'Bandle', url: 'https://bandle.app/', what: 'Adivina la canción: cada intento añade un instrumento.', lang: 'Varios idiomas' },
	waffle: { name: 'Waffle', url: 'https://wafflegame.net/', what: 'Ordena seis palabras en una cuadrícula con pocos cambios.', lang: 'Inglés' }
};

const HOW_ES = [
	'Cada día hay 7 preguntas nuevas, las mismas para todo el mundo.',
	'Tienes 25 segundos para escribir una respuesta correcta.',
	'Cuanto menos gente diga tu respuesta, más puntos ganas y más sube tu globo.',
	'La ortografía cuenta: la respuesta tiene que estar bien escrita.',
	'Al final comparas tu altura con tus amigos o juegas en grupo.'
];

export const SEO_PAGES: SeoPage[] = [
	{
		path: '/krillion-en-espanol/',
		lang: 'es',
		title: '¿Krillion en español o castellano? Juega gratis a Ditoo',
		description: '¿Buscas Krillion en español? Ditoo es un juego diario parecido, escrito en español: 7 preguntas, gana la respuesta más rara. Gratis y sin descargar.',
		eyebrow: 'Krillion en español',
		h1: '¿Krillion en español? Prueba Ditoo',
		summary: 'Krillion está en inglés. Ditoo es un juego diario con la misma idea, pensado en español: 7 preguntas al día y gana quien da la respuesta correcta que menos gente dice. Es gratis y se juega en el navegador.',
		sections: [
			{ h: 'Cómo se juega a Ditoo', list: HOW_ES },
			{
				h: 'En qué se parece a Krillion',
				list: ['Un reto nuevo cada día, igual para todos.', 'Siete preguntas abiertas, sin opciones.', 'Las respuestas raras valen más que las obvias.']
			},
			{
				h: 'Qué tiene Ditoo que no tiene Krillion',
				list: [
					'Está en español (y también en francés e inglés), con preguntas escritas para cada idioma, no traducidas.',
					'Modo grupo: de 2 a 8 personas en la misma partida, con ECO (decid lo mismo) y ECLIPSE (decid algo distinto).',
					'Temas extra (cine, comida, deporte…) cuando quieres seguir jugando.'
				]
			},
			{ h: 'Ditoo no es Krillion', p: ['Ditoo es un juego independiente, hecho en Bruselas. No tiene relación con Krillion. Si te gusta Krillion y lo entiendes en inglés, juega a los dos.'] }
		],
		faq: [
			{ q: '¿Existe Krillion en español?', a: 'Krillion está en inglés. Ditoo es un juego diario parecido que está en español, francés e inglés.' },
			{ q: '¿Hay un Krillion en castellano?', a: 'Ditoo está escrito en castellano desde el principio: las preguntas no son traducciones del inglés.' },
			{ q: '¿Tengo que registrarme?', a: 'No. Abres playditoo.com y juegas. Iniciar sesión solo sirve para guardar tu racha en todos tus dispositivos.' },
			{ q: '¿Ditoo es gratis?', a: 'Sí. La partida diaria es gratis y se juega en el navegador, sin descargar nada. Ditoo+ (5 € una vez) desbloquea los días pasados y los temas, y quita los anuncios.' },
			{ q: '¿Se puede jugar más de una partida al día?', a: 'La partida diaria es una sola, como en todo juego diario. Si quieres más, el modo grupo es gratis y puedes jugarlo con amigos cuando quieras. Con Ditoo+ tienes además los días pasados y los temas (cine, comida, deporte…).' },
			{ q: '¿A qué hora salen las preguntas nuevas?', a: 'A medianoche, en tu hora local.' },
			{ q: '¿Se puede jugar con amigos?', a: 'Sí: comparas tu resultado con tus amigos o creas una sala en el modo grupo, de 2 a 8 personas.' }
		],
		cta: 'Jugar a Ditoo',
		alternates: { fr: '/fr/krillion-en-francais/' }
	},
	{
		path: '/juegos-diarios/',
		lang: 'es',
		title: 'Juegos diarios gratis para jugar en 3 minutos (2026)',
		description: 'Los mejores juegos diarios gratis del navegador: Wordle en español, Ditoo, Worldle, Krillion, Framed y más. Qué es cada uno y en qué idioma está.',
		eyebrow: 'Juegos diarios',
		h1: 'Juegos diarios gratis que sí merecen la pena',
		summary: 'Un juego diario es un reto nuevo cada día, igual para todos, que se termina en pocos minutos. Estos son gratis y funcionan en el navegador del móvil o del ordenador.',
		games: [G.wordle, G.ditoo, G.worldle, G.krillion, G.framed, G.globle, G.bandle],
		sections: [
			{ h: 'Por qué engancha un juego diario', list: ['Solo hay una partida al día, así que nunca se hace largo.', 'Todo el mundo juega lo mismo: puedes comparar con amigos.', 'La racha te hace volver al día siguiente.'] }
		],
		faq: [
			{ q: '¿Qué juegos diarios hay en español?', a: 'Wordle en español y Ditoo están pensados en español. Worldle y Globle también tienen español.' },
			{ q: '¿Hay que descargar algo?', a: 'No. Todos estos juegos funcionan en el navegador.' }
		],
		cta: 'Jugar al de hoy en Ditoo',
		alternates: { fr: '/fr/jeux-quotidiens/' }
	},
	{
		path: '/juegos-como-wordle/',
		lang: 'es',
		title: 'Juegos como Wordle: 7 alternativas gratis para cada día',
		description: 'Juegos parecidos a Wordle, gratis y sin descargar: Ditoo, Waffle, Worldle, Globle, Framed, Bandle y Krillion. Qué es cada uno y en qué idioma está.',
		eyebrow: 'Alternativas a Wordle',
		h1: 'Juegos como Wordle: alternativas para jugar cada día',
		summary: 'Si te gusta Wordle, buscas un reto corto, nuevo cada día y que puedas comparar con tus amigos. Estas alternativas funcionan igual: una partida al día, gratis y en el navegador. Cambia el tema: palabras, mapas, películas o canciones.',
		games: [G.ditoo, G.waffle, G.worldle, G.globle, G.framed, G.bandle, G.krillion],
		sections: [
			{
				h: 'Juegos de palabras parecidos a Wordle',
				p: [
					'Ditoo es un juego de palabras en español, pero al revés que Wordle: no hay una palabra secreta. Te hacen una pregunta y gana la respuesta correcta que menos gente da.',
					'Waffle también va de palabras: ordenas seis palabras en una cuadrícula. Está en inglés.'
				]
			},
			{ h: 'Juegos tipo Wordle de geografía', p: ['Worldle: adivinas el país por su silueta. Globle: el mapa te dice si estás cerca del país misterioso.'] },
			{ h: 'Juegos estilo Wordle de cine y música', p: ['Framed: adivinas la película por sus fotogramas. Bandle: adivinas la canción, y cada intento añade un instrumento.'] },
			{
				h: 'Cómo elegir',
				list: [
					'¿Quieres jugar en español? Ditoo, Worldle o Globle.',
					'¿Quieres jugar con amigos a la vez? Ditoo tiene modo grupo, de 2 a 8 personas.',
					'¿Solo tienes un minuto? Todos se terminan en pocos minutos.'
				]
			}
		],
		faq: [
			{ q: '¿Cuál es el juego más parecido a Wordle?', a: 'Para palabras en español, Ditoo. Para geografía, Worldle y Globle. Para cine, Framed. Para música, Bandle.' },
			{ q: '¿Hay juegos como Wordle en español?', a: 'Sí. Ditoo está escrito en español (y también en francés e inglés). Worldle y Globle también se pueden jugar en español.' },
			{ q: '¿Son gratis?', a: 'Sí, todos los juegos de esta lista se pueden jugar gratis en el navegador, sin descargar nada.' },
			{ q: '¿Puedo jugar más de una vez al día?', a: 'Casi todos tienen una sola partida al día, como Wordle. En Ditoo, el modo grupo es gratis y se juega con amigos cuando quieras.' }
		],
		cta: 'Probar Ditoo'
	},
	{
		path: '/juegos-para-jugar-en-clase/',
		lang: 'es',
		title: 'Juegos para jugar en clase con el móvil (gratis, 3 min)',
		description: 'Juegos cortos y gratis para jugar en clase o en el descanso, solos o en grupo: Ditoo (modo grupo de 2 a 8), Wordle en español, Worldle y más.',
		eyebrow: 'En clase',
		h1: 'Juegos para jugar en clase',
		summary: 'Para clase o para el descanso funcionan mejor los juegos cortos, sin descargas y en los que puede jugar todo el grupo a la vez. Ditoo tiene un modo grupo de 2 a 8 personas.',
		games: [G.ditoo, G.wordle, G.worldle, G.globle, G.framed],
		sections: [
			{
				h: 'Ditoo en grupo',
				list: [
					'Una persona crea la sala y comparte el código o el enlace.',
					'ECO: todos tenéis que decir la misma palabra.',
					'ECLIPSE: gana quien dice algo que nadie más ha dicho.',
					'Cada ronda dura 25 segundos: cabe en cualquier descanso.'
				]
			}
		],
		faq: [{ q: '¿Hace falta crear una cuenta?', a: 'No. Para jugar en grupo solo hace falta el código de la sala y un nombre.' }],
		cta: 'Crear una sala de grupo',
	},
	{
		path: '/como-se-juega/',
		lang: 'es',
		title: 'Cómo se juega a Ditoo: reglas, puntos y modo grupo',
		description: 'Las reglas de Ditoo en un minuto: 7 preguntas al día, 25 segundos, la respuesta más rara gana. Puntos, niveles, racha y modo grupo.',
		eyebrow: 'Reglas',
		h1: 'Cómo se juega a Ditoo',
		summary: 'Responde 7 preguntas al día con algo correcto que poca gente diría. Cuanto más rara sea tu respuesta, más puntos ganas.',
		sections: [
			{ h: 'Las reglas', list: HOW_ES },
			{ h: 'Los niveles', list: ['Nubes, estratosfera, órbita y luna, según lo rara que sea tu respuesta.', 'DITOO: la respuesta que casi nadie da. El máximo.'] },
			{ h: 'La racha', p: ['Cada día que juegas suma uno a tu racha. Si inicias sesión, tu racha se guarda en todos tus dispositivos.'] }
		],
		faq: [
			{ q: '¿Qué pasa si escribo mal la respuesta?', a: 'No cuenta: en Ditoo la ortografía importa.' },
			{ q: '¿Puedo jugar días anteriores?', a: 'Puedes volver a ver tus resultados en el archivo. Jugar días que no jugaste es parte de Ditoo+.' }
		],
		cta: 'Jugar ahora'
	},
	{
		path: '/fr/krillion-en-francais/',
		lang: 'fr',
		title: 'Krillion en français : joue à Ditoo, gratuit chaque jour',
		description: 'Tu cherches Krillion en français ? Ditoo est un jeu quotidien du même style : 7 questions, la réponse la plus rare gagne. Gratuit, dans le navigateur.',
		eyebrow: 'Krillion en français',
		h1: 'Krillion en français ? Essaie Ditoo',
		summary: 'Krillion est en anglais. Ditoo est un jeu quotidien avec la même idée, écrit en français : 7 questions par jour, et la bonne réponse que le moins de gens donnent gagne. Gratuit, dans le navigateur.',
		sections: [
			{
				h: 'Comment on joue',
				list: [
					'7 nouvelles questions chaque jour, les mêmes pour tout le monde.',
					'25 secondes pour écrire une bonne réponse.',
					'Moins les gens donnent ta réponse, plus ton ballon monte.',
					'L’orthographe compte.',
					'Mode groupe de 2 à 8 personnes.'
				]
			},
			{ h: 'Ditoo n’est pas Krillion', p: ['Ditoo est un jeu indépendant, fait à Bruxelles, sans lien avec Krillion.'] }
		],
		faq: [
			{ q: 'Krillion existe-t-il en français ?', a: 'Krillion est en anglais. Ditoo est un jeu quotidien similaire, en français, espagnol et anglais.' },
			{ q: 'Ditoo est-il gratuit ?', a: 'Oui, la partie du jour est gratuite et se joue dans le navigateur.' },
			{ q: 'Peut-on jouer plus d’une partie par jour ?', a: 'La partie du jour est unique, comme dans tout jeu quotidien. Pour jouer plus, le mode groupe est gratuit et se joue avec tes amis quand tu veux. Ditoo+ ajoute les jours passés et les thèmes.' }
		],
		cta: 'Jouer à Ditoo',
		alternates: { es: '/krillion-en-espanol/' }
	},
	{
		path: '/fr/jeux-quotidiens/',
		lang: 'fr',
		title: 'Jeux quotidiens gratuits à jouer en 3 minutes (2026)',
		description: 'Les meilleurs jeux quotidiens gratuits dans le navigateur : Ditoo, Worldle, Krillion, Framed, Globle, Bandle. Ce que fait chacun, et dans quelle langue.',
		eyebrow: 'Jeux quotidiens',
		h1: 'Jeux quotidiens gratuits qui valent le coup',
		summary: 'Un jeu quotidien, c’est un défi nouveau chaque jour, le même pour tous, qui se finit en quelques minutes. Ceux-ci sont gratuits et marchent dans le navigateur.',
		games: [
			{ ...G.ditoo, what: '7 questions par jour. Plus ta bonne réponse est rare, plus ton ballon monte.', lang: 'Français, espagnol, anglais' },
			{ ...G.worldle, what: 'Devine le pays grâce à sa silhouette.', lang: 'Plusieurs langues' },
			{ ...G.krillion, what: 'Des réponses rares pour descendre plus profond.', lang: 'Anglais' },
			{ ...G.framed, what: 'Devine le film à partir d’images.', lang: 'Anglais (titres de films)' },
			{ ...G.globle, what: 'Devine le pays mystère : la carte te dit si tu chauffes.', lang: 'Plusieurs langues' },
			{ ...G.bandle, what: 'Devine la chanson : chaque essai ajoute un instrument.', lang: 'Plusieurs langues' }
		],
		sections: [],
		faq: [{ q: 'Faut-il télécharger quelque chose ?', a: 'Non, ces jeux marchent tous dans le navigateur.' }],
		cta: 'Jouer à Ditoo',
		alternates: { es: '/juegos-diarios/' }
	}
];

export const seoPage = (path: string) => SEO_PAGES.find((p) => p.path === path)!;
