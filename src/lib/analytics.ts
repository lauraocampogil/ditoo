import posthog from 'posthog-js';
import { browser } from '$app/env';

/**
 * Capture a product event. Safe to call anywhere: it does nothing outside the browser
 * and when PostHog was not initialised (no token configured), and never throws.
 * Never put personal data (emails, names, typed answers) in `properties`.
 */
export function track(event: string, properties?: Record<string, unknown>): void {
	if (!browser || !posthog.__loaded) return;
	try {
		posthog.capture(event, properties);
	} catch {
		/* analytics must never break the game */
	}
}

/**
 * Send a structured log line to PostHog Logs. Only lines written through this helper are
 * exported; the app's own console output is not. Same guards as `track`, and never throws.
 * Attributes must be small and free of personal data (no emails, names, typed answers, free text).
 */
export function log(level: 'info' | 'warn' | 'error', message: string, attributes?: Record<string, string | number | boolean>): void {
	if (!browser || !posthog.__loaded) return;
	try {
		posthog.logger[level](message, attributes);
	} catch {
		/* logging must never break the game */
	}
}
