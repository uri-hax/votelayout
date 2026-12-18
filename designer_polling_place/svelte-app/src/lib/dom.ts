import { customAlert } from './features/alert';
import { draw } from './features/draw';
import { helpMessages } from './features/helpMessages';
import { stateUpdate, TILE_SIZE, TILE_SIZE_UI_SELECTION } from './state';
/**
 *
 * Retrieves the canvas element from the DOM.
 *
 *
 * @returns {HTMLCanvasElement | null} The canvas element or null if it doesn't exist.
 */
export function getCanvas(): HTMLCanvasElement | null {
	if (document != undefined) return document.getElementById('canvas') as HTMLCanvasElement | null;
	else {
		return null;
	}
}

export function getPathCanvas(): HTMLCanvasElement | null {
	if (document != undefined)
		return document.getElementById('pathCanvas') as HTMLCanvasElement | null;
	else {
		return null;
	}
}
export function getOverlayCanvas(): HTMLCanvasElement | null {
	if (document != undefined) return document.getElementById('overlay') as HTMLCanvasElement | null;
	else {
		return null;
	}
}

export function getAnnotationCanvas(): HTMLCanvasElement | null{
	  return document.getElementById('annotation-canvas') as HTMLCanvasElement | null;
}

/**
 * Calculates the grid coordinates of a mouse event.
 *
 * This function computes the x and y coordinates. It takes into account the grid level.
 *
 * Note: The TILE_SIZE is hard-coded to 32 in state originally.
 *
 * @param {MouseEvent} event - To extract coordinates.
 * @returns {[number, number]} A tuple containing the grid x and y coordinates.
 */
 
export function getCoords(event: MouseEvent, clientX: number = event.clientX, clientY: number = event.clientY): [number, number] {
	const target = event.target as HTMLElement;
	const rect = target.getBoundingClientRect();
	const mouseX = (clientX - rect.x);
	const mouseY = (clientY - rect.y);
	//this is for the mouse events based on the tile size, if you dont match the number with tile crop size,
	//your mouse click will not be accurate. KEEP IN MIND WHEN CHANGING DESIGN

	const x = Math.floor(mouseX / TILE_SIZE);
	const y = Math.floor(mouseY / TILE_SIZE);

	return [x, y];
}

/**
 * Calculates the grid coordinates of a mouse event.
 *
 * This function computes the x and y coordinates for path only because it uses round and not floor.
 * It takes into account the grid level.
 *
 * Note: The TILE_SIZE is hard-coded to 32 in state originally.
 *
 * @param {MouseEvent} event - To extract coordinates.
 * @returns {[number, number]} A tuple containing the grid x and y coordinates.
 */
export function getCoordsPath(
	event: MouseEvent,
	clientX: number = event.clientX,
	clientY: number = event.clientY
): [number, number] {
	const target = event.target as HTMLElement;
	const rect = target.getBoundingClientRect();
	const mouseX = clientX - rect.x;
	const mouseY = clientY - rect.y;
	//this is for the mouse events based on the tile size, if you dont match the number with tile crop size,
	//your mouse click will not be accurate. KEEP IN MIND WHEN CHANGING DESIGN
	// console.log(`getCoordsPath, mouse at:, ${mouseX}, ${mouseY}`);

	let x = Math.round(mouseX);
	let y = Math.round(mouseY);
	x = x / TILE_SIZE;
	y = y / TILE_SIZE;
	// console.log(`getCoordsPath, coords: ${x}, ${y}`);

	return [x, y];
}

export function getCoordsScroll(
	event: Event,
	mouseLastMoveX: number,
	mouseLastMoveY: number
): [number, number, number, number] {
	const target = event.target as HTMLElement;
	const rect = target.getBoundingClientRect();
	const newMouseX: number = mouseLastMoveX - rect.x + target.scrollLeft; // x position looks good
	const newMouseY: number = Math.trunc(mouseLastMoveY - rect.y + target.scrollTop);

	const x = Math.floor(newMouseX / TILE_SIZE);
	const y = Math.floor(newMouseY / TILE_SIZE);

	//console.log(`scroll ${x}-${y} :: ${mouseX}, ${mouseY}, (${newMouseX}, ${newMouseY})`)
	//console.log(`scroll ${rect.x} ${rect.y} :: ${target.scrollLeft}, ${target.scrollTop}, (${newMouseX}, ${newMouseY})`)

	return [x, y, newMouseX, newMouseY];
}

/**
 * Calculates the grid coordinates of a mouse event.
 *
 * This function computes the x and y coordinates. It takes into account the grid level.
 *
 * Note: The TILE_SIZE_UI_SELECTION is hard-coded to 32 in state.
 *
 * @param {MouseEvent} event - To extract coordinates.
 * @returns {[number, number]} A tuple containing the grid x and y coordinates.
 */
export function getCoordsAssetSelect(event: MouseEvent): [number, number] {
	const target = event.target as HTMLElement;
	const rect = target.getBoundingClientRect();
	const mouseX = event.clientX - rect.x;
	const mouseY = event.clientY - rect.y;
	//this is for the mouse events based on the tile size, if you dont match the number with tile crop size,
	//your mouse click will not be accurate. KEEP IN MIND WHEN CHANGING DESIGN
	return [Math.floor(mouseX / TILE_SIZE_UI_SELECTION), Math.floor(mouseY / TILE_SIZE_UI_SELECTION)];
}

/**
 *
 *  Toggles the grid lines on the canvas and updates the eye icon.
 *
 *
 * @returns {void}
 */
export function toggleGrid() {
	if (stateUpdate.helpMode) {
		customAlert(helpMessages.gridView);
		return;
	}
	// Flip the flag
	stateUpdate.showGrid = !stateUpdate.showGrid;
	updateGridIcon();
	draw();
}

export function gridOn() {
	if (!stateUpdate.showGrid) {
		toggleGrid();
	}
}

export function gridOff() {
	if (stateUpdate.showGrid) {
		toggleGrid();
	}
}

function updateGridIcon() {
	const icon = document.getElementById('toggle-icon-people');
	if (!icon) return;
	icon.classList.toggle('fa-eye', stateUpdate.showGrid);
	icon.classList.toggle('fa-eye-slash', !stateUpdate.showGrid);
}
