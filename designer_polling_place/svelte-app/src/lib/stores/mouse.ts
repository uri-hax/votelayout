import { canvasState } from '$lib/state';
import { writable, derived } from 'svelte/store';

export const canvasMouseActive = writable(false);
export const selTileX = writable(0);
export const selTileY = writable(0);
export const mouseTileX = writable(0);
export const mouseTileY = writable(0);
export const mouseX = writable(0);
export const mouseY = writable(0);
export const mouseLastMoveX = writable(0);
export const mouseLastMoveY = writable(0);

export const dist_away = derived(
	[selTileX, selTileY, mouseTileX, mouseTileY],
	([selTileXVal, selTileYVal, mouseXVal, mouseYVal]) =>
		Math.abs(Math.floor(mouseXVal) - selTileXVal) + Math.abs(Math.floor(mouseYVal) - selTileYVal)
);

export function resetRecentTileSelection() {
	canvasState.lineStart = null;
	// canvasState.paths.clear();
	selTileX.set(0);
	selTileY.set(0);
}
