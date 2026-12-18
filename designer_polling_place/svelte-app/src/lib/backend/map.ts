import { BackendError, Permission } from "$lib/backend/helpers";
import { defaultCanvasState, getMapRepresentation, isDemoMode, setDemoMode, setMapRepresentation } from "$lib/state";
import { mapInfo } from "$lib/stores/items.svelte";
import { mapMessage } from "$lib/stores/mapMessage";
import { toasts, ToastType } from '$lib/stores/toast';

export interface MapGetResponse {
	name: string;
	description: string;
	representation: string;
	notes: string;
}

export interface MapEnumerateResponse {
	pid: string;
	name: string;
	description: string;
	last_modified: string;
	permission: string;
}

export interface GroupsResponse {
	pid: string;
	name: string;
	description: string;
	permission: string;
	owner: string;
}

export interface ArchivedMapResponse {
	pid: string;
	name: string;
	description: string;
	permission: string;
	deleted: string;
}

export interface TemplateListItem {
    pid: string;
    name: string;
    description: string;
}

/**
 * Lists room layout templates from the backend (maps with is_template=true).
 */
export async function enumerateTemplates(): Promise<TemplateListItem[]> {
    const autosave = false;
    const list = await callBackend<TemplateListItem[]>(autosave, 'demo/templates', 'GET');
    return list ?? [];
}

/**
 * Loads a template representation into the current canvas.
 * Callers must ensure this only happens in demo mode (or otherwise
 * without autosaving into a real map).
 */
export async function loadTemplate(pid: string): Promise<void> {
    const autosave = false;
    const template = await callBackend<MapGetResponse>(autosave, `demo/template/${pid}`, 'GET');
    const representation = template.representation ?? '';

    if (representation === '') {
        await defaultCanvasState();
        return;
    }

    setMapRepresentation(representation);
}

/**
 *
 * @param pid
 * @returns
 */
export async function callBackend<TResponse>(
	autosave: boolean,
	endpoint: string,
	methodREST: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
	data?: object
): Promise<TResponse> {
	const method = 'POST'; // we are tunnelling everything through POST
	const res = await fetch(`/apiproxy`, {
		method,
		headers: {
			'Content-Type': 'application/json'
		},
		credentials: 'include', // important: sends cookies like auth_token
		body: JSON.stringify({ endpoint, methodREST, data: data ?? null })
	});

	const rawBody = await res.text();

	if (!res.ok) {
		console.warn(`callBackend() error :: (${res.status}): ${rawBody}`);

		if (!autosave) {
			throw new Error(`Proxy error (${res.status}): ${rawBody}`);
		}

		// still try to parse the body if possible
		try {
			return JSON.parse(rawBody) as TResponse;
		} catch (e) {
			console.warn('Autosave fallback response not JSON');
			// return fallback or empty object — up to you
			return {} as TResponse;
		}
	}

	return JSON.parse(rawBody) as TResponse;
}

/**
 * Gets the map from the backend and saves it into state
 * Also returns the name, description, permission as a tuple
 */
export async function getMap(
    pid: string
): Promise<[string, string, Permission, string]> {
    try {
        setDemoMode(false);
        console.log(`CLIENT :: getMap for pid ${pid}`)
        const autosave = false;
        const map_data = await callBackend<any>(autosave, `maps/${pid}`, 'GET');
        const name = map_data.name ?? map_data.Name ?? '';
        const description = map_data.description ?? map_data.Description ?? '';
        const representation = map_data.representation ?? map_data.Representation ?? '';
        const notes = map_data.notes ?? map_data.Notes ?? '';

        if (representation !== '') {
            setMapRepresentation(representation);
        }

        const perms = await callBackend<Array<{ map_pid: string; permission: number }>>(autosave, `map_permissions/enumerate`, 'GET');
        const permission = perms.find((p) => p.map_pid === pid)?.permission ?? Permission.NONE;
        
        // populate our mapInfo
        mapInfo.pid = pid;
		mapInfo.name = name;
		mapInfo.description = description;
		mapInfo.permission = permission;

        return [name, description, permission, notes];
    } catch (e: unknown) {
        mapMessage.set(`We are so sorry, an unkown error occurred when loading map. :(<br>Please try again or contact help.`);
        throw e;
    }
}

export async function getDemoTemplate(pid: string): Promise<void> {
    try {
        console.log(`CLIENT :: getDemoTemplate for pid ${pid}`);
        await loadTemplate(pid);
        setDemoMode(true);
    } catch (e: unknown) {
        mapMessage.set("Failed to load template.");
        throw e;
    }
}

/**
 * Saves the map to the backend, including layers, annotations, and paths.
 *
 * pid: the pid of the map to save
 * name: the name of the map to change to
 * description: the description of the map to change to
 */
export async function saveMap(autosave: boolean = true) {
	if (isDemoMode()) {
		return;
	}
	try {
		const pid = mapInfo.pid;
		console.log(
			`Save Map: ${mapInfo.pid}, ${mapInfo.name}, ${mapInfo.description}, ${mapInfo.notes}, ${mapInfo.diagramscale}`
		);

		if (!pid) {
			console.warn('saveMap(): pid is empty — skipping save');
			return;
		}

        await callBackend(autosave, `maps/${pid}`, 'PUT', {
			representation: getMapRepresentation(),
            notes: mapInfo.notes,
            diagram_scale: mapInfo.diagramscale,
		});
	} catch (e: unknown) {
		console.log(`ERROR SaveMap(): ${mapInfo.pid}, ${e}`);
		if (e instanceof BackendError && e.statusCode === 403) {
			mapMessage.set("You don't have permission to delete this map");
		} else {
			if (!autosave) {
				mapMessage.set('An error occurred while trying to save map. Please try again.');
				throw e;
			}
		}
	}
}

/**
 * Deletes a map from the backend
 *
 * @param pid: the pid of the map to delete
 */
export async function deleteMap(pid: string) {
	try {
		const autosave = false;
		await callBackend(autosave, `maps/${pid}`, 'DELETE');
		toasts.addToast('Map deleted successfully', ToastType.SUCCESS);
	} catch (e: unknown) {
		if (e instanceof BackendError && e.statusCode === 403) {
			mapMessage.set("You don't have permission to delete this map");
		} else {
			mapMessage.set('An error occurred while trying to delete map. Please try again.');
			throw e;
		}
	}
}


/**
 * Gets the list of maps that a user has access to
 */
export async function enumerateMaps(): Promise<any[]> {
    try {
        const autosave = false;

        const perms = await callBackend<any[]>(
            autosave,
            'map_permissions/enumerate',
            'GET'
        );

        const maps = await Promise.all(
            perms.map(async (perm) => {
                const res = await callBackend<any>(
                    autosave,
                    `maps/${perm.map_pid}`,
                    'GET'
                );

                return {
                    pid: res.pid,
                    name: res.name ?? '',
                    description: res.description ?? '',
                    representation: res.representation ?? '',
                    notes: res.notes ?? '',
                    diagramscale: res.diagramscale ?? '',
                    last_modified: res.last_modified ?? res.updated_at ?? '',
                    permission: perm.permission
                };
            })
        );

        return maps;

    } catch (e: unknown) {
        mapMessage.set("An error occurred while trying to get maps. Please try again.");
        throw e;
    }
}

/**
 * Grants permissions on a map
 *
 * @param pid: the map pid to give permissions for
 * @param email: the email of the person being granted permissions
 * @param permission: the permission being granted
 */
export async function shareMap(pid: string, email: string, permission: Permission) {
    try {
        const autosave = false;
        await callBackend(autosave, `map_permissions/grant`, 'POST', {
            granted_to_email: email,
            map_pid: pid,
            permission: permission,
        });
        toasts.addToast("You successfully shared your map. :)", ToastType.SUCCESS);
    } catch (e: unknown) {
        if (e instanceof BackendError) {
            if (e.statusCode === 403) {
                // FORBIDDEN
                mapMessage.set("Granting this permission is not allowed.");
            } else if (e.statusCode === 409) {
                // CONFLICT
                mapMessage.set("User already has these permission.");
            } else {
                mapMessage.set("An error occurred while sharing map. Please try again.");
                throw e;
            }
        } else {
            mapMessage.set("An unknown error occurred while sharing map. Please try again.");
            throw e;
        }
    }
}

/**
 * Revokes permissions on a map
 *
 * @param pid: the map pid to revoke from
 * @param email: the email of the user to revoke from
 */
export async function revoke(pid: string, email: string) {
	try {
		const autosave = false;
		await callBackend(autosave, 'map_permissions/revoke', 'DELETE', {
			revoked_from_email: email,
			map_pid: pid
		});
		mapMessage.set('Permissions were successfully revoked.');
	} catch (e: unknown) {
		if (e instanceof BackendError) {
			if (e.statusCode === 403) {
				mapMessage.set("Revoking this user's permissions is not allowed.");
			} else {
				mapMessage.set('An error occurred while sharing map. Please try again.');
				throw e;
			}
		} else {
			mapMessage.set('An unknown error occurred while sharing map. Please try again.');
			throw e;
		}
	}
}

/**
 * Gets a list of groups that a user belongs to
 */
export async function getUsersGroups(): Promise<GroupsResponse[]> {
	try {
		const autosave = false;
		const groups = await callBackend<GroupsResponse[]>(
			autosave,
			'group_permissions/enumerate',
			'GET'
		);
		return groups || [];
	} catch (e: unknown) {
		mapMessage.set('An error occurred while trying to get users current groups. Please try again.');
		throw e;
	}
}
