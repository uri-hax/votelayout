import { canvasState, stateUpdate, TILE_SIZE } from '$lib/state';
import { type TileData } from '$lib/state';
import { draw } from '$lib/features/draw';
import { toasts, ToastType } from '$lib/stores/toast';

/**
 * Fills an enclosed area on the ground layer (layer 0) with floor tiles.
 *
 * It uses BFS from last right click tile to find the region to fill. Any wall (from wall layer),
 * any entrance and exit tiles (ground layer) are treated as boundry. Out-of-bounds indicates
 * no proper closure.
 *
 * The algorithm:
 * 1. It checks if the canvas exists and the feature is used on the ground layer.
 * 2. Ensures that the user right-clicked.
 * 3. BFS
 *      3.1. isBarrier - helper to check if a cell is blocked by a wall/entrance/exit/out-of-bounds.
 *      3.2. isDiagonalTile - in case of diagonal - they cover only half of the tile, so this function
 *           solves this case
 * 4. Out-of-bounds -> area is not fully enclosed. Aborted.
 * 5. Otherwise -> fill the visited tiles with floor
 *
 * @returns {void}
 */

export function fillFloor(): void {
	const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
	if (!canvas) {
		//alert('Canvas not found!');
		toasts.addToast('Canvas not found!', ToastType.WARNING, 5000);
		return;
	}

	//Ground Layer only:
	if (canvasState.currentLayer !== 0) {
		//alert('Fill Floor can only be used from the ground layer!');
		toasts.addToast('Fill Floor can only be used from the ground layer!', ToastType.WARNING, 5000);
		return;
	}

	//right-clicked?
	if (!stateUpdate.lastRightClickedTile) {
		//alert("Right-click inside your enclosed area and choose 'Fill Floor'.");
		toasts.addToast("Right-click inside your enclosed area and choose 'Fill Floor'.", ToastType.WARNING, 5000);
		return;
	}

	//BFS - define
	const start: string = stateUpdate.lastRightClickedTile;
	const queue: string[] = [start];
	const visited: Set<string> = new Set();
	let touchesBoundary: boolean = false;

	//helper function - is this a diagonal tile?
	function isDiagonalTile(tile: TileData): boolean {
		if (tile[0] == 'ghost') return false;
		const [tileX, tileY] = tile;
		const diagonalTiles = [
			[0, 1], //top-left
			[0, 2], //top-right
			[0, 3], //bottom-left
			[0, 4] //bottom-right
		];
		return diagonalTiles.some(([dx, dy]) => tileX === dx && tileY === dy);
	}

	//helper function:
	function isBarrier(x: number, y: number): boolean {
		const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
		if (!canvas) return false;
		//out of bounds = barrier
		if (x < 0 || y < 0 || x >= canvas.width / TILE_SIZE || y >= canvas.height / TILE_SIZE) {
			touchesBoundary = true;
			return true;
		}

		const wallTile = canvasState.layers[1][`${x}-${y}`];
		if (wallTile) {
			//if the wall = diagonal => stop BFS & add a floor tile
			if (isDiagonalTile(wallTile)) {
				canvasState.layers[0][`${x}-${y}`] = [5, 20]; // TODO - floor tile
				return true; // Treat it as a barrier
			}
			return true; // Normal wall tiles are barriers
		}

		//Entrance/Exit tiles on the ground layer = Barrier
		const groundTile = canvasState.layers[0][`${x}-${y}`];
		if (
			groundTile &&
			((groundTile[0] === 5 && groundTile[1] === 18) ||
				(groundTile[0] === 5 && groundTile[1] === 19))
		) {
			return true;
		}

		//otherwise, not a barrier
		return false;
	}

	// BFS
	while (queue.length > 0) {
		const currentKey = queue.shift();
		if (currentKey == undefined) continue;
		if (visited.has(currentKey)) continue; //already processed

		visited.add(currentKey);
		const [cx, cy] = currentKey.split('-').map(Number);

		// up/down/left/right neighbors
		const neighbors = [
			[cx + 1, cy],
			[cx - 1, cy],
			[cx, cy + 1],
			[cx, cy - 1]
		];

		for (let [nx, ny] of neighbors) {
			//not a barrier & not visited => continue BFS
			if (!isBarrier(nx, ny) && !visited.has(`${nx}-${ny}`)) {
				queue.push(`${nx}-${ny}`);
			}
		}
	}

	// area enclosed?
	if (touchesBoundary) {
		//alert('This room is not properly enclosed.');
		toasts.addToast('This room is not properly enclosed.', ToastType.WARNING, 5000);
		return;
	}

	// fill the visited region
	visited.forEach((cellKey) => {
		canvasState.layers[0][cellKey] = [5, 20]; // Example floor tile
	});

	draw(true);
	console.log(`Floor filled into ${visited.size} tile(s).`);
}

/**
 *
 * Attaches a click event listener to the "Fill Floor" context menu item.
 *
 *
 * @returns {void}
 */
export function attachFillFloorItem(): void {
	const fillFloorItem = document.querySelector('.fill-floor');
	fillFloorItem?.addEventListener('click', () => {
		const rightClickMenu = document.querySelector('.right-hand-click-menu') as HTMLElement | null;
		if (!rightClickMenu) return;
		rightClickMenu.style.display = 'none';
		if (canvasState.currentLayer !== 0) return;
		fillFloor();
	});
}
