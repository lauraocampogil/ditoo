// A group game: the host's browser runs the game and broadcasts its state; the others send answers.
import { getGroupPrompts } from '../game/daily';
import { PACKS, packAllPrompts } from '../data/packs';
import { findAnswer, isBanned, norm, score, fallbackOk, aiShare } from '../game/scoring';
import type { Lang, PlanetType, Prompt } from '../game/types';
import { localTransport, supabaseTransport, type Transport } from './transport';
import { aiCheck, supabase } from '../supabase';

export const ROUNDS = 5;
export const TIME = 25;
const REVEAL_MS = 6500;
const MAX_PLAYERS = 8;

export interface Player {
	id: string;
	name: string;
	companion: string;
	host: boolean;
}

export type Outcome = 'allSame' | 'notSame' | 'ecoEnd' | 'unique' | 'collide' | 'eclipseEnd';

export interface Round {
	n: number;
	key: string;
	text: string;
	type: PlanetType;
	attempt: number;
	active: string[];
	banned: string[];
	answered: string[];
	left: number;
	/** What each player said in the previous try of this round (shown on a retry). */
	prev?: Record<string, string>;
	/** Retry help: the word most people agreed on last time (ECO). */
	hint?: string;
}

export interface Reveal {
	answers: Record<string, string>;
	hits: Record<string, string>;
	gained: Record<string, number>;
	outcome: Outcome;
}

export interface GameState {
	phase: 'lobby' | 'ask' | 'reveal' | 'end';
	/** The group's name, chosen by the host. */
	name: string;
	/** Open room: listed so anyone can join. */
	open: boolean;
	lang: Lang;
	players: Player[];
	scores: Record<string, number>;
	round: Round | null;
	reveal: Reveal | null;
}

/** All prompts a group game can use, by key. */
export function promptPool(lang: Lang): Map<string, Prompt> {
	const all = [...getGroupPrompts(lang), ...PACKS.flatMap((p) => packAllPrompts(p, lang))];
	return new Map(all.map((p) => [p.id, p]));
}

export const randomCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
const uid = () => Math.random().toString(36).slice(2, 10);

export class Room {
	state = $state<GameState | null>(null);
	me: Player;
	code: string;
	error = $state('');
	hostLeft = $state(false);
	full = $state(false);
	deadline = $state(0);

	private t: Transport;
	private pool: Map<string, Prompt>;
	private lastSeen = new Map<string, number>();
	private answers: Record<string, string> = {};
	private order: string[] = [];
	private revealUntil = 0;
	private roundDeadline = 0;
	private lastState = 0;
	private loop: ReturnType<typeof setInterval>;

	private local: boolean;

	constructor(opts: { code: string; host: boolean; name: string; companion: string; lang: Lang; local: boolean; roomName?: string; open?: boolean }) {
		this.code = opts.code;
		this.local = opts.local;
		// A refresh keeps the same player (and, for the host, the whole game), so nobody loses points
		const saved = Room.saved(opts.code);
		const host = saved ? saved.host : opts.host;
		this.me = { id: saved?.id ?? uid(), name: opts.name.slice(0, 16) || 'Ditoo', companion: opts.companion, host };
		this.pool = promptPool(saved?.game?.state.lang ?? opts.lang);
		const make = opts.local ? localTransport : supabaseTransport;
		this.t = make(opts.code, (type, payload) => this.onMessage(type, payload));
		if (host && saved?.game) {
			const g = saved.game;
			this.state = g.state;
			this.order = g.order;
			this.answers = g.answers;
			this.pending = g.pending;
			this.roundDeadline = g.roundDeadline; // the clock kept running during the refresh
			this.revealUntil = g.revealUntil;
			this.deadline = this.roundDeadline;
			for (const p of g.state.players) this.lastSeen.set(p.id, Date.now());
		} else if (host) {
			this.state = { phase: 'lobby', name: (opts.roomName ?? '').trim().slice(0, 24), open: !!opts.open, lang: opts.lang, players: [this.me], scores: { [this.me.id]: 0 }, round: null, reveal: null };
			this.lastSeen.set(this.me.id, Date.now());
		}
		this.save();
		this.t.send('hello', this.me);
		this.loop = setInterval(() => this.tick(), 500);
	}

	private static key(code: string) {
		return `ditoo:room:${code}`;
	}
	/** What this tab remembers about a room it is in (survives a refresh, kept 3 hours). */
	static saved(code: string): { id: string; host: boolean; game?: { state: GameState; order: string[]; answers: Record<string, string>; pending: Partial<Round> | null; roundDeadline: number; revealUntil: number; at: number } } | null {
		try {
			const v = JSON.parse(sessionStorage.getItem(Room.key(code)) ?? 'null');
			return v && Date.now() - (v.at ?? 0) < 3 * 3600 * 1000 ? v : null;
		} catch {
			return null;
		}
	}
	private save() {
		try {
			const v: Record<string, unknown> = { id: this.me.id, host: this.isHost, at: Date.now() };
			if (this.isHost && this.state)
				v.game = { state: $state.snapshot(this.state), order: this.order, answers: this.answers, pending: this.pending, roundDeadline: this.roundDeadline, revealUntil: this.revealUntil, at: Date.now() };
			sessionStorage.setItem(Room.key(this.code), JSON.stringify(v));
		} catch {
			/* storage full or blocked */
		}
	}

	get isHost() {
		return this.me.host;
	}

	prompt(): Prompt | undefined {
		return this.state?.round ? this.pool.get(this.state.round.key) : undefined;
	}

	/** Local check before sending: is it a correct, allowed answer? */
	check(word: string): 'ok' | 'banned' | 'unknown' {
		const p = this.prompt();
		const r = this.state?.round;
		if (!p || !r) return 'unknown';
		if (isBanned(p, word) || r.banned.some((b) => norm(b) === norm(findAnswer(p, word)?.w ?? word))) return 'banned';
		return findAnswer(p, word) ? 'ok' : 'unknown';
	}

	answer(word: string) {
		const r = this.state?.round;
		if (!r) return;
		const msg = { id: this.me.id, n: r.n, attempt: r.attempt, word };
		if (this.isHost) this.receiveAnswer(msg);
		else this.t.send('answer', msg);
	}

	start() {
		if (!this.isHost || !this.state || this.state.players.length < 2) return;
		const keys = [...this.pool.keys()].sort(() => Math.random() - 0.5);
		this.order = keys.slice(0, ROUNDS);
		this.state.scores = Object.fromEntries(this.state.players.map((p) => [p.id, 0]));
		this.newRound(1);
	}

	/** Host: open or close the room to strangers. */
	setOpen(open: boolean) {
		if (!this.isHost || !this.state) return;
		this.state.open = open;
		this.broadcast();
		this.beat(true);
	}

	private lastBeat = 0;
	/** Host heartbeat for the room list and the invite screen (every 15 s, or now). */
	private beatPhase = '';
	private beat(now = false) {
		const s = this.state;
		if (!this.isHost || !s || this.local) return;
		if (s.phase !== this.beatPhase) {
			this.beatPhase = s.phase;
			now = true;
		}
		if (!now && Date.now() - this.lastBeat < 15000) return;
		this.lastBeat = Date.now();
		supabase
			.rpc('room_beat', { p_code: this.code, p_name: s.name, p_lang: s.lang, p_players: s.players.length, p_phase: s.phase, p_open: s.open, p_host: this.me.id })
			.then(() => {});
	}

	again() {
		if (!this.isHost || !this.state) return;
		this.state.phase = 'lobby';
		this.state.round = null;
		this.state.reveal = null;
		this.broadcast();
	}

	/** Leaving on purpose (not a refresh): forget the room on this device. */
	quit() {
		try {
			sessionStorage.removeItem(Room.key(this.code));
		} catch {
			/* ignore */
		}
		this.leave();
	}

	leave() {
		this.t.send('bye', { id: this.me.id });
		if (this.isHost && !this.local) supabase.rpc('room_close', { p_code: this.code, p_host: this.me.id }).then(() => {});
		clearInterval(this.loop);
		this.t.close();
	}

	// ---- messages
	private onMessage(type: string, payload: any) {
		if (this.isHost) {
			if (type === 'hello') this.join(payload as Player);
			else if (type === 'answer') this.receiveAnswer(payload);
			else if (type === 'bye') this.drop(payload.id);
		} else if (type === 'state') {
			const s = payload as GameState & { full?: string[] };
			if (s.full?.includes(this.me.id)) {
				this.full = true;
				return;
			}
			this.lastState = Date.now();
			if (s.round) this.deadline = Date.now() + s.round.left;
			this.state = s;
		} else if (type === 'reject' && payload.id === this.me.id) {
			this.error = payload.reason;
		}
	}

	private join(p: Player) {
		const s = this.state;
		if (!s) return;
		this.lastSeen.set(p.id, Date.now());
		if (s.players.some((x) => x.id === p.id)) return;
		if (s.players.length >= MAX_PLAYERS) {
			this.t.send('state', { ...$state.snapshot(s), full: [p.id] });
			return;
		}
		s.players = [...s.players, { ...p, host: false }];
		if (s.scores[p.id] === undefined) s.scores[p.id] = 0;
		this.broadcast();
	}

	private drop(id: string) {
		const s = this.state;
		if (!s || id === this.me.id) return;
		s.players = s.players.filter((p) => p.id !== id);
		if (s.round) s.round.active = s.round.active.filter((x) => x !== id);
		this.broadcast();
	}

	private async receiveAnswer(m: { id: string; n: number; attempt: number; word: string }) {
		const valid = () => {
			const s = this.state;
			const r = s?.round;
			return !!s && !!r && s.phase === 'ask' && m.n === r.n && m.attempt === r.attempt && r.active.includes(m.id) && !r.answered.includes(m.id);
		};
		let p = this.prompt();
		if (!valid() || !p) return;
		// A real answer missing from the lists: ask the AI (the same check as solo, cached for everyone)
		if (!findAnswer(p, m.word) && !isBanned(p, m.word)) {
			const v = await aiCheck(p.text, m.word.trim(), this.state!.lang, p.answers.map((a) => a.w));
			p = this.prompt();
			if (!valid() || !p) return;
			const twin = v.ok && v.same ? findAnswer(p, v.same) : null;
			if (twin) twin.alt = [...(twin.alt ?? []), m.word.trim()];
			else if ((v.ok || (v.ok === null && fallbackOk(m.word))) && !findAnswer(p, m.word)) p.answers.push({ w: v.canonical || m.word.trim(), p: aiShare(v.rarity, v.ok === true, p.answers, v.share), alt: [m.word.trim()] });
		}
		const s = this.state!;
		const r = s.round!;
		const hit = findAnswer(p, m.word);
		const banned = isBanned(p, m.word) || (hit && r.banned.some((b) => norm(b) === norm(hit.w)));
		if (!hit || banned) {
			this.t.send('reject', { id: m.id, reason: banned ? 'banned' : 'unknown' });
			if (m.id === this.me.id) this.error = banned ? 'banned' : 'unknown';
			return;
		}
		this.answers[m.id] = m.word;
		r.answered = [...r.answered, m.id];
		this.broadcast();
		if (r.answered.length >= r.active.length) this.evaluate();
	}

	// ---- host game flow
	private newRound(n: number, keep?: Partial<Round>) {
		const s = this.state;
		if (!s) return;
		const key = keep?.key ?? this.order[n - 1];
		const p = this.pool.get(key);
		if (!p) return;
		this.answers = {};
		this.roundDeadline = Date.now() + TIME * 1000;
		this.deadline = this.roundDeadline;
		s.round = {
			n,
			key,
			text: p.text,
			type: keep?.type ?? (Math.random() < 0.5 ? 'eco' : 'eclipse'),
			attempt: keep?.attempt ?? 1,
			active: keep?.active ?? s.players.map((x) => x.id),
			banned: keep?.banned ?? [],
			answered: [],
			left: TIME * 1000,
			prev: keep?.prev,
			hint: keep?.hint
		};
		s.reveal = null;
		s.phase = 'ask';
		this.broadcast();
	}

	private evaluate() {
		const s = this.state;
		const r = s?.round;
		const p = this.prompt();
		if (!s || !r || !p || s.phase !== 'ask') return;
		const hits: Record<string, string> = {};
		for (const [id, w] of Object.entries(this.answers)) hits[id] = findAnswer(p, w)?.w ?? w;
		const groups = new Map<string, string[]>();
		for (const id of r.active) {
			const h = hits[id];
			if (!h) continue;
			groups.set(h, [...(groups.get(h) ?? []), id]);
		}
		const gained: Record<string, number> = {};
		let outcome: Outcome;
		let next: Partial<Round> | null = null;
		if (r.type === 'eco') {
			const all = r.active.every((id) => hits[id]) && groups.size === 1 && r.active.length > 1;
			if (all) {
				outcome = 'allSame';
				for (const id of r.active) gained[id] = 100 - 30 * (r.attempt - 1);
			} else if (r.attempt < 3) {
				outcome = 'notSame';
				// Try again with everyone's last words on screen; the most said one is the hint
				const top = [...groups.entries()].sort((a, b) => b[1].length - a[1].length)[0];
				next = { key: r.key, type: 'eco', attempt: r.attempt + 1, active: s.players.map((x) => x.id), banned: [], prev: { ...hits }, hint: top && top[1].length >= 2 ? top[0] : undefined };
			} else {
				outcome = 'ecoEnd';
				const biggest = Math.max(0, ...[...groups.values()].map((g) => g.length));
				if (biggest >= 2) for (const g of groups.values()) if (g.length === biggest) for (const id of g) gained[id] = 30;
			}
		} else {
			const collided: string[] = [];
			const collidedWords: string[] = [];
			for (const [w, ids] of groups) {
				if (ids.length === 1) gained[ids[0]] = Math.max(40, score({ ...p, type: 'eclipse' }, this.answers[ids[0]]).pts);
				else {
					collided.push(...ids);
					collidedWords.push(w);
				}
			}
			if (!collided.length) outcome = 'unique';
			else if (r.attempt < 3) {
				outcome = 'collide';
				next = { key: r.key, type: 'eclipse', attempt: r.attempt + 1, active: collided, banned: [...r.banned, ...collidedWords], prev: { ...hits } };
			} else outcome = 'eclipseEnd';
		}
		for (const [id, pts] of Object.entries(gained)) s.scores[id] = (s.scores[id] ?? 0) + pts;
		s.reveal = { answers: { ...this.answers }, hits, gained, outcome };
		s.phase = 'reveal';
		this.revealUntil = Date.now() + REVEAL_MS;
		this.pending = next;
		this.broadcast();
	}

	private pending: Partial<Round> | null = null;
	private ticks = 0;

	continue() {
		const s = this.state;
		if (!this.isHost || !s || s.phase !== 'reveal' || !s.round) return;
		if (this.pending) {
			const next = this.pending;
			this.pending = null;
			this.newRound(s.round.n, next);
		} else if (s.round.n < ROUNDS) this.newRound(s.round.n + 1);
		else {
			s.phase = 'end';
			this.broadcast();
		}
	}

	private broadcast() {
		const s = this.state;
		if (!s) return;
		if (s.round) s.round.left = Math.max(0, this.roundDeadline - Date.now());
		this.t.send('state', $state.snapshot(s));
		this.lastState = Date.now();
		this.save();
		this.beat();
	}

	private tick() {
		const now = Date.now();
		this.ticks++;
		if (!this.isHost) {
			if (this.ticks % 4 === 0) this.t.send('hello', this.me);
			if (this.state && now - this.lastState > 12000) this.hostLeft = true;
			return;
		}
		const s = this.state;
		if (!s) return;
		this.lastSeen.set(this.me.id, now);
		for (const p of s.players) if (now - (this.lastSeen.get(p.id) ?? now) > 12000) this.drop(p.id);
		if (s.phase === 'ask' && (now > this.roundDeadline || (s.round && s.round.active.length > 0 && s.round.answered.length >= s.round.active.length))) this.evaluate();
		else if (s.phase === 'reveal' && now > this.revealUntil) this.continue();
		else if (now - this.lastState > 2000) this.broadcast();
	}
}
