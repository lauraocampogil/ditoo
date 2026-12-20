import { supabase, getSession } from './supabase';

/** Stripe payment link for Ditoo+ (5 €, one time, real payments). Test link: https://buy.stripe.com/test_bJe28r5LUfjYaiC5wAcbC00 */
export const PAY_LINK = 'https://buy.stripe.com/bJe28r5LUfjYaiC5wAcbC00';

const CACHE = 'ditoo:plus';

/** Last known answer, for an instant first paint. The account is the source of truth. */
export function cachedPlus(): boolean {
	try {
		return localStorage.getItem(CACHE) === '1';
	} catch {
		return false;
	}
}

function remember(v: boolean) {
	try {
		if (v) localStorage.setItem(CACHE, '1');
		else localStorage.removeItem(CACHE);
	} catch {
		/* storage unavailable */
	}
}

/** Does the signed-in player own Ditoo+? Only a real, not-refunded payment counts (test purchases don't).
 *  Signed out → false. Offline → last known answer. */
export async function checkPlus(): Promise<boolean> {
	try {
		const session = await getSession();
		if (!session) {
			remember(false);
			return false;
		}
		const { data, error } = await supabase.from('purchases').select('user_id').eq('user_id', session.user.id).eq('product', 'plus').limit(1).maybeSingle();
		if (error) return cachedPlus();
		remember(!!data);
		return !!data;
	} catch {
		return cachedPlus();
	}
}

/** Where to send a signed-in player to pay. The account id comes back to us with Stripe's notice. */
export function payUrl(userId: string, email?: string | null): string {
	const u = new URL(PAY_LINK);
	u.searchParams.set('client_reference_id', userId);
	if (email) u.searchParams.set('prefilled_email', email);
	return u.toString();
}

/** Ditoo's owner accounts: can play and review any day, also future ones. */
const OWNERS = ['lolasocampo@gmail.com', 'ditoostudio@gmail.com'];
export async function isOwner(): Promise<boolean> {
	try {
		const s = await getSession();
		return !!s?.user.email && OWNERS.includes(s.user.email.toLowerCase());
	} catch {
		return false;
	}
}
