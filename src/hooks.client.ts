import posthog from 'posthog-js';
import { dev } from '$app/env';
import type { HandleClientError } from '@sveltejs/kit/hooks';

// Initialize PostHog once when the app starts in the browser
export async function init() {
	const token = import.meta.env.PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
	// Leave the client uninitialized when the token is missing instead of passing an empty or placeholder key.
	if (!token) {
		if (dev) {
			console.error('PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once PUBLIC_POSTHOG_PROJECT_TOKEN is configured');
		}
		return;
	}

	const apiHost = import.meta.env.PUBLIC_POSTHOG_HOST?.trim();
	if (!apiHost) {
		if (dev) {
			console.error('PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once PUBLIC_POSTHOG_HOST is configured');
		}
		return;
	}

	posthog.init(token, {
		api_host: apiHost,
		ui_host: apiHost.includes('eu.') ? 'https://eu.posthog.com' : 'https://us.posthog.com',
		defaults: '2026-08-30',
		capture_exceptions: true,
		// Structured logs sent with posthog.logger (see src/lib/analytics.ts). Console output is not captured.
		logs: {
			serviceName: 'ditoo-web',
			environment: dev ? 'development' : 'production'
		}
	});
}

// Capture errors SvelteKit catches during navigation and rendering in the browser
export const handleError: HandleClientError = async ({ error }) => {
	if (import.meta.env.PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()) {
		posthog.captureException(error);
	}
};
