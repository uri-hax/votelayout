import { COOKIE_NAMES } from '$lib/server/auth';
import { ServerErrorCode } from '$lib/server/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, url }) => {
	console.log(`\home PageServerLoad`)
	const username = cookies.get(COOKIE_NAMES.USERNAME);
	console.log(url.searchParams.has(ServerErrorCode.MAP_NOT_FOUND))
	return {
		user: username ? { username: username } : ':)',
		mapLoadError: url.searchParams.has(ServerErrorCode.MAP_NOT_FOUND)
	};
};