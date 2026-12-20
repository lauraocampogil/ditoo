// What Ditoo's TikTok accounts post each day (no AI: everything comes from the real game).
//   @ditoo.diario  09:00  "respuestas": yesterday's mission, one rare answer per question
//   @playditoo     19:00  "reto" most days; "como" (how to play) and "lista" (daily games) every other week
import { LAUNCH } from '../../src/lib/game/daily';

export type Row = {
	date: string;
	account: 'playditoo' | 'ditoo.diario';
	template: 'respuestas' | 'reto' | 'como' | 'lista';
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

const TAGS = {
	diario: '#ditoo #juegodiario #wordle #trivia #juegos #respuestas',
	reto: '#ditoo #reto #wordle #juegosdiarios #trivia #clase',
	como: '#ditoo #juegodiario #wordle #trivia #juegosonline',
	lista: '#ditoo #wordle #juegosdiarios #worldle #krillion #trivia'
};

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
				caption: `Ditoo #${n - 1} · ¿cuántas habías dicho? 🎈`, hashtags: TAGS.diario
			});
		}
		const wd = new Date(date + 'T12:00:00Z').getUTCDay(); // 0 = Sunday
		const even = isoWeek(date) % 2 === 0;
		let template: Row['template'] = 'reto';
		if (wd === 3 && even) template = 'como';
		if (wd === 6 && !even) template = 'lista';
		if (n < 2) template = template === 'reto' ? 'como' : template; // no past mission yet
		const fields: Record<string, number> = {};
		let caption = '';
		if (template === 'reto') {
			// a question from a mission that already ended (never today's)
			fields.day = Math.max(1, n - 2 - (i % 4));
			fields.q = (n * 3 + i) % 7;
			caption = '¿tú qué habrías dicho? 👇';
		} else if (template === 'como') caption = 'el juego diario donde lo obvio no vale 🎈 playditoo.com';
		else caption = '¿cuál te falta? 🎯';
		rows.push({
			date, account: 'playditoo', template, at: `${date}T19:00:00${off}`, fields,
			title: `${date} · playditoo · ${template}${fields.day ? ` · misión ${fields.day} p${fields.q + 1}` : ''}`,
			caption, hashtags: TAGS[template]
		});
	}
	return rows;
}
