import type { Daily, Result, Tier } from './types';
import { score } from './scoring';

/** Deterministic random numbers, so everyone sees the same curve for a given day. */
function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Totals of today's players. Until real answers come from the server, players are
 * simulated from the answer shares (each one picks answers as often as people say them).
 */
export function simulateTotals(daily: Daily, players = 1500): number[] {
	const rand = rng(daily.number * 7919 + daily.lang.charCodeAt(0));
	const pick = daily.prompts.map((p) => {
		const total = p.answers.reduce((s, a) => s + a.p, 0);
		return () => {
			// about 1 in 12 answers is late or not recognised
			if (rand() < 0.08) return 0;
			let r = rand() * total;
			for (const a of p.answers) {
				r -= a.p;
				if (r <= 0) return score(p, a.w).pts;
			}
			return score(p, p.answers[0].w).pts;
		};
	});
	return Array.from({ length: players }, () => pick.reduce((s, f) => s + f(), 0)).sort((a, b) => a - b);
}

export function percentile(totals: number[], mine: number): number {
	if (!totals.length) return 0;
	const below = totals.filter((t) => t < mine).length;
	return Math.round((below / totals.length) * 100);
}

/** Smoothed histogram as an SVG path inside a w×h box (x from 0 to max points). */
export function curvePath(totals: number[], w: number, h: number, max = 700, bins = 40): { line: string; area: string } {
	const counts = Array(bins).fill(0);
	for (const t of totals) counts[Math.min(bins - 1, Math.floor((t / max) * bins))]++;
	const smooth = counts.map((_, i) => {
		let s = 0, n = 0;
		for (let k = -2; k <= 2; k++) {
			const c = counts[i + k];
			if (c !== undefined) { const wgt = 3 - Math.abs(k); s += c * wgt; n += wgt; }
		}
		return s / n;
	});
	const top = Math.max(...smooth, 1);
	const pts = smooth.map((c, i) => [((i + 0.5) / bins) * w, h - (c / top) * (h - 6)]);
	let line = `M0 ${h} L${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
	for (let i = 1; i < pts.length; i++) {
		const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
		const mx = (x0 + x1) / 2;
		line += ` C${mx.toFixed(1)} ${y0.toFixed(1)} ${mx.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
	}
	line += ` L${w} ${h}`;
	return { line, area: line + ' Z' };
}

export const TIER_FILL: Record<Tier, string> = {
	ditoo: '#f2b35b',
	luna: '#f7efd8',
	orbita: '#b8a6e3',
	estratosfera: '#8fc1e8',
	nubes: '#f4b6c2',
	tierra: '#e8998c'
};

/** Picture to share (no emojis): sky, score, rank and the 7 balloons of the day. */
export async function shareImage(o: { day: number; label: string; link: boolean; km: string; rank: string; better: string; invite: string; results: Result[] }): Promise<Blob | null> {
	const W = 1080, H = 1350;
	const c = document.createElement('canvas');
	c.width = W;
	c.height = H;
	const g = c.getContext('2d');
	if (!g) return null;
	try { await document.fonts.load('80px "Patrick Hand"'); } catch { /* font is optional */ }
	const font = (px: number) => `${px}px "Patrick Hand", "Comic Sans MS", sans-serif`;
	const sky = g.createLinearGradient(0, H, 0, 0);
	[[0, '#f7e4d8'], [0.25, '#ecc6d6'], [0.5, '#b8bde8'], [0.75, '#3a3f80'], [1, '#14152f']].forEach(([s, col]) => sky.addColorStop(s as number, col as string));
	g.fillStyle = sky;
	g.fillRect(0, 0, W, H);
	for (let k = 0; k < 60; k++) {
		g.fillStyle = `rgba(255,255,255,${0.3 + (k % 4) * 0.15})`;
		g.beginPath();
		g.arc((k * 173) % W, (k * 97) % 520, 2 + (k % 3), 0, Math.PI * 2);
		g.fill();
	}
	g.textAlign = 'center';
	g.fillStyle = '#f7efd8';
	g.font = font(110);
	g.fillText('ditoo', W / 2, 170);
	g.font = font(40);
	g.fillText(o.label, W / 2, 225);
	g.font = font(150);
	g.fillText(`${o.km} km`, W / 2, 400);
	g.font = font(58);
	g.fillText(o.rank, W / 2, 480);
	g.font = font(34);
	g.fillStyle = 'rgba(255,255,255,.85)';
	g.fillText(o.better, W / 2, 535);
	// balloons: height = points of each answer
	const left = 130, gap = (W - 2 * left) / 6, ground = 1110, top = 640;
	g.strokeStyle = 'rgba(63,51,71,.25)';
	g.lineWidth = 3;
	g.setLineDash([4, 14]);
	g.beginPath();
	g.moveTo(80, ground);
	g.lineTo(W - 80, ground);
	g.stroke();
	g.setLineDash([]);
	o.results.forEach((r, k) => {
		const x = left + k * gap;
		const y = ground - 40 - (r.pts / 100) * (ground - top - 80);
		g.strokeStyle = '#3f3347';
		g.lineWidth = 3;
		g.beginPath();
		g.moveTo(x, y + 40);
		g.quadraticCurveTo(x - 10, (y + ground) / 2, x, ground);
		g.stroke();
		g.fillStyle = r.valid ? TIER_FILL[r.tier] : 'rgba(255,255,255,.4)';
		g.beginPath();
		g.ellipse(x, y, 34, 42, 0, 0, Math.PI * 2);
		g.fill();
		g.lineWidth = 4;
		g.stroke();
		g.fillStyle = 'rgba(255,255,255,.7)';
		g.beginPath();
		g.ellipse(x - 12, y - 16, 6, 11, -0.5, 0, Math.PI * 2);
		g.fill();
	});
	g.fillStyle = '#e8998c';
	g.beginPath();
	g.moveTo(0, H);
	g.lineTo(0, 1160);
	g.bezierCurveTo(260, 1100, 520, 1110, 760, 1150);
	g.bezierCurveTo(900, 1130, 1000, 1130, W, 1150);
	g.lineTo(W, H);
	g.fill();
	g.fillStyle = '#3f3347';
	g.font = font(44);
	g.fillText(o.invite, W / 2, 1245);
	if (o.link) {
		g.font = font(52);
		g.fillText('playditoo.com', W / 2, 1310);
	}
	return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
