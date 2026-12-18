import { defaultCanvasState, setDemoMode, resetTempLayer, setMapRepresentation } from '$lib/state';
import { getDemoTemplate } from '$lib/backend/map';
import { annotations } from '$lib/features/annotations';
import { mapInfo, diagramscaleDefault } from '$lib/stores/items.svelte';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ data, url }) => {

	console.log("From parent server load:", data);

	resetTempLayer();
	annotations.splice(0, annotations.length);
	if (!data.representation) {
    	defaultCanvasState();
	} else {
    	try {
			setMapRepresentation(data.representation);
    	} catch (e) {
        	console.warn("Invalid representation, using default", data.representation);
        	defaultCanvasState();
    	}
	}

	mapInfo.pid = data.pid;
	mapInfo.name = data.name;
	mapInfo.description = data.description;
	mapInfo.notes = data.notes;
	mapInfo.diagramscale = data.diagramscale || diagramscaleDefault;
	mapInfo.permission = data.permission;
	mapInfo.newMap = data.newMap;
	setDemoMode(data.demoMode);

	console.log('before return in map');
	return {};
};
