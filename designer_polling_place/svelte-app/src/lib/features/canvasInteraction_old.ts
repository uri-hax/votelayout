import { getCoords, getCanvas } from '$lib/dom';
import { dragFeat, TILE_SIZE, ToolMode, type TileData } from '$lib/state';
import { canvasState, stateUpdate, getContiguousTiles, getContiguousWallTiles, getContiguousFloorTiles } from '$lib/state';
import { removeTileCluster, placeScaledTile, getEnlargedTileCluster } from './enlargeTile';
import { draw } from '$lib/features/draw';
import { drawLine } from './drawLine';
import { pushUndoState } from './undoRedo';
import { helpMessages } from './helpMessages';
import { customAlert } from './alert';
import {
	handleEnlargeTileAction,
	handleFillFloorAction
} from './featureActions';
import { resetRecentTileSelection, selTileX, selTileY } from '$lib/stores/mouse';
import { mapInfo } from '$lib/stores/items.svelte'; // keep this for rectangle draw
import { currentTilesetIndex } from '$lib/tileset';

/**
 * Returns the grid coordinate that is closest to a perfect diagonal.
 *
 * The function computes two possible diagonal points (abs diff in y and x) -> returns the one
 * closer to the target (squared euclidean distance).
 *
 *
 * @param {number} x0 - starting x
 * @param {number} y0 - starting y
 * @param {number} x1 - ending x
 * @param {number} y1 - ending y
 * @returns {[number, number]} diagonal endpoint
 */
function closestDiagonal(x0: number, y0: number, x1: number, y1: number): [number, number] {
	let dx: number = x1 - x0;
	let dy: number = y1 - y0;

	//ensure diagonal
	const signX: number = dx < 0 ? -1 : 1;
	const signY: number = dy < 0 ? -1 : 1;

	const adx: number = Math.abs(dx);
	const ady: number = Math.abs(dy);

	const offset: number = Math.min(adx, ady);
	return [x0 + signX * offset, y0 + signY * offset];
}

/**
 * Handler for placing new tiles on the map.
 *
 * The function:
 * 1. Ignores right-click events.
 * 2. Calculates the grid coordinates from the mouse event.
 * 3. Automatically switches to the Markers layer (layer 3) (prev.: Personnel) if the selected tile are Clerk, Moderator,
 * or Supervisior. Otherwise reverts to the previous layer.
 * 4. If the Shift key is pressed, it erases a tile or a cluster.
 * 5. If set to "line" -> draws a line using Bresenham’s algorithm.
 * 6. Otherwise - places a new tile.
 * 7. Updates the canvas.
 *
 * @param {MouseEvent} mouseEvent - The mouse event triggered on the canvas.
 * @returns {void}
 */
function addTile(mouseEvent: MouseEvent): void {
	
	if (stateUpdate.helpMode) {
		customAlert(helpMessages.grid);
		return;
	}

	//ignore right-click
	if (mouseEvent.button === 2) return;

	const [x, y] = getCoords(mouseEvent);
	const key: string = `${x}-${y}`;
	

	// Handle as tools instead of features
	if (stateUpdate.currentTool === ToolMode.enlarge) {
		//stateUpdate.lastRightClickedTile = `${x}-${y}`;
		//console.log('Enlarge tile tool activated at:', stateUpdate.lastRightClickedTile);
		handleEnlargeTileAction(key);
		return;
	} else if (stateUpdate.currentTool === ToolMode.fillfloor) {
		console.log('calling fillfloor');
		handleFillFloorAction(key);
		return;
	}

	// ERASE tile if Shift key pressed 
	if(mouseEvent.shiftKey) {
		const [x, y] = getCoords(mouseEvent);
		const key:string = `${x}-${y}`;
		if(canvasState.currentLayer === 2) {
		const tileData = canvasState.layers[2][key];
		if(tileData) {
			if(tileData[0] === "ghost" || tileData[3] === "master") {
			removeTileCluster(x, y, 2);
			} else {
			delete canvasState.layers[canvasState.currentLayer][key];
			}
		}
		} else {
		if(canvasState.layers[canvasState.currentLayer][key]) {
			delete canvasState.layers[canvasState.currentLayer][key];
		}
		}
		pushUndoState(); // TODO run this everytime? test
		draw();
		return;
	}

	// prevent drawing on an existing tile unless it's the current green auto-line start
	if (canvasState.layers[canvasState.currentLayer][key] &&
		!(
			stateUpdate.currentTool === ToolMode.line &&
			canvasState.lineStart !== null &&
			key === `${canvasState.lineStart[0]}-${canvasState.lineStart[1]}`
		)
	) {
		delete canvasState.layers[canvasState.currentLayer][key];
	}

	// Markers tiles: [0,13]–[0,19])
	if (
		stateUpdate.selection[0] === 0 &&
		[13, 14, 16, 17, 18, 19].includes(stateUpdate.selection[1]) // TODO make types per asset do not hardcode
	) {
		//not already on the Markers layer => switch.
		if (canvasState.currentLayer !== 3) {
			stateUpdate.lastNonPersonnelLayer = canvasState.currentLayer;
			canvasState.currentLayer = 3;
			resetRecentTileSelection(); //clear auto-line marker on layer switch
			console.log('Auto-switched to Markers layer for placement.');
		}
	} else {
		//a non-personnel tile selected but we are on the Markers layer => switch layers
		if (canvasState.currentLayer === 3) {
			canvasState.currentLayer = stateUpdate.lastNonPersonnelLayer;
			resetRecentTileSelection(); //clear auto-line marker on layer switch
			console.log('Reverted back to previous layer.');
		}
	}

	if (stateUpdate.currentTool === ToolMode.line) {
		// auto-Line mode
		if (canvasState.lineStart === null) {
			//set the starting point and mark the tile green
			canvasState.lineStart = [x, y];
			canvasState.layers[canvasState.currentLayer][key] = [
				stateUpdate.selection[0],
				stateUpdate.selection[1],
				1,
				currentTilesetIndex
			];
			console.log(`Starting point set at: (${x}, ${y})`);
			draw();
			return;
		} else {
			// if clicking the same tile -> done
			const [x0, y0] = canvasState.lineStart;
			if (key === `${x0}-${y0}`) {
				resetRecentTileSelection();
				draw(true);
				return;
			}
			//draw the line and update the auto-line start
			if (x === x0 || y === y0 || Math.abs(x - x0) === Math.abs(y - y0)) {
				drawLine(x0, y0, x, y);
				canvasState.lineStart = [x, y]; //new start becomes the clicked tile
			} else {
				const [nx, ny] = closestDiagonal(x0, y0, x, y);
				drawLine(x0, y0, nx, ny);
				canvasState.lineStart = [nx, ny]; //new start becomes the computed endpoint
			}
			draw();
			return;
		}
	} else {
		//This is the code for regular add tile on draw.

		//These are chosen width and length(rectangular draw case)
		//Note that if width = 2, it draws a tile at x and x+1 (same thing with length)
		const width = parseInt(mapInfo.wantedwidth, 10); // TODO why 10?
		const length = parseInt(mapInfo.wantedlength, 10); 
		//To keep in mind for key: string = `${x}-${y}`; it is of form `W-L`

		//This would look better if i did the for loops outside and if loops inside, but it would be slower. So, I am not doing that.
		if (canvasState.currentLayer === 2) {
			for (let dx = 0; dx < width; dx++) {
				for (let dy = 0; dy < length; dy++) {
					canvasState.layers[2][`${x+dx}-${y+dy}`] = [stateUpdate.selection[0], stateUpdate.selection[1], 1, 'master']; //Scaled 1 tiles
				}
			}
			return;
		} else {
			// Key testing:
			console.log("key:", key);
			for (let dx = 0; dx < width; dx++) {
				for (let dy = 0; dy < length; dy++) {
					//Key testing: 
					//console.log(`${x+dx}-${y+dy}`);
					canvasState.layers[canvasState.currentLayer][`${x+dx}-${y+dy}`] = [
						stateUpdate.selection[0],
						stateUpdate.selection[1],
						1
					];
				}
			}
		}

		/* sw - we could just copy the line logic
		//draw the line and update the auto-line start
		if (x === x0 || y === y0 || Math.abs(x - x0) === Math.abs(y - y0)) {
			drawLine(x0, y0, x, y);
			canvasState.lineStart = [x, y]; //new start becomes the clicked tile
		} else {
			const [nx, ny] = closestDiagonal(x0, y0, x, y);
			drawLine(x0, y0, nx, ny);
			canvasState.lineStart = [nx, ny]; //new start becomes the computed endpoint
		}
		*/

		draw();
	}
}

/**
 * Attaches mouse event listeners to the canvas for drawing, erasing, and dragging tiles.
 *
 * Event Listeners:
 *  - "mousedown": Drawing, erasing, or dragging based on the mouse button and canvasState.
 *  - "mouseup": Ends any ongoing operation.
 *  - "mouseleave": Resets mouse state when mouse is beyond the canvas.
 *  - "mousemove": If dragging -> updates tile positions & prevents overlap.
 *
 * Mousedown event:
 *  - Shift pressed: erasing.
 *  - If clicked at existing position of a tile and selected tile matches → dragging.
 *  - If clicked at existing position but different selection → replace.
 *  - Otherwise: draw.
 *
 * @returns {void}
 */
export function attachMouseListeners(): void {
	const canvas = getCanvas();
	if (!canvas) return;

	// mousedown: draw, erase, drag, replace
	canvas.addEventListener('mousedown', (event: MouseEvent) => {
		event.preventDefault();
		pushUndoState();
		if (event.button !== 0) return; //only left-click
		const [x, y] = getCoords(event);
		const key = `${x}-${y}`;

		// get 1st selection
		if(stateUpdate.currentTool === ToolMode.line) {
			selTileX.set(x);
			selTileY.set(y);
		}

		// delete mode
		if (stateUpdate.editMode === 'delete') {
			dragFeat.isDeleteDragging = true;
			for (let layer = canvasState.layers.length - 1; layer >= 0; layer--) {
				const td = canvasState.layers[layer][key];
				if (!td) continue;
				if (td[0] === 'ghost' || td[3] === 'master') {
					const [gx, gy] =
						td[0] === 'ghost'
							? (td[1] as string).split('-').map(Number)
							: key.split('-').map(Number);
					removeTileCluster(gx, gy, 2);
				} else {
					delete canvasState.layers[layer][key];
				}
				break;
			}
			draw();
			return;
		}

		// auto-line finalize
		if (
			stateUpdate.currentTool === ToolMode.line &&
			canvasState.lineStart !== null
		) {
			addTile(event);
			return;
		}

		// Updated to ToolMode instead of featureMode
		// Cannot do this for move, because i need access to other mouselisteners in this file.
		if (stateUpdate.currentTool === ToolMode.enlarge ||
			stateUpdate.currentTool === ToolMode.fillfloor) {
			addTile(event);
			//console.log('ToolMode: ', stateUpdate.currentTool);
			return;
		}


		if (event.shiftKey) {
			//shift key: delete/erase tile
			//console.log('running shift');
			dragFeat.isErasing = true;
			dragFeat.isDrawing = false;
			dragFeat.isDragging = false;
			addTile(event);
		} 
		else if (stateUpdate.currentTool === ToolMode.move &&
			(canvasState.layers[0][key] || canvasState.layers[1][key] ||
			canvasState.layers[2][key] || canvasState.layers[3][key])
		){
			//we are in move mode AND clicked on an existing tile
			//console.log('any tile, movemode', stateUpdate.currentTool);
			dragFeat.isDragging = true;
			dragFeat.isDrawing = false;
			dragFeat.isErasing = false;
			dragFeat.startDragCoords = { x, y };
			dragFeat.draggedTiles.clear();
			//check if layer :
			const [floorLayer, wallLayer, equipmentLayer, markerLayer] = canvasState.layers;
			const floorTiles = floorLayer[key];
			const wallTiles = wallLayer[key];
			const equipmentTiles = equipmentLayer[key];
			const markerTiles = markerLayer[key];
			let cluster: string[] = [];
			let moveLayer: number = -1;
			// Move works on highest layer first, down to lowest.
			if (markerTiles) {
				canvasState.currentLayer = 3;
				//console.log('Move: Marker Tiles');
				cluster = [key];
				cluster = cluster.concat(getContiguousTiles(key, canvasState.currentLayer));
				moveLayer = 3;
			} else if (equipmentTiles) {
				////console.log('Move: Equipment Tiles');
				// Equipment could be enlarged; we check for all cases.
				canvasState.currentLayer = 2;
				if (equipmentTiles[0] === 'ghost') {
						//console.log('Move: Ghost Tiles');
						const masterKey = equipmentTiles[1];
						let cluster1 = getEnlargedTileCluster(masterKey);
						let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
						cluster = cluster1.concat(cluster2);
				} else if (equipmentTiles[3] === 'master') {
						//console.log('Move: Master Tiles');
						let cluster1 = getEnlargedTileCluster(key);
						let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
						cluster = cluster1.concat(cluster2);
				} else {
						//console.log('Move: Equipment Tiles');
						cluster = [key];
				}
				moveLayer = 2;
			} else if (wallTiles) {
				canvasState.currentLayer = 1;
				//console.log('Move: Wall Tiles')
				cluster = getContiguousTiles(key, canvasState.currentLayer);
				//console.log('Cluster: ', cluster);
				moveLayer = 1;
			} else if (floorTiles) { //this could be an else, doing else if so its easier to reason when we add arrows/paths.
				canvasState.currentLayer = 0;
				//console.log('Move: Floor Tiles');
				cluster = getContiguousTiles(key, canvasState.currentLayer);
				moveLayer = 0;
			}
			for (const tileKey of cluster) {
				dragFeat.draggedTiles.set(tileKey, canvasState.layers[canvasState.currentLayer][tileKey]);
			}
		}
		//not shift key: drawing (next two else if statements)
		else if (canvasState.layers[canvasState.currentLayer][key]) {
			//there’s already something here on this layer
			const existing = canvasState.layers[canvasState.currentLayer][key]!;
			//if user has a *different* tile selected → replace in place *IF not MOVE*
			//if draw is selected, even when a different tile is selected, we want to drag
			//if draw is selected, another tile is selected, we want to 'draw'
			if (
				((existing[0] !== stateUpdate.selection[0] || existing[1] !== stateUpdate.selection[1]) &&
				(existing[0] !== 'ghost'))
			) {
				//draws when existing tile is different from selected tile while not in move mode.
				//console.log('dif tile, drawmode ', stateUpdate.currentTool);
				dragFeat.isDrawing = true;
				dragFeat.isDragging = false;
				dragFeat.isErasing = false;
				addTile(event);
			} else {
				//drags if the existing tile is the same as the selected tile while not in move mode.
				//its same tile, even if we're not in move mode → start dragging
				//console.log('same tile, drawmode ', stateUpdate.currentTool);
				dragFeat.isDragging = true;
				dragFeat.isDrawing = false;
				dragFeat.isErasing = false;
				dragFeat.startDragCoords = { x, y };
				dragFeat.draggedTiles.clear();

				//gather cluster
				let cluster: string[] = [];
				if (canvasState.currentLayer === 2) {
					const tileData = canvasState.layers[2][key];
					if (tileData) {
						if (tileData[0] !== 'ghost' && tileData[3] !== 'master') {
							//console.log('ELSE ELSE TILES');
							cluster = [key];
						} else if (tileData[0] === 'ghost') {
							//console.log('GHOST TILES');
							const masterKey = tileData[1];
							let cluster1 = getEnlargedTileCluster(masterKey);
							let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
							cluster = cluster1.concat(cluster2);
						} else if (tileData[3] === 'master') {
							//console.log('MASTER TILES');
							let cluster1 = getEnlargedTileCluster(key);
							let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
							cluster = cluster1.concat(cluster2);
						}
					}
				} else if (canvasState.currentLayer === 1 || canvasState.currentLayer === 0) {
					//canvasState.currentLayer === 1 ? console.log('WALL TILES') : canvasState.currentLayer === 0 ? console.log('FLOOR TILES') : null;
					cluster = getContiguousTiles(key, canvasState.currentLayer);
				} else {
					//console.log('ELSE TILES');
					cluster = [key];
					cluster = cluster.concat(getContiguousTiles(key, 3));
				}
				for (const tileKey of cluster) {
					dragFeat.draggedTiles.set(tileKey, canvasState.layers[canvasState.currentLayer][tileKey]);
				}
			} 
		}
		else {
			//empty cell → normal draw
			dragFeat.isDrawing = true;
			dragFeat.isDragging = false;
			dragFeat.isErasing = false;
			addTile(event);
		}
	});

	//Mousemove: drawing, erasing, dragging
	canvas.addEventListener('mousemove', (event: MouseEvent) => {
		const [x, y] = getCoords(event);
		const key = `${x}-${y}`;

		if (dragFeat.isDeleteDragging && event.buttons & 1) {
			for (let layer = canvasState.layers.length - 1; layer >= 0; layer--) {
				if (canvasState.layers[layer][key]) {
					delete canvasState.layers[layer][key];
					break;
				}
			}
			draw();
			return;
		}

		if (stateUpdate.editMode === 'delete') {
			const key = `${x}-${y}`;
			let tileFound = false;
			for (let layer = 0; layer < canvasState.layers.length; layer++) {
				if (canvasState.layers[layer][key]) {
					tileFound = true;
					break;
				}
			}
			const ctx = canvas.getContext('2d');
			if (ctx) {
				draw();
				if (tileFound) {
					ctx.fillStyle = 'rgba(255,0,0,0.3)';
					ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
				}
			}
			return;
		}

		//Auto-Line continuous draw disabled on walls/ground
		if (
			stateUpdate.currentTool === ToolMode.line &&
			(canvasState.currentLayer === 0 || canvasState.currentLayer === 1) &&
			!dragFeat.isDragging
		) {
			return;
		}

		if ((dragFeat.isDrawing || dragFeat.isErasing) && event.buttons & 1) {
			addTile(event);
			return;
		}

		if (dragFeat.isDragging && event.buttons & 1) {
			if (!dragFeat.startDragCoords) return;

			const dx = x - dragFeat.startDragCoords.x;
			const dy = y - dragFeat.startDragCoords.y;
			if (dx === 0 && dy === 0) return;

			const canvasEl = canvas; //getCanvas() result
			const newMap = new Map<string, TileData>();
			let canMove = true;

			// compute new positions
			for (const [oldKey, tileData] of dragFeat.draggedTiles.entries()) {
				const [ox, oy] = oldKey.split('-').map(Number);
				const nx = ox + dx;
				const ny = oy + dy;

				// bounds check
				if (nx < 0 || ny < 0 || nx >= canvasEl.width / TILE_SIZE || ny >= canvasEl.height / TILE_SIZE) {
					canMove = false;
					break;
				}

				const newKey = `${nx}-${ny}`;
				// don't collide with something you didn't start dragging
				if (canvasState.layers[canvasState.currentLayer][newKey] && !dragFeat.draggedTiles.has(newKey)) {
					canMove = false;
					break;
				}
				newMap.set(newKey, tileData);
			}

			if (!canMove) return;

			if (canvasState.currentLayer === 2) {
				let newMasterKey: string | null = null;
				for (const [k, td] of newMap.entries()) {
					if (Array.isArray(td) && td[3] === 'master') {
						newMasterKey = k;
						break;
					}
				}
				if (newMasterKey) {
					for (const [k, td] of newMap.entries()) {
						if (Array.isArray(td) && td[0] === 'ghost') {
							td[1] = newMasterKey;
						}
					}
				}
			}

			// remove old tiles
			for (const oldKey of dragFeat.draggedTiles.keys()) {
				delete canvasState.layers[canvasState.currentLayer][oldKey];
			}
			// place new ones
			for (const [newKey, tileData] of newMap.entries()) {
				canvasState.layers[canvasState.currentLayer][newKey] = tileData;
			}

			// update our drag state
			dragFeat.draggedTiles = newMap;
			dragFeat.startDragCoords = { x, y };

			draw(false);
		}
	});

	//Mouseup: reset drawing/dragging/erasing
	canvas.addEventListener('mouseup', () => {
		dragFeat.isDragging = false;
		dragFeat.isDrawing = false;
		dragFeat.isErasing = false;
		dragFeat.isDeleteDragging = false;
		dragFeat.startDragCoords = null;
		dragFeat.draggedTiles.clear();
		draw(true);
	});

	//Mouseleave
	canvas.addEventListener('mouseleave', () => {
		stateUpdate.isMouseDown = false;
	});
}