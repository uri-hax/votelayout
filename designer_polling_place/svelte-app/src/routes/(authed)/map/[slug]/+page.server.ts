import type { PageServerLoad } from './$types';
import { callRustBackend } from '$lib/server/map';
import { error, redirect, type Cookies } from '@sveltejs/kit';
import { ServerErrorCode } from '$lib/server/types';
import { Permission, stringToPermission } from '$lib/backend/helpers';
import { demoModeUrl } from '$lib/config/common';

// [GET] /api/v0/map_permissions/check
async function getCheckPermissionsMap(pid: string, cookies: Cookies) {
	const endpoint = `map_permissions/check`;	
	const response = await callRustBackend(cookies, 'GET', endpoint);
	if (!response.ok) {
		console.error("Failed response:", response.status);
		throw error(response.status, `Could not check map permissions`);
	}
	const data = await response.json();
	console.log(data);
	return data;
}

// [GET] /api/v0/auth/current
async function getUserPID(cookies: Cookies) {
	const endpoint = `auth/current`;	
	const response = await callRustBackend(cookies, 'GET', endpoint);
	if (!response.ok) {
		console.error("Failed response:", response.status);
		throw error(response.status, `Could not current user`);
	}
	const data = await response.json();
	return data;
}

// [GET] /api/v0/map_permissions/enumerate_users/:map_pid
async function getPermissionsUser(map_pid: string, cookies: Cookies) {
	const endpoint = `map_permissions/${map_pid}/users`;	
	const response = await callRustBackend(cookies, 'GET', endpoint);
	if (!response.ok) {
		console.error("Failed response:", response.status);
		throw error(response.status, `Could not load map permissions for users with pid ${map_pid}`);
	}
	const data = await response.json();
	return data;
}

// [GET] /api/v0/map_permissions/get/:map_pid
async function getPermissionsMap(pid: string, cookies: Cookies) {
	const endpoint = `map_permissions/${pid}/users`;
	const response = await callRustBackend(cookies, 'GET', endpoint);
	if (!response.ok) {
		console.error("Failed response:", response.status);
		throw error(response.status, `Could not load map permissions for pid ${pid}`);
	}
	const data = await response.json();
	return data;
}

async function getUserMapPermission(map_pid: string, cookies: Cookies) {
    const user_data = await getUserPID(cookies);
    const permissions = await getPermissionsUser(map_pid, cookies);

    const userId = user_data.user.id;
    let highestPermission = Permission.NONE;

    for (const perm of permissions) {
        if (Number(perm.user_id) === Number(userId)) {
            const value = Number(perm.permission);
            if (!Number.isNaN(value) && value > highestPermission) {
                highestPermission = value as Permission;
            }
        }
    }

    if (highestPermission === Permission.NONE) {
        console.warn(`No Permissions Found for User on Map`, permissions);
    }
    return highestPermission;
}

export const load: PageServerLoad = async ({ cookies, params }) => {
	try {
		const pid = params.slug;
		let demoMode: boolean = false;
		let newMap: boolean = false;
		if (pid === demoModeUrl) {
			demoMode = true;
			console.log(`::: map PageServerLoad in demo mode? ${demoMode}`);

			return {
				pid: '',
				name: 'our Demo Mode (saving disabled)',
				description: '',
				permission: Permission.OWNER,
				representation: null,
				notes: '',
				diagramscale: null,
				demoMode: demoMode,
				newMap: newMap,
			}
		} else {
			console.log(`::: map PageServerLoad for pid = ${pid}`);

			const endpoint = `maps/${pid}?_=${Date.now()}`;	
			const response = await callRustBackend(cookies, 'GET', endpoint);

			if (!response.ok) {
				console.error("Failed response:", response.status);
				throw error(response.status, `Could not load map with pid ${pid}`);
			}

			const data = await response.json();
			const permission = await getUserMapPermission(pid, cookies);
			const name = data.name ?? data.Name ?? '';
			const description = data.description ?? data.Description ?? '';
			const representation = data.representation ?? data.Representation ?? null;
			const notes = data.notes ?? data.Notes ?? '';
			const diagramscale = data.diagramscale ?? data.diagram_scale ?? data.DiagramScale ?? null;
			
			if(!representation) {
				newMap = true;
			}

			// testing remove
			//getCheckPermissionsMap(pid, cookies);

			return {
				pid: pid,
				name,
				description,
				permission: permission,
				representation,
				notes,
				diagramscale,
				demoMode: demoMode,
				newMap: newMap,
			};
		}
	} catch (err) {
		console.error('Map load failed, redirecting to /home', err);
		throw redirect(303, `/home?${ServerErrorCode.MAP_NOT_FOUND}`);
	}
};
