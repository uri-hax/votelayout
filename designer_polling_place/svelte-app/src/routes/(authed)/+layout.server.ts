import { COOKIE_NAMES } from '$lib/server/auth';
import { demoModeUrl } from '$lib/config/common';
import { redirect } from '@sveltejs/kit';

export function load({ cookies, url }) {
	// Do not log cookie values: auth_token is a bearer JWT.

	const isLoggedIn = cookies.get(COOKIE_NAMES.LOGGEDIN);
	const hasAuthToken = cookies.get(COOKIE_NAMES.AUTH);
	const isDemoPath = url.href.includes(`/${demoModeUrl}`);

	if ((!isLoggedIn || !hasAuthToken) && !isDemoPath) {
		console.warn(`WARNING: in +layout.server.ts - redirecting to ${`/auth/login?redirectTo=${url.pathname}`}`);
		redirect(303, `/auth/login?redirectTo=${url.pathname}`);
	}
}
