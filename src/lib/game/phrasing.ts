import type { Lang } from './types';

/**
 * The prompts are written as "Di …" / "Dis …" / "Name …". Shown like that 7 times in a row they feel repetitive,
 * so each prompt gets one of a few natural openings (always the same one for the same prompt).
 */
const OPEN: Record<Lang, { re: RegExp; ways: ((r: string) => string | null)[] }> = {
	es: {
		re: /^Di\s+/,
		ways: [
			(r) => cap(r),
			(r) => `Piensa en ${r}`,
			(r) => cap(r),
			(r) => `Escribe ${r}`,
			(r) => `Nombra ${r}`,
			(r) => (/^(un|una|algo)\b/.test(r) ? `¿Se te ocurre ${r}?` : null)
		]
	},
	fr: {
		re: /^Dis\s+/,
		ways: [
			(r) => cap(r),
			(r) => (/^(le|la|les|l’|l')/i.test(r) ? null : `Pense à ${r}`),
			(r) => cap(r),
			(r) => `Écris ${r}`,
			(r) => `Trouve ${r}`,
			(r) => (/^(un|une|quelque)\b/.test(r) ? `Tu vois ${r} ?` : null)
		]
	},
	en: {
		re: /^Name\s+/,
		ways: [
			(r) => cap(r),
			(r) => `Think of ${r}`,
			(r) => `Name ${r}`,
			(r) => `Type ${r}`,
			(r) => cap(r),
			(r) => (/^(a|an|something)\b/.test(r) ? `Can you think of ${r}?` : null)
		]
	}
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function phrase(text: string, lang: Lang): string {
	const o = OPEN[lang];
	if (!o?.re.test(text)) return text;
	const rest = text.replace(o.re, '');
	const h = hash(text);
	for (let i = 0; i < o.ways.length; i++) {
		const t = o.ways[(h + i) % o.ways.length](rest);
		if (t) return t;
	}
	return text;
}
