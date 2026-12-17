export type Lang = 'es' | 'fr' | 'en';
export type PlanetType = 'eco' | 'eclipse';

/** One accepted answer. `p` is the share of players (in %) who give it. */
export interface Answer {
	w: string;
	p: number;
	alt?: string[];
}

export interface Prompt {
	id: string;
	type: PlanetType;
	text: string;
	/** Words that may never be used as an answer (the category itself). */
	ban?: string[];
	answers: Answer[];
	/** Real answers from players so far, once there are enough of them. */
	live?: { total: number; n: Record<string, number> };
}

export interface Daily {
	number: number;
	lang: Lang;
	prompts: Prompt[];
}

export type Tier = 'ditoo' | 'luna' | 'orbita' | 'estratosfera' | 'nubes' | 'tierra';

export interface Result {
	promptId: string;
	type: PlanetType;
	answer: string;
	hit: string | null;
	share: number | null;
	pts: number;
	tier: Tier;
	valid: boolean;
}
