import type { Result, Tier } from './types';
import { rankOf } from './scoring';
import { t } from '../i18n';
import type { Lang } from './types';

const EMOJI: Record<Tier, string> = {
	ditoo: '🌟',
	luna: '🌙',
	orbita: '🪐',
	estratosfera: '☁️',
	nubes: '🌫️',
	tierra: '🌱'
};

export function shareText(lang: Lang, day: number, results: Result[]): string {
	const total = results.reduce((s, r) => s + r.pts, 0);
	const line = results.map((r) => EMOJI[r.tier]).join('');
	const rank = t(lang, `rank.${rankOf(results)}`);
	return `Ditoo #${day} · ${rank}\n${line} ${total}\nplayditoo.com`;
}
