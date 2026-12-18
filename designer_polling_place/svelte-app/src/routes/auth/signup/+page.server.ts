import { AUTH_URL, COOKIE_NAMES, formatAuthRequest, loginUser, removeUserSessionCookies, setUserSessionCookies } from '$lib/server/auth';
import { ensureValidOrigin } from '$lib/server/secure';
import type { Actions, PageServerLoad } from './$types';
import { fail, redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async () => {
	return {
		username: '',
		email: '',
		password: '',
		confirmPassword: '',
		message: '',
		loading: false,
		isError: false
	};
};

export const actions: Actions = {
	default: async ({ request, cookies, fetch }) => {
		try {
			ensureValidOrigin(request);
		} catch (err) {
			console.error("Origin check failed:", err);
			return fail(403, { message: "Forbidden.", isError: true });
		}

		const formData = await request.formData();

		// Never log form values on auth routes (they contain passwords).

		// your extraction
		const username = formData.get('username')?.toString() ?? '';
		const email = formData.get('email')?.toString() ?? '';
		const password = formData.get('password')?.toString() ?? '';
		const confirmPassword = formData.get('confirmPassword')?.toString() ?? '';



		if (password !== confirmPassword) {
			return fail(400, {
				message: 'Passwords must match!',
				isError: true
			});
		}

		if (password.length < 8) {
			return fail(400, {
				message: 'Password must be at least 8 characters!',
				isError: true
			});
		}

		try {
			const request = formatAuthRequest('POST', {
				username: username,
				email: email,
				password: password
			});
			const signupRes = await fetch(AUTH_URL + 'register', request);

			if (!signupRes.ok) {
				console.error("Signup failed with status", signupRes.status);
				return fail(500, {
					message: 'Signup failed. Try again later.',
					isError: true
				});
			}
		} catch (err) {
			console.log('Error during signup:', err);
			return fail(303, {
				message: 'We are sorry, a network error occurred. Please try again.',
				isError: true
			});
		}

		try {
			// immediatly sign in by making post to login
			await loginUser(username, password, cookies);
			console.warn(`SIGNUP - After Auto Login Attempt`);
		} catch (err) {
			console.error("loginUser failed in signup route:", err);
			return fail(403, { message: "Forbidden.", isError: true });
		}
		// no error redirect
		throw redirect(303, '/home');
	}
};
