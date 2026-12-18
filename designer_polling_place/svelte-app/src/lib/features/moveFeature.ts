import { stateUpdate, canvasState, getContiguousTiles, getContiguousWallTiles, getContiguousFloorTiles, TILE_SIZE } from '$lib/state';
import { draw } from '$lib/features/draw';
import { placeScaledTile, removeTileCluster } from './enlargeTile';
import { toasts, ToastType } from '$lib/stores/toast';

/**
 *
 * Moves the currently selected wall cluster in the specified direction.
 *
 *
 * @param {"up" | "down" | "left" | "right"} direction - The direction in which to move the tiles.
 * @returns {void}
 */
export function moveObject(direction: 'up' | 'down' | 'left' | 'right', offset: number = 1): void {
	//hide any right-click menu
	const menu = document.querySelector('.right-hand-click-menu') as HTMLElement | null;
	if (menu) menu.style.display = 'none';

	const clicked = stateUpdate.lastRightClickedTile;
	if (!clicked) {
		//alert('Please right-click a tile to move.');
		toasts.addToast('Please right-click a tile to move.', ToastType.WARNING, 5000);
		return;
	}

	const layer = canvasState.currentLayer;
	let cluster: string[] = [];
	//equipment layer is special
	if (layer === 2) {
		//grab master, remove cluster, re-place at offset...
		//use the `offset` passed in
		const tile = canvasState.layers[2][clicked];
		if (!tile) return toasts.addToast('No tile found in equipment layer.', ToastType.WARNING, 5000);
		let masterKey = clicked;
		if (tile[0] === 'ghost') masterKey = tile[1];
		else if (tile[3] !== 'master') masterKey = clicked;

		const [mx, my] = masterKey.split('-').map(Number);
		let nx = mx,
			ny = my;
		if (direction === 'up') ny -= offset;
		if (direction === 'down') ny += offset;
		if (direction === 'left') nx -= offset;
		if (direction === 'right') nx += offset;

		removeTileCluster(mx, my, 2);
		placeScaledTile(nx, ny, tile[0] as any, tile[1] as any, tile[2] as any);
		draw(true);
		return;
	} else {
		//ground / walls / markers
		cluster = getContiguousTiles(clicked, layer);
	}

	if (cluster.length === 0) {
		//alert('No tile selected from the object you want to move.');
		toasts.addToast('No tile selected from the object you want to move.', ToastType.WARNING, 5000);
		return;
	}

	//build new layer map
	const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
	if (!canvas) return;

	const newLayer = { ...canvasState.layers[layer] };
	const removeKeys: string[] = [];
	const addMap = new Map<string, any>();

	for (const key of cluster) {
		const [x, y] = key.split('-').map(Number);
		let nx = x,
			ny = y;
		if (direction === 'up') ny -= offset;
		if (direction === 'down') ny += offset;
		if (direction === 'left') nx -= offset;
		if (direction === 'right') nx += offset;

		if (nx < 0 || ny < 0 || nx >= canvas.width / TILE_SIZE || ny >= canvas.height / TILE_SIZE) continue;
		const nk = `${nx}-${ny}`;
		addMap.set(nk, canvasState.layers[layer][key]);
		removeKeys.push(key);
	}

	//remove old & add new
	for (const k of removeKeys) delete newLayer[k];
	for (const [k, v] of addMap.entries()) newLayer[k] = v;
	canvasState.layers[layer] = newLayer;

	draw(true);
}

/**
 *
 * BFS - ignoring layers when traversing & collects all connected grid coordinates that contain a tile in any layer
 *
 * For each visited coordinate, the function checks each layer
 * next it adds the coordinate to that layer's cluster set if a tile exists there.
 *
 * @param {string} startKey - starting grid coordinate
 * @returns {{ [layer: number]: Set<string> }} object mapping each layer index (0–3) to a set of grid keys
 */
function getMultiLayerClusterAll(startKey: string): { [layer: number]: Set<string> } {
	const clusterByLayer: { [layer: number]: Set<string> } = {
		0: new Set(),
		1: new Set(),
		2: new Set(),
		3: new Set()
	};
	const visited = new Set<string>(); //visited grid coordinates as "x-y"
	const queue: { x: number; y: number }[] = [];
	const [sx, sy] = startKey.split('-').map(Number);
	queue.push({ x: sx, y: sy });
	visited.add(startKey);

	while (queue.length > 0) {
		const { x, y } = queue.shift()!;
		const coordKey = `${x}-${y}`;
		//for each layer: if a tile exists -> add it
		for (let l = 0; l < 4; l++) {
			if (canvasState.layers[l][coordKey]) {
				clusterByLayer[l].add(coordKey);
			}
		}
		//check all 8 neighbors
		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				if (dx === 0 && dy === 0) continue;
				const nx = x + dx,
					ny = y + dy;
				const nKey = `${nx}-${ny}`;
				if (!visited.has(nKey)) {
					//iff add the coordinate to the queue if ANY layer has a tile there
					let anyTile = false;
					for (let l = 0; l < 4; l++) {
						if (canvasState.layers[l][nKey]) {
							anyTile = true;
							break;
						}
					}
					if (anyTile) {
						visited.add(nKey);
						queue.push({ x: nx, y: ny });
					}
				}
			}
		}
	}
	return clusterByLayer;
}

/**
 *
 * Moves a connected cluster of tiles for a specific layer by a given offset.
 * It iterates over the set of grid keys and computes new positions based on the chosen direction and offset.
 * For each grid key the data is copied and mapped to its new coordinate. Equipment layer records master tile to later update ghost tiles as well.
 *
 * @param {number} layer - the index of the layer (0–3)
 * @param {Set<string>} cluster - set of grid keys
 * @param {"up" | "down" | "left" | "right"} direction - direction
 * @param {number} offset - number of grid cells
 * @returns {void}
 */
function moveClusterForLayer(
	layer: number,
	cluster: Set<string>,
	direction: 'up' | 'down' | 'left' | 'right',
	offset: number
): void {
	const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
	if (!canvas) {
		console.error('Canvas element not found.');
		return;
	}
	const newLayer: Record<string, any> = { ...canvasState.layers[layer] };
	const oldKeys: string[] = [];
	const newKeys = new Map<string, any>();
	let newMasterKey: string | null = null;
	for (const tileKey of cluster) {
		const [x, y] = tileKey.split('-').map(Number);
		let newX = x,
			newY = y;
		if (direction === 'up') newY -= offset;
		else if (direction === 'down') newY += offset;
		else if (direction === 'left') newX -= offset;
		else if (direction === 'right') newX += offset;
		if (newX >= 0 && newY >= 0 && newX < canvas.width / TILE_SIZE && newY < canvas.height / TILE_SIZE) {
			const newKey = `${newX}-${newY}`;
			const tileData = canvasState.layers[layer][tileKey];
			if (layer === 2 && tileData && tileData.length >= 4 && tileData[3] === 'master') {
				newMasterKey = newKey;
				console.log(`Layer 2: Master tile at ${tileKey} moving to ${newKey}`);
			}
			newKeys.set(newKey, Array.isArray(tileData) ? [...tileData] : tileData);
			oldKeys.push(tileKey);
		} else {
			console.warn(`New coordinates out of bounds for tile ${tileKey}: (${newX}, ${newY})`);
		}
	}
	if (layer === 2 && newMasterKey) {
		for (const [newKey, tileData] of newKeys.entries()) {
			if (tileData && tileData[0] === 'ghost') {
				console.log(
					`Layer 2: Updating ghost tile at ${newKey} to reference new master ${newMasterKey}`
				);
				tileData[1] = newMasterKey;
				newKeys.set(newKey, tileData);
			}
		}
	}
	for (const oldKey of oldKeys) {
		delete newLayer[oldKey];
	}
	for (const [newKey, value] of newKeys.entries()) {
		newLayer[newKey] = value;
	}
	canvasState.layers[layer] = newLayer;
}

/**
 *
 * Moves all connected tiles across all layers by a given direction and offset.
 * Gets coordinates from last right-clicked tile then uses a multi-layer BFS to gather all connections.
 * Next, it iterates over each layer and calls the helper function to move collected cluster.
 *
 * @param {"up" | "down" | "left" | "right"} direction - direction
 * @param {number} offset - number of grid cells (movement)
 * @returns {void}
 */
export function moveAllLayers(direction: 'up' | 'down' | 'left' | 'right', offset: number): void {
	const clickedTile = stateUpdate.lastRightClickedTile;
	if (!clickedTile) {
		//alert('Please right-click a tile to move.');
		toasts.addToast('Please right-click a tile to move.', ToastType.WARNING, 5000);
		return;
	}
	//use the new helper to get connected coordinates in all layers
	const clusters = getMultiLayerClusterAll(clickedTile);
	console.log('Multi-layer cluster (all coordinates):', clusters);
	for (let layer = 0; layer < 4; layer++) {
		if (clusters[layer].size > 0) {
			moveClusterForLayer(layer, clusters[layer], direction, offset);
		}
	}
	draw(true);
}

/**
 *
 * Attaches click event listeners to the move control buttons.
 *
 *
 * @returns {void}
 */
export function attachMoveFeature(): void {
	//This Layer
	const moveThisUp = document.querySelector('.move-this-up') as HTMLElement | null;
	const moveThisDown = document.querySelector('.move-this-down') as HTMLElement | null;
	const moveThisLeft = document.querySelector('.move-this-left') as HTMLElement | null;
	const moveThisRight = document.querySelector('.move-this-right') as HTMLElement | null;

	moveThisUp?.addEventListener('click', () => moveObject('up'));
	moveThisDown?.addEventListener('click', () => moveObject('down'));
	moveThisLeft?.addEventListener('click', () => moveObject('left'));
	moveThisRight?.addEventListener('click', () => moveObject('right'));

	//All Layers
	const moveAllUp = document.querySelector('.move-all-up') as HTMLElement | null;
	const moveAllDown = document.querySelector('.move-all-down') as HTMLElement | null;
	const moveAllLeft = document.querySelector('.move-all-left') as HTMLElement | null;
	const moveAllRight = document.querySelector('.move-all-right') as HTMLElement | null;

	moveAllUp?.addEventListener('click', () => {
		const offsetStr = prompt('Enter offset for moving all layers:', '0');
		const offset = parseInt(offsetStr || '0', 10);
		if (!isNaN(offset) && offset !== 0) moveAllLayers('up', offset);
	});
	moveAllDown?.addEventListener('click', () => {
		const offsetStr = prompt('Enter offset for moving all layers:', '0');
		const offset = parseInt(offsetStr || '0', 10);
		if (!isNaN(offset) && offset !== 0) moveAllLayers('down', offset);
	});
	moveAllLeft?.addEventListener('click', () => {
		const offsetStr = prompt('Enter offset for moving all layers:', '0');
		const offset = parseInt(offsetStr || '0', 10);
		if (!isNaN(offset) && offset !== 0) moveAllLayers('left', offset);
	});
	moveAllRight?.addEventListener('click', () => {
		const offsetStr = prompt('Enter offset for moving all layers:', '0');
		const offset = parseInt(offsetStr || '0', 10);
		if (!isNaN(offset) && offset !== 0) moveAllLayers('right', offset);
	});
}
