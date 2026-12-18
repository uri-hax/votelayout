import type { Actions, PageServerLoad } from './$types';
import { redirect, fail } from '@sveltejs/kit';
import { ensureValidOrigin } from '$lib/server/secure';
import { loginUser } from '$lib/server/auth';

// TODO cleanup this function
export const load: PageServerLoad = ({ cookies }) => {
	console.log(`login PageServerLoad`);
	// If sessionStorage 'signup' flag is passed via query or cookie in a real flow, handle it here
	return {
		message: '',
		isError: false
	};
};

export const actions: Actions = {
	default: async ({ request, cookies, fetch }) => {
		console.log(`login actions`);
		try {
			ensureValidOrigin(request);
		} catch (err) {
			console.error("Origin check failed:", err);
			return fail(403, { message: "Forbidden.", isError: true });
		}

		try {
			const formData = await request.formData();
			const credential = formData.get('credential')?.toString() ?? '';
			const password = formData.get('password')?.toString() ?? '';
			await loginUser(credential, password, cookies);
		} catch (err) {
			console.error("loginUser failed in login route:", err);
			return fail(403, { message: "Forbidden.", isError: true });
		}
		// no error redirect
		throw redirect(303, '/home');
	}
};
