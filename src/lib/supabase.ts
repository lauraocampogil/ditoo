import { createClient, type Session } from '@supabase/supabase-js';

// Public values: the publishable key only allows what the database rules (RLS) allow.
export const SUPABASE_URL = 'https://gfzgormxygontocwhugw.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_4C7AZunYUljVv71HPUy5qQ_0h7qDXDU';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
	auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
});

export async function getSession(): Promise<Session | null> {
	try {
		const { data } = await supabase.auth.getSession();
		return data.session;
	} catch {
		return null;
	}
}

export function signInWithGoogle() {
	return supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href.split('#')[0], queryParams: { prompt: 'select_account' } } });
}

export function signOut() {
	return supabase.auth.signOut();
}

// Legacy anon key (a JWT): edge functions check it before running.
const ANON_JWT =
	'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdmemdvcm14eWdvbnRvY3dodWd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MTk2MDcsImV4cCI6MjExMjk5NTYwN30.qwnv7vowarkjY4vF21cwYuUV3T_HeiSDOf_UdiAZlZA';

/** Ask the server (AI + cache) whether an answer missing from the lists is correct. ok=null: could not check. */
export type AiVerdict = { ok: boolean | null; canonical?: string; same?: string | null; rarity?: 'common' | 'uncommon' | 'rare' | null; share?: number | null };

export async function aiCheck(prompt: string, word: string, lang: string, known: string[] = []): Promise<AiVerdict> {
	try {
		const ctrl = new AbortController();
		const timer = setTimeout(() => ctrl.abort(), 3000);
		const res = await fetch(`${SUPABASE_URL}/functions/v1/check-answer`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ANON_JWT}`, apikey: ANON_JWT },
			body: JSON.stringify({ prompt, word, lang, known: known.slice(0, 40) }),
			signal: ctrl.signal
		});
		clearTimeout(timer);
		if (!res.ok) return { ok: null };
		return await res.json();
	} catch {
		return { ok: null };
	}
}
