import { fail, type Cookies } from '@sveltejs/kit';

const MAJOR_VERSION = 0;

export const API_URL = `http://localhost:8080/api/v${MAJOR_VERSION}/`
export const AUTH_URL = `${API_URL}auth/`
export const PROXY_URL = `apiproxy/`

export const COOKIE_NAMES = {
	AUTH: 'auth_token',
	LOGGEDIN: 'logged_in',
	SESSIONID: 'session_id',
    USERNAME: 'user_name',
	CSRF: 'csrf_token'
} as const;

export type CookieName = typeof COOKIE_NAMES[keyof typeof COOKIE_NAMES];


/**
 * Format a payload for use with HTTP only used with auth endpoints
 * @param {string} method The HTTP method to use (GET, POST, etc...)
 * @param {object} payload The information to be sent
 * @return {object} The formatted payload to be sent to the backend
 */
export function formatAuthRequest(method: String, payload: object): object {
    return {
        method: method,
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    };
}

export async function setUserSessionCookies(cookies: Cookies, data: any) {
    if (!data) throw new Error("No signup data received.");
    if (!data.token) throw new Error("No token in signup response.");
    const username = data.username ?? data.user?.username;
    if (!username) throw new Error("No username in signup response.");

    console.log(`LOG: setUserSessionCookies() - username in auth is ${username}`);

    cookies.set(COOKIE_NAMES.AUTH, data.token, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: 60 * 60 * 24
    });
    cookies.set(COOKIE_NAMES.USERNAME, username, { path: '/' });
    cookies.set(COOKIE_NAMES.LOGGEDIN, 'true', { path: '/' });
}


export async function removeUserSessionCookies(cookies: Cookies) {
    cookies.delete(COOKIE_NAMES.LOGGEDIN, { path: '/' });
	cookies.delete(COOKIE_NAMES.AUTH, { path: '/' });
    return;
}

export async function loginUser(credential: string, password: string, cookies: Cookies) {
    const req = formatAuthRequest('POST', { credential, password });

    let data;
    try {
        console.log('Login attempt started');
        const res = await fetch(`${AUTH_URL}login`, req);

        if (res.status === 401) {
            console.log(`ERROR 401 Login Error :: ${res}`);
            return fail(401, {
                message: 'Invalid email/username and/or password. Please try again.',
                isError: true,
                credential
            });
        }

        if (!res.ok) {
            console.error(`ERROR res not ok`);
            return fail(500, {
                message: 'An error occurred. Please try again.',
                isError: true,
                credential
            });
        }

        data = await res.json();

        if (!data.token) {
            console.error(`ERROR data.token not found`);
            return fail(500, {
                message: 'Error getting login token. Please try again.',
                isError: true,
                credential
            });
        }

        const username = data.username ?? data.user?.username;

        if (!username) {
            console.error(`ERROR data.user_name not found`);
            return fail(500, {
                message: 'Error getting user_name. Please try again.',
                isError: true,
                credential
            });
        }
    } catch (err: any) {
        console.error(`ERROR loginUser try/catch login error: ${err}`);
        return fail(500, {
            message: 'A network error occurred. Please try again.',
            isError: true,
            credential
        });
    }

    // everything is good now! :)
    await removeUserSessionCookies(cookies);
    await setUserSessionCookies(cookies, data);
    // throw redirect(303, '/home');
    return true;
}
