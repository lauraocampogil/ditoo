import type { PostHogInterface as PostHog } from 'posthog-js';

const browser = typeof window !== 'undefined';

/** Public project key (safe to ship in the page). EU region. */
const KEY = 'phc_vWA5FadCvZ7nzWySWEJkwbsLKbBcKUfeQWJ2VU738VXi';
const HOST = 'https://eu.i.posthog.com';

let ph: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;
const queue: [string, Record<string, unknown>][] = [];

/** Only the live site sends data (not previews or local builds). */
const live = () => browser && /(^|\.)playditoo\.com$/.test(location.hostname);

/**
 * Cookieless PostHog: nothing is stored on the device (memory persistence),
 * so no consent banner is needed. Loaded after the page is idle so it never slows a tap.
 */
export function initAnalytics(): Promise<PostHog | null> {
	if (!live()) return Promise.resolve(null);
	if (loading) return loading;
	loading = import('posthog-js').then(({ default: posthog }) => {
		posthog.init(KEY, {
			api_host: HOST,
			persistence: 'memory',
			disable_persistence: false,
			person_profiles: 'identified_only',
			capture_pageview: 'history_change',
			capture_pageleave: true,
			autocapture: false,
			disable_session_recording: true,
			ip: false,
			loaded: (p) => {
				ph = p as unknown as PostHog;
				for (const [e, props] of queue.splice(0)) p.capture(e, props);
			}
		});
		ph = posthog as unknown as PostHog;
		return ph;
	}).catch(() => null);
	return loading;
}

/** Record a product event. Safe to call anywhere; it queues until PostHog is ready. */
export function track(event: string, props: Record<string, unknown> = {}) {
	if (!live()) return;
	if (ph) ph.capture(event, props);
	else {
		queue.push([event, props]);
		initAnalytics();
	}
}

/** Link events to a signed-in player (their Supabase id, never the email). */
let identified: Promise<void> = Promise.resolve();
export function identify(userId: string | null | undefined): Promise<void> {
	if (!userId || !live()) return Promise.resolve();
	identified = initAnalytics().then(
		(p) =>
			new Promise<void>((resolve) => {
				if (!p) return resolve();
				if (p.get_distinct_id() === userId) return resolve();
				// identify reloads the flags for this player; wait for that reload (max 1.5 s)
				let sync = true;
				const t = setTimeout(resolve, 1500);
				p.onFeatureFlags(() => {
					if (sync) return;
					clearTimeout(t);
					resolve();
				});
				sync = false;
				p.identify(userId);
			})
	);
	return identified;
}

/**
 * A/B test: returns the variant of a PostHog feature flag, or `fallback`
 * when PostHog is off, slow (max 1.5 s) or the flag doesn't exist.
 */
export async function variant(flag: string, fallback = 'control'): Promise<string> {
	const p = await initAnalytics();
	if (!p) return fallback;
	await identified;
	return new Promise((resolve) => {
		const done = (v: unknown) => resolve(typeof v === 'string' ? v : fallback);
		const t = setTimeout(() => done(p.getFeatureFlag(flag)), 1500);
		p.onFeatureFlags(() => {
			clearTimeout(t);
			done(p.getFeatureFlag(flag));
		});
	});
}
