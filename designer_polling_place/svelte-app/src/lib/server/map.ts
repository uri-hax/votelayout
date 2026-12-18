import { API_URL, COOKIE_NAMES } from "$lib/server/auth";
import type { Cookies, RequestHandler } from "@sveltejs/kit";

/**
 * Custom backend error for authorization failures
 */
export class BackendServerSideError extends Error {
	constructor(public statusCode: number, message: string) {
		super(message);
		this.name = "BackendServerSideError";
	}
}

/**
 * Optional debug logging
 */
function testCallRustBackend(
	cookies: Cookies,
	method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
	endpoint: string = '',
	body?: string
) {
	console.log(`callRustBackend() -- ${endpoint} -- ${method}`);
}

/**
 * Tunnel request to external backend (e.g., Rust service)
 */
export async function callRustBackend(
    cookies: Cookies,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    endpoint: string = '',
    body?: string
): Promise<Response> {
    testCallRustBackend(cookies, method, endpoint, body);
    

    const isPublicRoute =
    endpoint.startsWith('demo/');

    const headers: HeadersInit = {};

    if (!isPublicRoute) {
        const token =
            cookies.get(COOKIE_NAMES.AUTH);

        if (!token) {
            throw new BackendServerSideError(
                401,
                'Unauthorized'
            );
        }

        headers.Authorization =
            `Bearer ${token}`;
    }

    if (method !== 'GET' && body) {
        headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_URL}${endpoint}`, {
        method,
        headers,
        body: method !== 'GET' && body ? body : undefined
    });

    console.log(
        'callRustBackend status:',
        res.status,
        endpoint
    );

    const data = await res.text();

    if (!res.ok) {
        console.error(`[Rust backend ERROR] ${method} ${endpoint} :: ${res.status}`);
        console.error(`[Rust body]`, data); //  error reason from our Rust backend
    }

    return new Response(data, {
        status: res.status,
        headers: {
            'Content-Type': res.headers.get('content-type') ?? 'text/plain'
        }
    });
}