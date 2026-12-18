import { Permission } from "$lib/backend/helpers";

export const diagramscaleDefault = '1.0';
export const wantedwidthDefault= '1';
export const wantedlengthDefault= '1';

export type DesignInfo = {
	pid: string;
	name: string;
	precinct: string;
	election_when: string;
	description: string;
	notes: string;
	diagramscale: string;
	permission: Permission;
	wantedwidth: string;
	wantedlength: string;
	newMap: boolean;
};

export const mapInfo = $state<DesignInfo>({
	pid: '',
	name: '',
	precinct: '',
	election_when: '',
	description: '',
	notes: '',
	diagramscale: diagramscaleDefault, // 1 cell is [1] ft
	permission: Permission.READ,
	wantedwidth: wantedwidthDefault,
	wantedlength: wantedlengthDefault,
	newMap: false,
});

export const tileHoverCoord = $state({ value: `0-0` });
export const tileHoverCount = $state({ value: 0 });
export const tileZoom = $state({ value: 100.0 });

export function setTileHoverCoord(x:number,y:number) {
	tileHoverCoord.value = `${x}-${y}`
}

export function getDiagramScaleText() {
	return `A tile is ${mapInfo.diagramscale} ft`
}

export function getWantedWidthText() {
	return `${mapInfo.wantedwidth}`
}

export function getWantedLengthText() {
	return `${mapInfo.wantedlength}`
}

export const editDiagramScaleText = `A tile is how many ft?`;
