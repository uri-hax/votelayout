import { canvasState, stateUpdate } from '$lib/state';
import { type TileData } from '$lib/state';
import { draw } from './draw';
import { getCanvas } from '$lib/dom';
import { clearCrossoutCanvas, crossoutLayer } from './crossoutCanvas';
import { toasts, ToastType } from '$lib/stores/toast';
import { getCurrentTilesetIndex } from '$lib/state';

/**
 * Helper function that allows to grab the entire cluster so the master tile is not isolated
 * when using features.
 *
 * @param {string} masterKey - coords
 * @returns {string []} - returns the entire cluster: master & ghost tiles
 */
export function getEnlargedTileCluster(masterKey: string): string[] {
	const cluster: string[] = [];
	const equipmentLayer = canvasState.layers[2];
	for (const key in equipmentLayer) {
		const tile = equipmentLayer[key];
		if (!tile) continue;
		//if it's the master tile or a ghost referencing the master, include it
		if (key === masterKey || (tile[0] === 'ghost' && tile[1] === masterKey)) {
			cluster.push(key);
		}
	}
	return cluster;
}

/**
 * Places a scaled tile on layer 2.
 *
 * First it checks the tile and removes the cluster if necessary. Then it stores the master tile.
 * The master tile is flagged, and then ghost cells are created to fill up the scale.
 * Ghosts contain a reference to the master tile's key.
 *
 *
 * @param {number} x - x-coordinate where the tile should be placed.
 * @param {number} y - y-coordinate where the tile should be placed.
 * @param {number} tileX - x-coordinate on the tilesheet.
 * @param {number} tileY - y-coordinate on the tilesheet.
 * @param {number} scale - The scaling factor (size).
 * @returns {void}
 */
export function placeScaledTile(
	x: number,
	y: number,
	tileX: number,
	tileY: number,
	scale: number,
	tilesetIndex?: number
): void {
	//tile at (x,y) -> remove its cluster
	if (canvasState.layers[2][`${x}-${y}`]) {
		removeTileCluster(x, y, 2);
	}

	//store the master
	//data = [ tileSheetX, tileSheetY, scale, "master" ]
	canvasState.layers[2][`${x}-${y}`] = [tileX, tileY, scale, 'master', tilesetIndex ?? getCurrentTilesetIndex()];

	//fill with ghost cells
	for (let dx = 0; dx < scale; dx++) {
		for (let dy = 0; dy < scale; dy++) {
			if (dx === 0 && dy === 0) continue; //skip the master cell

			//store: [ "ghost", "masterX-masterY" ]
			canvasState.layers[2][`${x + dx}-${y + dy}`] = ['ghost', `${x}-${y}`];
		}
	}
	draw(true);
}

/**
 * A recursive function that removes all the cells corresponding to a tile cluster
 * by knowing the master tile's key.
 *
 * In case of a master tile -> it knows the scale and remove NxN block.
 *
 *
 * @param {number} x - x-coordinate of the tile to remove.
 * @param {number} y - y-coordinate of the tile to remove.
 * @param {number} layerIndex - The index of the layer.
 * @returns {void}
 */
export function removeTileCluster(x: number, y: number, layerIndex: number): void {
	const key: string = `${x}-${y}`;
	const tileData: TileData | undefined = canvasState.layers[layerIndex][key];
	if (!tileData) return; //no tile

	//ghost -> find the master
	if (tileData[0] === 'ghost') {
		//tileData = ["ghost", "mx-my"]
		const masterKey: string = tileData[1]; // ex. "0-0"
		const [mx, my]: [number, number] = masterKey.split('-').map(Number) as [number, number];
		removeTileCluster(mx, my, layerIndex);
		return;
	}

	//master -> tileData = [tileX, tileY, scale, "master"]
	if (tileData[3] === 'master') {
		const scale: number = tileData[2]!;
		//remove each cell in that NxN block
		for (let dx = 0; dx < scale; dx++) {
			for (let dy = 0; dy < scale; dy++) {
				delete canvasState.layers[layerIndex][`${x + dx}-${y + dy}`];
			}
		}
	}
}

/**
 * Attaches an event listener to the "enlarge tile" menu item.
 *
 * Works only in equipment layer. It hides in any other layer. It checks if a tile has been
 * right clicked, or if is a ghost (in this case -> retrive the master's coordinates).
 * Then, it prompts for a scale factor. Next, it removed the old tile cluster and places a new set.
 *
 * @returns {void}
 */
export function attachEnlargeTile(): void {
	//stateUpdate.selection = [0, 0]; //reset selection
	if (!stateUpdate.lastRightClickedTile) {
		//alert('No tile selected to enlarge!');
		toasts.addToast('No tile selected to enlarge!', ToastType.WARNING, 5000);
		return;
	}
	//get the location
	const tileData = canvasState.layers[2][stateUpdate.lastRightClickedTile];
	console.log('tiledata:', tileData);
	if (!tileData) {
		//alert('No tile here to enlarge!');
		console.log('Enlarge 1 tile toast triggered');
		toasts.addToast('No tile here to enlarge!', ToastType.WARNING, 5000);
		return;
	}
	let masterX: number, masterY: number;
	//ghost => get the master's coordinates
	if (tileData[0] === 'ghost') {
		[masterX, masterY] = tileData[1].split('-').map((str) => parseInt(str, 10));
	} else {
		[masterX, masterY] = stateUpdate.lastRightClickedTile
			.split('-')
			.map((str) => parseInt(str, 10));
	}
	//get master's tile data
	const oldData = canvasState.layers[2][`${masterX}-${masterY}`];
	console.log('oldData:', oldData);
	if (!oldData || oldData[3] !== 'master') {
		//alert('No valid master tile found.');
		toasts.addToast('No valid master tile found.', ToastType.WARNING, 5000);
		return;
	}

	/*
	//Old prompt code to get scale factor.
	const scaleStr = prompt('Enter new scale factor:', oldData[2]?.toString());
	const newScale = parseInt(scaleStr || '', 10);
	if (isNaN(newScale) || newScale < 1) {
		alert('Invalid scale factor');
		return;
	}
	*/
	//get the coords
	const tileX = typeof oldData[0] === 'number' ? oldData[0] : NaN;
	const tileY = typeof oldData[1] === 'number' ? oldData[1] : NaN;
	
	// Preserve the original tileset index from the master's data (if present).
	let tilesetIndex: number | undefined = undefined;
	if (Array.isArray(oldData)) {
		const potentialIndex = oldData[oldData.length - 1];
		if (typeof potentialIndex === 'number') {
			tilesetIndex = potentialIndex;
		}
	}

	removeTileCluster(masterX, masterY, 2);
	//if 1 -> scale to 2, if 2->3, ELSE, scale to 1
	const newScale = oldData[2] === 1 ? 2 : oldData[2] === 2 ? 3 : 1;
	placeScaledTile(masterX, masterY, tileX, tileY, newScale, tilesetIndex);
	crossoutLayer(2);
}
