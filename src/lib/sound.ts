// Ditoo's sounds, made live with Web Audio: no files to download, all soft and short.
// Every sound is skipped when the player turned sound off.

import { load } from './game/storage';

let ctx: AudioContext | null = null;
let soundSetting: boolean | null = null;

/** Sound on/off, read once and kept in memory (the settings screen calls refreshSound). */
export function refreshSound() {
	soundSetting = load().settings.sound;
}

function make(): AudioContext | null {
	try {
		ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
		return ctx;
	} catch {
		return null;
	}
}

/** Creates the audio engine while the page is idle, so the first button press never waits for it. */
export function warmSound() {
	if (typeof window === 'undefined') return;
	const go = () => make();
	if ('requestIdleCallback' in window) (window as unknown as { requestIdleCallback: (f: () => void) => void }).requestIdleCallback(go);
	else setTimeout(go, 500);
}

function ac(): AudioContext | null {
	if (typeof window === 'undefined') return null;
	if (soundSetting === null) refreshSound();
	if (!soundSetting) return null;
	const a = make();
	if (a && a.state === 'suspended') a.resume();
	return a;
}

type Wave = OscillatorType;
/** One note: frequency glides from f0 to f1, with a quick fade in and out. */
function tone(f0: number, f1: number, dur: number, opts: { type?: Wave; vol?: number; at?: number; vib?: number } = {}) {
	const a = ac();
	if (!a) return;
	const t = a.currentTime + (opts.at ?? 0);
	const o = a.createOscillator();
	const g = a.createGain();
	o.type = opts.type ?? 'sine';
	o.frequency.setValueAtTime(f0, t);
	o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
	if (opts.vib) {
		const l = a.createOscillator();
		const lg = a.createGain();
		l.frequency.value = opts.vib;
		lg.gain.value = f0 * 0.04;
		l.connect(lg).connect(o.frequency);
		l.start(t);
		l.stop(t + dur);
	}
	const v = (opts.vol ?? 0.18) * 0.9;
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.03, dur / 4));
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	o.connect(g).connect(a.destination);
	o.start(t);
	o.stop(t + dur + 0.02);
}

/** A puff of air: filtered noise that sweeps from one pitch to another. */
function air(f0: number, f1: number, dur: number, vol = 0.12, at = 0) {
	const a = ac();
	if (!a) return;
	const t = a.currentTime + at;
	const len = Math.ceil(a.sampleRate * dur);
	const buf = a.createBuffer(1, len, a.sampleRate);
	const d = buf.getChannelData(0);
	for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
	const src = a.createBufferSource();
	src.buffer = buf;
	const f = a.createBiquadFilter();
	f.type = 'bandpass';
	f.Q.value = 1.4;
	f.frequency.setValueAtTime(f0, t);
	f.frequency.exponentialRampToValueAtTime(f1, t + dur);
	const g = a.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	src.connect(f).connect(g).connect(a.destination);
	src.start(t);
}

/** Soft pop for any button. */
export function tap() {
	tone(620, 380, 0.08, { type: 'sine', vol: 0.14 });
}

/** The balloon takes off: a whoosh that climbs. Higher answers climb longer. */
export function launch(pts = 50) {
	const k = 0.6 + Math.min(1, pts / 100) * 0.9;
	air(300, 2400, 0.9 * k, 0.1);
	tone(260, 520 + pts * 6, 0.8 * k, { type: 'triangle', vol: 0.07 });
}

/** Each companion's own little sound as it flies up with you. */
export function buddy(id: string) {
	switch (id) {
		case 'globo': // squeaky rubber
			tone(700, 900, 0.12, { type: 'triangle', vol: 0.1, at: 0.15 });
			tone(900, 760, 0.12, { type: 'triangle', vol: 0.1, at: 0.28 });
			break;
		case 'cometa': // whistle in the wind
			tone(1300, 1900, 0.45, { type: 'sine', vol: 0.07, at: 0.1, vib: 7 });
			break;
		case 'pajaro': // tweet tweet
			for (let i = 0; i < 3; i++) tone(2200, 3200, 0.07, { type: 'sine', vol: 0.08, at: 0.1 + i * 0.11 });
			break;
		case 'avion': // propeller hum
			tone(110, 160, 0.9, { type: 'sawtooth', vol: 0.035, at: 0.05, vib: 28 });
			break;
		case 'dirigible': // slow low hum
			tone(80, 95, 1.1, { type: 'triangle', vol: 0.09, at: 0.05, vib: 4 });
			break;
		case 'medusa': // bubbles
			for (let i = 0; i < 5; i++) tone(500 + i * 140, 900 + i * 160, 0.06, { type: 'sine', vol: 0.07, at: 0.1 + i * 0.08 });
			break;
		case 'ovni': // wobbly theremin
			tone(520, 1040, 0.9, { type: 'sine', vol: 0.07, at: 0.05, vib: 9 });
			break;
		case 'cohete': // rumble and blast
			air(120, 900, 1.0, 0.13, 0.05);
			tone(60, 140, 0.9, { type: 'sawtooth', vol: 0.04, at: 0.05 });
			break;
		case 'ballena': // whale song
			tone(180, 320, 0.7, { type: 'sine', vol: 0.1, at: 0.05, vib: 3 });
			tone(320, 220, 0.6, { type: 'sine', vol: 0.08, at: 0.7 });
			break;
	}
}

/** Gentle "nope" when an answer doesn't count. */
export function wrong() {
	tone(240, 170, 0.16, { type: 'triangle', vol: 0.12 });
	tone(200, 140, 0.18, { type: 'triangle', vol: 0.1, at: 0.12 });
}

/** One tick per second in the last 5 seconds, a little higher each time. */
export function tick(left: number) {
	tone(880 + (5 - left) * 90, 860 + (5 - left) * 90, 0.06, { type: 'square', vol: 0.05 });
}

/** Time's up: the balloon lets its air out. */
export function deflate() {
	air(1800, 200, 0.9, 0.12);
	tone(900, 180, 0.9, { type: 'sawtooth', vol: 0.04, vib: 22 });
}

const TIER_NOTES: Record<string, number[]> = {
	tierra: [392],
	nubes: [392, 494],
	estratosfera: [392, 494, 587],
	orbita: [392, 494, 587, 698],
	luna: [392, 494, 587, 698, 784],
	ditoo: [392, 494, 587, 784, 988, 1175]
};
/** Little chime when the result shows: the higher the tier, the longer the tune. */
export function chime(tier: string) {
	(TIER_NOTES[tier] ?? [392]).forEach((f, i) => tone(f, f, 0.22, { type: 'triangle', vol: 0.09, at: i * 0.08 }));
}

/** End of the mission. */
export function fanfare() {
	[523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.005, 0.35, { type: 'triangle', vol: 0.1, at: i * 0.12 }));
}
