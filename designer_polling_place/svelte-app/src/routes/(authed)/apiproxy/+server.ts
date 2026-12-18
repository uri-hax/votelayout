import type { RequestHandler } from "@sveltejs/kit";
import { BackendServerSideError, callRustBackend } from "$lib/server/map"

/**
 * Utility to return consistent JSON error responses
 */
function jsonError(status: number, error: string, description: string): Response {
	return new Response(
		JSON.stringify({ error, description }),
		{
			status,
			headers: { 'Content-Type': 'application/json' }
		}
	);
}

/**
 * Validate client request structure
 */
function checkValidRequest(body: any): Response | null {
	if (!body.methodREST) {
		return jsonError(400, 'bad_request', `'methodREST' is required`);
	}
	if (!body.endpoint) {
		return jsonError(400, 'bad_request', `'endpoint' is required`);
	}
	return null;
}


/**
 * RequestHandler generator for each HTTP method (though we only use POST)
 */
function createHandler(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'): RequestHandler {
	return async ({ cookies, request, url }) => {
		console.log(`SERVER :: ${method} RequestHandler from ${url}`);

		try {
			let methodREST: typeof method;
			let endpoint: string;
			let data: string | undefined;

			if (request.headers.get('content-type')?.includes('application/json')) {
				const body = await request.json();
				const error = checkValidRequest(body);
				if (error) return error;

				methodREST = body.methodREST;
				endpoint = body.endpoint;
				if (body.data !== undefined) {
					data = JSON.stringify(body.data);
				}
			} else {
				return jsonError(415, 'unsupported_media_type', 'Content-Type must be application/json');
			}

			const response = await callRustBackend(
				cookies,
				methodREST,
				endpoint,
				methodREST === 'GET' || methodREST === 'DELETE' ? undefined : data
			);

			const backendBody = await response.text();

			try {
				const json = JSON.parse(backendBody);
				return new Response(JSON.stringify(json), {
					status: response.status,
					headers: { 'Content-Type': 'application/json' }
				});
			} catch {
				console.error('Backend did not return valid JSON:', backendBody);
				return jsonError(502, 'bad_backend_response', 'Response was not valid JSON');
			}
		} catch (e) {
			if (e instanceof BackendServerSideError) {
				console.warn(`Backend error (${e.statusCode}): ${e.message}`);
				return jsonError(e.statusCode, 'unauthorized', e.message);
			}

			console.error('Unexpected error in apiproxy handler:', e);
			return jsonError(500, 'internal_server_error', 'Internal Server Error');
		}
	};
}

// only export POST handler (as noted in your comment)
export const POST = createHandler('POST');
