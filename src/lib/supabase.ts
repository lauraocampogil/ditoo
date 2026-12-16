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
	return supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href.split('#')[0] } });
}

export function signOut() {
	return supabase.auth.signOut();
}
