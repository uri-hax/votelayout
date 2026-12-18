import { callBackend } from "$lib/backend/map";
import { diagramscaleDefault } from "$lib/stores/items.svelte";

interface CreateMapResponse {
    map_pid: string;
}

interface CreateGroupResponse {
    group_pid: string;
    join_code: string;
}

type CreateResponse = CreateMapResponse | CreateGroupResponse;

export async function handleCreate(
    pageName: string,
    data: { location_name: string; precinct: string, election_when: string; description: string; isPublic?: boolean, notes: string, diagram_scale: string }
): Promise<CreateResponse> {
    console.log("Handle pressed with: ", pageName, data);

    if (data.location_name === '') {
        throw Error("Name must be provided.");
    }

    if (pageName === 'Layouts') {
        const response = await callBackend<CreateMapResponse>(
            false,
            'maps/create',
            'POST',
            { name: data.location_name, precinct: data.precinct, when: data.election_when, description: data.description, notes: data.notes, diagram_scale: diagramscaleDefault, representation: JSON.stringify({ layers: [] })},
        );

        console.log("Created Map with PID:", response.map_pid);
        return response;
    } else if (pageName === 'Groups') {
        const response = await callBackend<CreateGroupResponse>(
            false,
            'groups/create',
            'POST',
            data,
        );

        console.log("Created Group:", response);
        return response;
    } else {
        console.error("LOGIC ERROR: Invalid pageName for home::handleCreate", pageName);
        throw Error("An error on our end occurred. Please reach out to us.")
    }
}

export function joinGroup() {
    console.log("Joining group");
}
