import type { Lang } from './game/types';

/** Companions unlock with the daily streak, like Krillion's dive buddies. */
export interface CompanionDef {
	id: string;
	streak: number;
	name: Record<Lang, string>;
}

export const COMPANIONS: CompanionDef[] = [
	{ id: 'globo', streak: 1, name: { es: 'Globito', fr: 'Petit ballon', en: 'Little Balloon' } },
	{ id: 'cometa', streak: 5, name: { es: 'Cometa', fr: 'Cerf-volant', en: 'Kite' } },
	{ id: 'pajaro', streak: 14, name: { es: 'Pajarito', fr: 'Oisillon', en: 'Birdie' } },
	{ id: 'avion', streak: 30, name: { es: 'Avión de papel', fr: 'Avion en papier', en: 'Paper Plane' } },
	{ id: 'dirigible', streak: 45, name: { es: 'Dirigible', fr: 'Dirigeable', en: 'Airship' } },
	{ id: 'medusa', streak: 60, name: { es: 'Medusa espacial', fr: 'Méduse spatiale', en: 'Space Jelly' } },
	{ id: 'ovni', streak: 75, name: { es: 'Ovni', fr: 'Ovni', en: 'UFO' } },
	{ id: 'cohete', streak: 100, name: { es: 'Cohete', fr: 'Fusée', en: 'Rocket' } },
	{ id: 'ballena', streak: 150, name: { es: 'Ballena voladora', fr: 'Baleine volante', en: 'Sky Whale' } }
];

export const unlocked = (c: CompanionDef, bestStreak: number) => c.streak <= Math.max(1, bestStreak);
