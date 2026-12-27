// What Ditoo's TikTok accounts post each day (no AI: everything comes from the real game).
//   @ditoo.diario  09:00 every day   — like @krillion.daily: "respuestas" PHOTO carousel (never video), yesterday's mission with one rare answer per question
//   @playditoo     19:00 every day   — like @dartle.net: gameplay videos, Laura's real clips (class, café…), lists, and the "reto" ONCE a week
//   @mar.juega     20:30 Mon/Wed/Fri/Sun — like @top5webgame: "top 5 daily games" carousels with the real screen of each game
import { LAUNCH } from '../../src/lib/game/daily';

export type Row = {
	date: string;
	account: 'playditoo' | 'ditoo.diario' | 'mar.juega';
	template: 'respuestas' | 'repaso' | 'reto' | 'como' | 'lista' | 'top5' | 'tier' | 'parecidos' | 'partida' | 'clip' | 'top5web';
	at: string; // ISO with the Brussels offset
	fields: Record<string, number>;
	title: string;
	caption: string;
	hashtags: string;
};

const DAY = 86_400_000;
/** Ditoo mission number played on that calendar date. */
export const dayFor = (date: string) => Math.round((Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - LAUNCH) / DAY) + 1;
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);

/** Brussels offset for a date (+01:00 in winter, +02:00 in summer). */
function offset(date: string) {
	const s = new Date(date + 'T12:00:00Z').toLocaleString('en-US', { timeZone: 'Europe/Brussels', timeZoneName: 'shortOffset' });
	const m = /GMT([+-]\d+)/.exec(s);
	const h = m ? Number(m[1]) : 1;
	return `${h < 0 ? '-' : '+'}${String(Math.abs(h)).padStart(2, '0')}:00`;
}

const isoWeek = (date: string) => {
	const d = new Date(date + 'T12:00:00Z');
	const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 4 - (d.getUTCDay() || 7)));
	return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
};

// TikTok allows max 5 hashtags. Chosen from TikTok tag data (Dec 2026, views per video / competition):
// #palabrasraras 116K views/video (3.4K videos) · #juegosenclase 59K (336) · #retomental 53K · #juegodepalabras 41K (7.8K)
// #krillion 35K (37K videos) · #wordle 38K · #tierlist / #ranking (what @top5webgame uses).
// #ditoo is taken by another product (Divoom speaker), so the brand tag is #playditoo.
const TAGS = {
	top5web: '#wordle #krillion #contexto #juegosdiarios #playditoo', // like @top5webgame: the games' names + #dailygames
	diario: '#fyp #playditoo #palabrasraras #juegodepalabras #krillion', // like @krillion.daily: #fyp + brand, plus 3 niche
	reto: '#fyp #playditoo #retomental #juegodepalabras #juegosenclase',
	como: '#fyp #playditoo #juegodepalabras #juegosenclase #krillion',
	lista: '#playditoo #krillion #wordle #juegosonline #juegosenclase',
	partida: '#fyp #playditoo #juegodepalabras #retomental #palabrasraras',
	clip: '#fyp #playditoo #juegosenclase #juegodepalabras #retomental',
	top5: '#krillion #wordle #ranking #juegosenclase #juegosonline', // like @top5webgame
	tier: '#tierlist #ranking #krillion #wordle #juegosenclase',
	parecidos: '#krillion #wordle #juegosonline #juegosenclase #playditoo',
	repaso: '#fyp #playditoo #palabrasraras #juegodepalabras #krillion'
};

// @playditoo, Monday → Sunday. The reto only on Friday.
// Mon→Sun. Mostly the exact @top5webgame carousel (their top posts: 2.1M and 820K views), where Ditoo is #2 among real games.
const PLAYDITOO: Row['template'][] = ['top5web', 'partida', 'top5web', 'parecidos', 'top5web', 'reto', 'top5web'];
const WEB_TITLES = ['Top 5 juegos diarios que de verdad molan', 'Top 5 juegos para jugar en clase', 'Top 5 juegos para el descanso del curro', 'Si te gusta Wordle, prueba estos 5', 'Top 5 juegos de menos de 3 minutos'];
const TOP5_DAYS = [1, 3, 5, 0];
const TOP5_CAPTIONS = ['¿me falta alguno? 👀', '¿estás de acuerdo?', '¿cuál es tu favorito?', '¿alguno más que debería probar?'];
const PARTIDA_CAPTIONS = ['¿tú qué habrías dicho? 👀', 'lo obvio aquí no vale 🎈', 'playditoo.com · 7 preguntas al día', '¿hasta dónde llegas tú?'];
const CLIP_CAPTIONS = ['playditoo.com 🎈', '¿a que no sacas un DITOO?', 'mis 3 minutos favoritos del día', 'el juego de la clase ahora mismo'];

export function planRange(from: string, days: number): Row[] {
	const rows: Row[] = [];
	for (let i = 0; i < days; i++) {
		const date = addDays(from, i);
		const n = dayFor(date);
		const off = offset(date);
		if (n > 1) {
			rows.push({
				date, account: 'ditoo.diario', template: 'respuestas', at: `${date}T09:00:00${off}`, fields: { day: n - 1 },
				title: `${date} · ditoo.diario · respuestas · misión ${n - 1}`,
				caption: 'Sígueme para más 🎈', hashtags: TAGS.diario
			});
		}
		const wd = new Date(date + 'T12:00:00Z').getUTCDay(); // 0 = Sunday
		const week = isoWeek(date);
		let template = PLAYDITOO[(wd + 6) % 7];
		if (template === 'como' && week % 2) template = 'clip'; // how-to every other week
		if (template === 'lista' && week % 2 === 0) template = 'partida'; // dartle-style list every other week
		if (n < 3 && (template === 'reto' || template === 'partida')) template = 'como'; // no past mission yet
		const fields: Record<string, number> = {};
		let caption = '';
		const past = Math.max(1, n - 2 - (i % 4)); // a mission that already ended (never today's)
		if (template === 'reto') { fields.day = past; fields.q = (n * 3 + i) % 7; caption = '¿tú qué habrías dicho? 👇'; }
		else if (template === 'partida') { fields.day = past; fields.hook = n % 4; caption = PARTIDA_CAPTIONS[n % 4]; }
		else if (template === 'clip') { fields.hook = n % 6; caption = CLIP_CAPTIONS[n % 4]; } // the robot picks Laura's next unused clip
		else if (template === 'como') caption = 'el juego diario donde lo obvio no vale 🎈 playditoo.com';
		else if (template === 'top5web') { fields.edition = (week * 4 + [1, 3, 5, 0].indexOf(wd) + 3) % 5; fields.day = Math.max(1, n - 1); caption = WEB_TITLES[fields.edition]; }
		else if (template === 'parecidos') caption = 'juegos como Krillion que sí merecen la pena 🎯 ¿cuál me falta? 👇';
		else caption = '¿cuál te falta? 🎯';
		rows.push({
			date, account: 'playditoo', template, at: `${date}T19:00:00${off}`, fields,
			title: `${date} · playditoo · ${template}${fields.day ? ` · misión ${fields.day}` : ''}`,
			caption, hashtags: TAGS[template]
		});
		if (TOP5_DAYS.includes(wd)) {
			const theme = (week * 4 + TOP5_DAYS.indexOf(wd)) % 5;
			rows.push({
				date, account: 'mar.juega', template: wd === 0 ? 'tier' : 'top5', at: `${date}T20:30:00${off}`, fields: { theme, day: Math.max(1, n - 1) },
				title: `${date} · mar.juega · ${wd === 0 ? 'tier list' : `top5 · tema ${theme + 1}`}`, caption: wd === 0 ? '¿cuál subirías de nivel? 👇' : TOP5_CAPTIONS[n % 4], hashtags: wd === 0 ? TAGS.tier : TAGS.top5
			});
		}
	}
	return rows;
}
