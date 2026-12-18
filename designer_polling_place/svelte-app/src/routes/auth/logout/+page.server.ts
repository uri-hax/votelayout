import { removeUserSessionCookies } from '$lib/server/auth';
import type { Actions } from './$types';
import { redirect } from '@sveltejs/kit';

export const actions: Actions = {
	default: async ({ cookies }) => {
		console.log(`logout event received`);
		await removeUserSessionCookies(cookies);
		throw redirect(303, '/auth/login');
	}
};
