import { getCoords, getCanvas, getPathCanvas } from '$lib/dom';
import {
	getCurrentTilesetIndex,
	dragFeat,
	getActiveLayerMouseHoverWithIndex,
	TILE_SIZE,
	TILE_SIZE_DEFAULT,
	ToolMode,
	type TileData,
	pathDraggingFeat, 
	dragAnnotation
} from '$lib/state';
import { canvasState, stateUpdate, getContiguousTiles } from '$lib/state';
import { removeTileCluster, getEnlargedTileCluster, placeScaledTile } from './enlargeTile';
import { draw } from '$lib/features/draw';
import { drawLine } from './drawLine';
import { pushUndoState } from './undoRedo';
import { helpMessages } from './helpMessages';
import { customAlert } from './alert';
import { handleEnlargeTileAction, handleFillFloorAction } from './featureActions';
import {
	canvasMouseActive,
	mouseLastMoveX,
	mouseLastMoveY,
	mouseTileX,
	mouseTileY,
	mouseX,
	mouseY,
	resetRecentTileSelection,
	selTileX,
	selTileY
} from '$lib/stores/mouse';
import { mapInfo, tileHoverCoord, tileHoverCount } from '$lib/stores/items.svelte'; // keep this for rectangle draw
import { allTilesets, TileType, TileLabels } from '$lib/tileset';
import {
	findPathUnderCursor,
	handleMouseDown,
	handleMouseMove,
	handleMouseOut,
	handleMouseUp,
	printPath,
	dragPath,
	findConnection,
	pointKey,
	keyToPoint,
	arePointsClose
} from './pathCreation';
import { drawPathLines, drawArrow } from './pathCreation';
import type { Line, Point } from '$lib/pathTypes';

import { annotations } from '$lib/features/annotations';
import { annotationInput } from '$lib/stores/annotationInput';
import { get } from 'svelte/store';

let prevDrawTile: [number, number] | null = null;

// Helper: get tile info from current selection (used in addTile)
function getTileInfoFromSelection(selection: [number, number]) {
	return allTilesets[getCurrentTilesetIndex()].tiles.find(
		(t) => t.x === selection[0] && t.y === selection[1]
	);
}

function drawTilesBetween(x0: number, y0: number, x1: number, y1: number, mouseEvent: MouseEvent) {
	const dx = Math.abs(x1 - x0);
	const dy = Math.abs(y1 - y0);
	const sx = x0 < x1 ? 1 : -1;
	const sy = y0 < y1 ? 1 : -1;
	let err = dx - dy;
	let x = x0;
	let y = y0;

	while (true) {
		addTileForCoords(x, y, mouseEvent);
		if (x === x1 && y === y1) break;
		const e2 = 2 * err;
		if (e2 > -dy) {
			err -= dy;
			x += sx;
		}
		if (e2 < dx) {
			err += dx;
			y += sy;
		}
	}
}

// Helper: call tile placement logic for a specific grid cell
function addTileForCoords(x: number, y: number, mouseEvent: MouseEvent) {
	const key: string = `${x}-${y}`;

	if (mouseEvent.button === 2) return;

	// Shift+click for erase, similar to addTile
	// Deletes the top-most layer.
	if (mouseEvent.shiftKey) {
		//Check Layer 3 (markers)
		if (canvasState.layers[3][key]) {
			delete canvasState.layers[3][key];
		}
		//Check Layer 2 (equipment)
		else if (canvasState.layers[2][key]) {
			if (canvasState.layers[2][key][0] === 'ghost' || canvasState.layers[2][key][3] === 'master') {
				removeTileCluster(x, y, 2);
			} else {
				delete canvasState.layers[2][key];
			}
		}
		//Check Layer 1 (walls)
		else if (canvasState.layers[1][key]) {
			delete canvasState.layers[1][key];
		}
		//Check Layer 0 (floors)
		else if (canvasState.layers[0][key]) {
			delete canvasState.layers[0][key];
		}
		pushUndoState();
		draw();
		return;
	}

	const selectedTileInfo = getTileInfoFromSelection(stateUpdate.selection);

	// Place tile
	const width = parseInt(mapInfo.wantedwidth, 10) || 1;
	const length = parseInt(mapInfo.wantedlength, 10)|| 1;

	if (canvasState.currentLayer === 2) {
		for (let dx = 0; dx < width; dx++) {
			for (let dy = 0; dy < length; dy++) {
				const cx = x + dx;
				const cy = y + dy;
				const cellKey = `${cx}-${cy}`;
				if (selectedTileInfo?.label === TileLabels.BALLOT_SCANNER) {
					const existing = canvasState.layers[2][cellKey];
					let sameScannerCluster = false;

					const isSameScannerCell = (td: TileData | undefined): boolean => {
						if (!td) return false;
						if (td[0] === 'ghost') {
							const masterTd = canvasState.layers[2][td[1] as string];
							return !!(
								masterTd &&
								masterTd[3] === 'master' &&
								masterTd[0] === stateUpdate.selection[0] &&
								masterTd[1] === stateUpdate.selection[1] &&
								masterTd[2] === 2 &&
								(masterTd[4] ?? getCurrentTilesetIndex()) === getCurrentTilesetIndex()
							);
						}
						if (td[3] === 'master') {
							return (
								td[0] === stateUpdate.selection[0] &&
								td[1] === stateUpdate.selection[1] &&
								td[2] === 2 &&
								(td[4] ?? getCurrentTilesetIndex()) === getCurrentTilesetIndex()
							);
						}
						return false;
					};

					// current cell
					if (isSameScannerCell(existing)) sameScannerCluster = true;
					// adjacency: right, down, right-down
					const rightTd = canvasState.layers[2][`${cx + 1}-${cy}`];
					const downTd = canvasState.layers[2][`${cx}-${cy + 1}`];
					const diagTd = canvasState.layers[2][`${cx + 1}-${cy + 1}`];
					if (
						!sameScannerCluster &&
						(isSameScannerCell(rightTd) || isSameScannerCell(downTd) || isSameScannerCell(diagTd))
					) {
						sameScannerCluster = true;
					}

					if (!sameScannerCluster) {
						placeScaledTile(
							cx,
							cy,
							stateUpdate.selection[0],
							stateUpdate.selection[1],
							2,
							getCurrentTilesetIndex()
						);
					}
				} else {
					//canvasState.layers[2][cellKey] = [stateUpdate.selection[0], stateUpdate.selection[1], 1, 'master', getCurrentTilesetIndex()];
				}
			}
		}
	} else {
		for (let dx = 0; dx < width; dx++) {
			for (let dy = 0; dy < length; dy++) {
				canvasState.layers[canvasState.currentLayer][`${x + dx}-${y + dy}`] = [
					stateUpdate.selection[0],
					stateUpdate.selection[1],
					1,
					getCurrentTilesetIndex()
				];
			}
		}
	}
	draw();
}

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
		//// console.log('Enlarge tile tool activated at:', stateUpdate.lastRightClickedTile);
		handleEnlargeTileAction(key, mouseEvent);
		return;
	} else if (stateUpdate.currentTool === ToolMode.fillfloor) {
		// console.log('calling fillfloor');
		handleFillFloorAction(key);
		return;
	}

	// Shift+click for erase, similar to addTile
	// Deletes the top-most layer.
	if (mouseEvent.shiftKey) {
		//Check Layer 3 (markers)
		if (canvasState.layers[3][key]) {
			delete canvasState.layers[3][key];
		}
		//Check Layer 2 (equipment)
		else if (canvasState.layers[2][key]) {
			if (canvasState.layers[2][key][0] === 'ghost' || canvasState.layers[2][key][3] === 'master') {
				removeTileCluster(x, y, 2);
			} else {
				delete canvasState.layers[2][key];
			}
		}
		//Check Layer 1 (walls)
		else if (canvasState.layers[1][key]) {
			delete canvasState.layers[1][key];
		}
		//Check Layer 0 (floors)
		else if (canvasState.layers[0][key]) {
			delete canvasState.layers[0][key];
		}
		pushUndoState();
		draw();
		return;
	}

	// prevent drawing on an existing tile unless it's the current green auto-line start
	if (
		canvasState.layers[canvasState.currentLayer][key] &&
		!(
			stateUpdate.currentTool === ToolMode.line &&
			canvasState.lineStart !== null &&
			key === `${canvasState.lineStart[0]}-${canvasState.lineStart[1]}`
		)
	) {
		// NEW: If drawing ballot scanners on equipment layer, keep existing cluster and skip
		const selectedInfoForDeleteCheck = getTileInfoFromSelection(stateUpdate.selection);
		if (
			canvasState.currentLayer === 2 &&
			selectedInfoForDeleteCheck?.label === TileLabels.BALLOT_SCANNER
		) {
			const existingTd = canvasState.layers[2][key];
			let sameScannerCluster = false;
			if (existingTd) {
				if (existingTd[0] === 'ghost') {
					const masterTd = canvasState.layers[2][existingTd[1] as string];
					if (
						masterTd &&
						masterTd[3] === 'master' &&
						masterTd[0] === stateUpdate.selection[0] &&
						masterTd[1] === stateUpdate.selection[1] &&
						masterTd[2] === 2 &&
						(masterTd[4] ?? getCurrentTilesetIndex()) === getCurrentTilesetIndex()
					) {
						sameScannerCluster = true;
					}
				} else if (existingTd[3] === 'master') {
					if (
						existingTd[0] === stateUpdate.selection[0] &&
						existingTd[1] === stateUpdate.selection[1] &&
						existingTd[2] === 2 &&
						(existingTd[4] ?? getCurrentTilesetIndex()) === getCurrentTilesetIndex()
					) {
						sameScannerCluster = true;
					}
				}
			}
			if (sameScannerCluster) {
				// do not delete; skip drawing entirely
				return; // early exit keeps the existing 2x2 cluster
			}
		}
		// original behavior for other tiles: remove existing so replacement logic works
		delete canvasState.layers[canvasState.currentLayer][key];
	}

	// Markers tiles: [0,13]–[0,19])
	const selectedTileInfo = getTileInfoFromSelection(stateUpdate.selection);
	if (selectedTileInfo?.type === TileType.MARKER) {
		//not already on the Markers layer => switch.
		if (canvasState.currentLayer !== 3) {
			stateUpdate.lastNonPersonnelLayer = canvasState.currentLayer;
			canvasState.currentLayer = 3;
			resetRecentTileSelection(); //clear auto-line marker on layer switch
			// console.log('Auto-switched to Markers layer for placement.');
		}
	} else {
		//a non-personnel tile selected but we are on the Markers layer => switch layers
		if (canvasState.currentLayer === 3) {
			canvasState.currentLayer = stateUpdate.lastNonPersonnelLayer;
			resetRecentTileSelection(); //clear auto-line marker on layer switch
			// console.log('Reverted back to previous layer.');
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
				getCurrentTilesetIndex()
			];
			// console.log(`Starting point set at: (${x}, ${y})`);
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
		const width = parseInt(mapInfo.wantedwidth, 10)|| 1; // TODO why 10?
		const length = parseInt(mapInfo.wantedlength, 10)|| 1;
		//To keep in mind for key: string = `${x}-${y}`; it is of form `W-L`
		//console.log(`Drawing tile at: (${x}, ${y})`);
		//console.log('current layer:', canvasState.currentLayer);
		//This would look better if i did the for loops outside and if loops inside, but it would be slower. So, I am not doing that.
		if (canvasState.currentLayer === 2) {
			for (let dx = 0; dx < width; dx++) {
				for (let dy = 0; dy < length; dy++) {
					const selectedTileInfo = getTileInfoFromSelection(stateUpdate.selection);
					const cx = x + dx;
					const cy = y + dy;
					const cellKey = `${cx}-${cy}`;
					const existing = canvasState.layers[2][cellKey];
					if (selectedTileInfo?.label === TileLabels.BALLOT_SCANNER) {
						let sameScannerCluster = false;
						const isSameScannerCell = (td: TileData | undefined): boolean => {
							if (!td) return false;
							if (td[0] === 'ghost') {
								const masterTd = canvasState.layers[2][td[1] as string];
								return !!(
									masterTd &&
									masterTd[3] === 'master' &&
									masterTd[0] === stateUpdate.selection[0] &&
									masterTd[1] === stateUpdate.selection[1] &&
									masterTd[2] === 2 &&
									(masterTd[4] ?? getCurrentTilesetIndex()) === getCurrentTilesetIndex()
								);
							}
							if (td[3] === 'master') {
								return (
									td[0] === stateUpdate.selection[0] &&
									td[1] === stateUpdate.selection[1] &&
									td[2] === 2 &&
									(td[4] ?? getCurrentTilesetIndex()) === getCurrentTilesetIndex()
								);
							}
							return false;
						};

						if (isSameScannerCell(existing)) sameScannerCluster = true;
						const rightTd = canvasState.layers[2][`${cx + 1}-${cy}`];
						const downTd = canvasState.layers[2][`${cx}-${cy + 1}`];
						const diagTd = canvasState.layers[2][`${cx + 1}-${cy + 1}`];
						if (
							!sameScannerCluster &&
							(isSameScannerCell(rightTd) || isSameScannerCell(downTd) || isSameScannerCell(diagTd))
						) {
							sameScannerCluster = true;
						}

						if (!sameScannerCluster) {
							placeScaledTile(
								cx,
								cy,
								stateUpdate.selection[0],
								stateUpdate.selection[1],
								2,
								getCurrentTilesetIndex()
							);
						}
					} else {
						canvasState.layers[2][cellKey] = [
							stateUpdate.selection[0],
							stateUpdate.selection[1],
							1,
							'master',
							getCurrentTilesetIndex()
						];
					}
				}
			}
			return;
		} else {
			for (let dx = 0; dx < width; dx++) {
				for (let dy = 0; dy < length; dy++) {
					canvasState.layers[canvasState.currentLayer][`${x + dx}-${y + dy}`] = [
						stateUpdate.selection[0],
						stateUpdate.selection[1],
						1,
						getCurrentTilesetIndex()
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
	console.log(`Attaching mouse listeners for canvas interaction. Current tool: ${stateUpdate.currentTool}`);
	const canvas = getCanvas();
	const pathCanvas = getPathCanvas();

	if (!canvas || !pathCanvas) return;
	canvas.style.pointerEvents = 'auto';
	pathCanvas.style.pointerEvents = 'none';

	// mousedown: draw, erase, drag, replace
	canvas.addEventListener('mousedown', (event: MouseEvent) => {
		pushUndoState();
		if (event.button !== 0) return; //only left-click
		const [x, y] = getCoords(event);
		const key = `${x}-${y}`;
		prevDrawTile = [x, y]; // store the last drawn tile

		// get 1st selection
		if (stateUpdate.currentTool === ToolMode.clickPath || stateUpdate.currentTool === ToolMode.pathGoogleSlide || stateUpdate.currentTool === ToolMode.anchorPath || stateUpdate.currentTool === ToolMode.freehandPath) {
			dragFeat.isDrawing = false;
			dragFeat.isDragging = false;
			dragFeat.isErasing = false;
		} else {
			if (stateUpdate.currentTool === ToolMode.erase) {
				const mouseX = x * TILE_SIZE;
				const mouseY = y * TILE_SIZE;
				// foundPathStateUnderCursor is of form {key: pathIdx, path: Actual Path, and actual pathSegment: Line}
				let foundPathStateUnderCursor = findPathUnderCursor({ x: mouseX, y: mouseY });
				if (foundPathStateUnderCursor != null) {
					let selectedPath = foundPathStateUnderCursor.path.lines;
					// Move all segments of the selected path to a set for O(1) lookup
					let selectedPathSegments = new Set(selectedPath);

					// Now remove the path segment in selectedPathSegments from canvasState.pathSegments, grab the index of it and splice it out
					const index = canvasState.pathSegments.findIndex(
						(seg) =>
							(arePointsClose(seg.startPt, foundPathStateUnderCursor.pathSegment.startPt) &&
								arePointsClose(seg.endPt, foundPathStateUnderCursor.pathSegment.endPt)) ||
							(arePointsClose(seg.startPt, foundPathStateUnderCursor.pathSegment.endPt) &&
								arePointsClose(seg.endPt, foundPathStateUnderCursor.pathSegment.startPt))
					);
					if (index !== -1) {
						canvasState.pathSegments.splice(index, 1);
					}

					// Now remove the path segment from the selectedPath
					selectedPathSegments.delete(foundPathStateUnderCursor.pathSegment);
					// re-evaluate the remaining segments to see if they connect to any existing paths
					let highestPathSegmentCount = Math.max(...Array.from(canvasState.paths.keys()));
					let pathSegmentCount = highestPathSegmentCount + 1;
					// delete the path that the removed segment was originally in
					canvasState.paths.delete(foundPathStateUnderCursor.key);
					for (const pathSegment of selectedPathSegments) {
						let addedToPath = false;
						// Go through all existing paths to see if currentpathSegment connects to any
						for (const [key, pathState] of canvasState.paths.entries()) {
							const existingPath = pathState.lines;
							// if currentpathSegment is already in the path we can skip it and get to next path
							if (existingPath.includes(pathSegment)) break;
							// otherwise check connection of currentpathSegment with all pathSegments that are in existingPath
							for (const existingPathSegment of existingPath) {
								let connections: Point[] = [];
								const connectionPt = findConnection(pathSegment, existingPathSegment, connections);
								console.log(`Connection found: ${connectionPt}`);
								if (connectionPt.length > 0) {
									existingPath.push(pathSegment);
									addedToPath = true;
									break;
								}
								console.log(`No connection was found`);
							}
						}

						// If no connection is found, create a new path
						if (!addedToPath) {
							let startPtKey = pointKey(pathSegment.startPt);
							let endPtKey = pointKey(pathSegment.endPt);
							let pathMode = stateUpdate.currentTool 
							let newPathState = { lines: [pathSegment], startKey: startPtKey, endKey: endPtKey, pathMode };
							canvasState.paths.set(pathSegmentCount++, newPathState);
						}
					}
					canvasState.pointToPath.delete(pointKey(foundPathStateUnderCursor.pathSegment.startPt));
					canvasState.pointToPath.delete(pointKey(foundPathStateUnderCursor.pathSegment.endPt));
					drawPathLines();
					drawArrow();
				}
			}
			if (stateUpdate.currentTool === ToolMode.line) {
				selTileX.set(x);
				selTileY.set(y);
			}

		// delete mode (erase tool)
		if (stateUpdate.editMode === 'delete') {
			// Check for annotations first - if clicking on an annotation, delete it
			const rect = canvas.getBoundingClientRect();
			const clickX = event.clientX - rect.left;
			const clickY = event.clientY - rect.top;
			const normX = clickX / rect.width;
			const normY = clickY / rect.height;

			const ann = annotations.find(a =>
				a.width && a.height &&
				normX >= a.relX &&
				normX <= a.relX + (a.width / rect.width) &&
				normY >= a.relY - (a.height / rect.height) &&
				normY <= a.relY
			);

			if (ann && ann.width && ann.height) {
				// Delete annotation
				const idx = annotations.indexOf(ann);
				if (idx !== -1) {
					annotations.splice(idx, 1);
					dragFeat.isDeleteDragging = true; // Allow dragging to delete more annotations
					draw();
					return;
				}
			}

			// Otherwise, delete tiles as before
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

		// line mode: handle both start (lineStart === null) and finalize (lineStart !== null)
		// isDrawing must stay false — line mode is click-to-click, not drag-to-draw.
		// Setting isDrawing=true causes mousemove to call addTile on the same tile, which
		// triggers the "same tile = cancel" branch and silently resets lineStart.
		if (stateUpdate.currentTool === ToolMode.line) {
			dragFeat.isDrawing = false;
			dragFeat.isDragging = false;
			dragFeat.isErasing = false;
			addTile(event);
			return;
		}

		// Check for annotations first (for shift-click deletion in any tool mode)
		const rect = canvas.getBoundingClientRect();
		const clickX = event.clientX - rect.left;
		const clickY = event.clientY - rect.top;

		//Convert click to relative space 0-1.
		const normX = clickX / rect.width;
		const normY = clickY / rect.height;

		//Check if Annotation exists
		const ann = annotations.find(a =>
			a.width && a.height &&
			normX >= a.relX &&
			normX <= a.relX + (a.width / rect.width) &&
			normY >= a.relY - (a.height / rect.height) &&
			normY <= a.relY
		);

		// If Shift is held while clicking an annotation -> delete it (works in any tool mode)
		if (ann && event.shiftKey) {
			const idx = annotations.indexOf(ann);
			if (idx !== -1) {
				annotations.splice(idx, 1);
				pushUndoState();
				draw(); // Redraw canvas without the deleted annotation
				return;
			}
		}

		// Updated to ToolMode instead of featureMode
		// Cannot do this for move, because i need access to other mouselisteners in this file.
		if (stateUpdate.currentTool === ToolMode.enlarge ||
			stateUpdate.currentTool === ToolMode.fillfloor) {
			addTile(event);
			// console.log('ToolMode: ', stateUpdate.currentTool);
			return;
		}
		if (stateUpdate.currentTool === ToolMode.annotate || stateUpdate.currentTool === ToolMode.move){

			// If clicking an annotation with annotation tool -> edit it
			if (ann && stateUpdate.currentTool === ToolMode.annotate) {
				const idx = annotations.indexOf(ann);
				if (idx !== -1) {
					const inputState = get(annotationInput);
					if (inputState.visible) return;

					const rect = canvas.getBoundingClientRect();
					const inputX = ann.relX * rect.width;
					const inputY = ann.relY * rect.height;
					const baseSize = ann.size || 16;
					const fontSize = baseSize * (TILE_SIZE / 32);

					annotationInput.set({
						visible: true,
						x: inputX,
						y: inputY,
						relX: ann.relX,
						relY: ann.relY,
						fontSize,
						editingIndex: idx
					});

					// Redraw to hide the annotation being edited
					draw();

					// Dispatch a custom event to populate the input with existing text
					window.dispatchEvent(new CustomEvent('annotation-edit-start', { 
						detail: { text: ann.text } 
					}));

					setTimeout(() => {
						const input = document.getElementById('text-input-over-canvas') as HTMLInputElement;
						if (input) {
							input.focus();
							input.select();
						}
					}, 10);
					return;
				}
			}

			//If exists, drag (only for move tool)
			if (ann && stateUpdate.currentTool === ToolMode.move) {
				dragAnnotation.isDragging = true;
				dragAnnotation.active = ann;
				dragAnnotation.offsetX = normX - ann.relX;
				dragAnnotation.offsetY = normY - ann.relY;
				return;
			}

			
			//Otherwise, create a new annotation.
			if (stateUpdate.currentTool === ToolMode.annotate) {
				const inputState = get(annotationInput);
				if (inputState.visible) return;

				// Use the same rect as used for normX/normY calculation
				const rect = canvas.getBoundingClientRect();
				const inputX = event.clientX - rect.left;
				const inputY = event.clientY - rect.top;
				const baseSize = 16;
				const fontSize = baseSize * (TILE_SIZE / 32);

				annotationInput.set({
					visible: true,
					x: inputX,
					y: inputY,
					relX: normX,
					relY: normY,
					fontSize,
					editingIndex: -1
				});

				setTimeout(() => {
					const input = document.getElementById('text-input-over-canvas') as HTMLInputElement;
					if (input) {
						input.focus();
						input.select();
					}
				}, 10);
				return;
			}
		}

		if (event.shiftKey) {
			//shift key: delete/erase tile
			// console.log('running shift');
			dragFeat.isErasing = true;
			dragFeat.isDrawing = false;
			dragFeat.isDragging = false;
			addTile(event);
		} else if (stateUpdate.currentTool === ToolMode.move &&
			(canvasState.layers[0][key] || canvasState.layers[1][key] ||
			canvasState.layers[2][key] || canvasState.layers[3][key])
		){
			//we are in move mode AND clicked on an existing tile
			// console.log('any tile, movemode', stateUpdate.currentTool);
			dragFeat.isDragging = true;
			dragFeat.isDrawing = false;
			dragFeat.isErasing = false;
			dragFeat.startDragCoords = { x, y };
			dragFeat.draggedTiles.clear();
			//check if layer :
			const floorTiles = canvasState.layers[0][key];
			const wallTiles = canvasState.layers[1][key];
			const equipmentTiles = canvasState.layers[2][key];
			const markerTiles = canvasState.layers[3][key];
			let cluster: string[] = [];
			let moveLayer: number = -1;
			// Move works on highest layer first, down to lowest.
			if (markerTiles) {
				canvasState.currentLayer = 3;
				// console.log('Move: Marker Tiles');
				cluster = [key];
				cluster = cluster.concat(getContiguousTiles(key, canvasState.currentLayer));
				moveLayer = 3;
			} else if (equipmentTiles) {
				//// console.log('Move: Equipment Tiles');
				// Equipment could be enlarged; we check for all cases.
				canvasState.currentLayer = 2;
				if (equipmentTiles[0] === 'ghost') {
						// console.log('Move: Ghost Tiles');
						const masterKey = equipmentTiles[1];
						let cluster1 = getEnlargedTileCluster(masterKey);
						let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
						cluster = cluster1.concat(cluster2);
				} else if (equipmentTiles[3] === 'master') {
						// console.log('Move: Master Tiles');
						let cluster1 = getEnlargedTileCluster(key);
						let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
						cluster = cluster1.concat(cluster2);
				} else {
						// console.log('Move: Equipment Tiles');
						cluster = [key];
				}
				moveLayer = 2;
			} else if (wallTiles) {
				canvasState.currentLayer = 1;
				// console.log('Move: Wall Tiles')
				cluster = getContiguousTiles(key, canvasState.currentLayer);
				// console.log('Cluster: ', cluster);
				moveLayer = 1;
			} else if (floorTiles) { //this could be an else, doing else if so its easier to reason when we add arrows/paths.
				canvasState.currentLayer = 0;
				// console.log('Move: Floor Tiles');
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
				// console.log('dif tile, drawmode ', stateUpdate.currentTool);
				dragFeat.isDrawing = true;
				dragFeat.isDragging = false;
				dragFeat.isErasing = false;
				addTile(event);
			} else {
				//drags if the existing tile is the same as the selected tile while not in move mode.
				//its same tile, even if we're not in move mode → start dragging
				// console.log('same tile, drawmode ', stateUpdate.currentTool);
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
								// console.log('ELSE ELSE TILES');
								cluster = [key];
							} else if (tileData[0] === 'ghost') {
								// console.log('GHOST TILES');
								const masterKey = tileData[1];
								let cluster1 = getEnlargedTileCluster(masterKey);
								let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
								cluster = cluster1.concat(cluster2);
							} else if (tileData[3] === 'master') {
								// console.log('MASTER TILES');
								let cluster1 = getEnlargedTileCluster(key);
								let cluster2 = getContiguousTiles(key, canvasState.currentLayer);
								cluster = cluster1.concat(cluster2);
							}
						}
					} else if (canvasState.currentLayer === 1 || canvasState.currentLayer === 0) {
						//canvasState.currentLayer === 1 ? console.log('WALL TILES') : canvasState.currentLayer === 0 ? console.log('FLOOR TILES') : null;
						cluster = getContiguousTiles(key, canvasState.currentLayer);
					} else {
						// console.log('ELSE TILES');
						cluster = [key];
						cluster = cluster.concat(getContiguousTiles(key, 3));
					}
					for (const tileKey of cluster) {
						dragFeat.draggedTiles.set(
							tileKey,
							canvasState.layers[canvasState.currentLayer][tileKey]
						);
					}
				}
			} else {
				//empty cell → normal draw
				dragFeat.isDrawing = true;
				dragFeat.isDragging = false;
				dragFeat.isErasing = false;
				addTile(event);
			}
		}
	});

	//Mousemove: drawing, erasing, dragging
	canvas.addEventListener('mousemove', (event: MouseEvent) => {
		// FROM NotesPanel
		if (stateUpdate.currentTool === ToolMode.line) {
			canvasMouseActive.set(true);
		} else if (stateUpdate.currentTool === ToolMode.clickPath || stateUpdate.currentTool === ToolMode.pathGoogleSlide || stateUpdate.currentTool === ToolMode.anchorPath || stateUpdate.currentTool === ToolMode.freehandPath) {
			// canvasMouseActive.set(true);
			dragFeat.isDrawing = false;
			dragFeat.isDragging = false;
			dragFeat.isErasing = false;
			// handleMouseMove(event, canvas);
		} else if (
			stateUpdate.currentTool === ToolMode.move &&
			pathDraggingFeat.isDragging &&
			pathDraggingFeat.selectedPath != null &&
			pathDraggingFeat.pathDragCoords != null
		) {
			drawPathLines();
			drawArrow();
			const [x, y] = getCoords(event);
			const mouseX = x * TILE_SIZE;
			const mouseY = y * TILE_SIZE;
			let displacementX = mouseX - pathDraggingFeat.pathDragCoords.x;
			let displacementY = mouseY - pathDraggingFeat.pathDragCoords.y;
			dragPath(pathDraggingFeat.selectedPath, displacementX, displacementY);
			pathDraggingFeat.pathDragCoords.x = mouseX;
			pathDraggingFeat.pathDragCoords.y = mouseY;
		}

		const [x, y] = getCoords(event);
		const key = `${x}-${y}`;

		mouseX.set(event.clientX);
		mouseY.set(event.clientY);
		mouseLastMoveX.set(event.clientX);
		mouseLastMoveY.set(event.clientY);
		mouseTileX.set(x);
		mouseTileY.set(y);
		tileHoverCoord.value = key;
		const layerInfo = getActiveLayerMouseHoverWithIndex(tileHoverCoord.value);
		if (layerInfo) {
			const { index: layerIndex, layer } = layerInfo;
			tileHoverCount.value = getContiguousTiles(tileHoverCoord.value, layerIndex).length;
		} else {
			tileHoverCount.value = 0; // or handle missing key case
		}

		// ORIGINAL canvasInteraction
		//const [x, y] = getCoords(event);
		//const key = `${x}-${y}`;
		if ((dragFeat.isDrawing || dragFeat.isErasing) && event.buttons & 1 && stateUpdate.currentTool !== ToolMode.line) {
			console.log('this is running');
			console.log('current tileset selection:', stateUpdate.selection);
			console.log('tileset tile info:', getTileInfoFromSelection(stateUpdate.selection));
			console.log('tilesetinfo from selection:', getTileInfoFromSelection(stateUpdate.selection));
			if (prevDrawTile) {
				const [px, py] = prevDrawTile;
				// Only draw if mouse moved to a new tile
				if (px !== x || py !== y) {
					drawTilesBetween(px, py, x, y, event);
				} else {
					addTile(event);
				}
			} else {
				addTile(event);
			}
			prevDrawTile = [x, y];
			return;
		}

		if (dragFeat.isDeleteDragging && event.buttons & 1) {
			// Check for annotations first when dragging with erase tool
			const rect = canvas.getBoundingClientRect();
			const normX = (event.clientX - rect.left) / rect.width;
			const normY = (event.clientY - rect.top) / rect.height;

			const ann = annotations.find(a =>
				a.width && a.height &&
				normX >= a.relX &&
				normX <= a.relX + (a.width / rect.width) &&
				normY >= a.relY - (a.height / rect.height) &&
				normY <= a.relY
			);

			if (ann && ann.width && ann.height) {
				// Delete annotation
				const idx = annotations.indexOf(ann);
				if (idx !== -1) {
					annotations.splice(idx, 1);
					draw();
					return;
				}
			}

			// Otherwise, delete tiles as before
			for (let layer = canvasState.layers.length - 1; layer >= 0; layer--) {
				if (canvasState.layers[layer][key]) {
					delete canvasState.layers[layer][key];
					break;
				}
			}
			draw();
			return;
		}

		//ERASE Mode
		if (stateUpdate.currentTool === ToolMode.erase) {
			addEraseMouseTile(key, canvas, x, y);
			return;
		}

		//Drag Annotations
		if ((stateUpdate.currentTool === ToolMode.annotate || stateUpdate.currentTool === ToolMode.move) && dragAnnotation.isDragging && dragAnnotation.active && (event.buttons & 1)){
			const rect = canvas.getBoundingClientRect();
			const normX = (event.clientX - rect.left) / rect.width;
			const normY = (event.clientY - rect.top) / rect.height;

			const ann = dragAnnotation.active;

			ann.relX = normX - dragAnnotation.offsetX;
			ann.relY = normY - dragAnnotation.offsetY;

			// clamping inside canvas
			const normW = (ann.width ?? 0) / rect.width;
			const normH = (ann.height ?? 0) / rect.height;
			ann.relX = Math.max(0, Math.min(ann.relX, 1 - normW));
			ann.relY = Math.max(normH, Math.min(ann.relY, 1));

			draw();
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
				if (
					nx < 0 ||
					ny < 0 ||
					nx >= canvasEl.width / TILE_SIZE ||
					ny >= canvasEl.height / TILE_SIZE
				) {
					canMove = false;
					break;
				}

				const newKey = `${nx}-${ny}`;
				// don't collide with something you didn't start dragging
				if (
					canvasState.layers[canvasState.currentLayer][newKey] &&
					!dragFeat.draggedTiles.has(newKey)
				) {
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
	canvas.addEventListener('mouseup', (event: MouseEvent) => {
		if (stateUpdate.currentTool === ToolMode.clickPath || stateUpdate.currentTool === ToolMode.pathGoogleSlide || stateUpdate.currentTool === ToolMode.anchorPath || stateUpdate.currentTool === ToolMode.freehandPath) {
			dragFeat.isDrawing = false;
			dragFeat.isDragging = false;
			dragFeat.isErasing = false;
			// handleMouseUp(event, canvas);
		} else if (
			stateUpdate.currentTool === ToolMode.move &&
			pathDraggingFeat.isDragging &&
			pathDraggingFeat.selectedPath != null &&
			pathDraggingFeat.pathDragCoords != null
		) {
			const [x, y] = getCoords(event);
			const mouseX = x * TILE_SIZE;
			const mouseY = y * TILE_SIZE;
			let displacementX = mouseX - pathDraggingFeat.pathDragCoords.x;
			let displacementY = mouseY - pathDraggingFeat.pathDragCoords.y;
			dragPath(pathDraggingFeat.selectedPath, displacementX, displacementY);
			pathDraggingFeat.selectedPath = null;
			pathDraggingFeat.isDragging = false;
			drawPathLines(true);
			drawArrow(true);
		} else {
			dragFeat.isDragging = false;
			dragFeat.isDrawing = false;
			dragFeat.isErasing = false;
			dragFeat.isDeleteDragging = false;
			dragFeat.startDragCoords = null;
			dragFeat.draggedTiles.clear();
			prevDrawTile = null;
			if(dragAnnotation.isDragging){
				dragAnnotation.isDragging = false;
				dragAnnotation.active = null;
			}
			draw(true);
		}
	});

	//Mouseleave
	canvas.addEventListener('mouseleave', () => {
		stateUpdate.isMouseDown = false;
	});
}

export function attachMouseListenersForPath() {
	const pathCanvas = getPathCanvas();
	const canvas = getCanvas();
	if (!pathCanvas || !canvas) return;
	pathCanvas.addEventListener('mousedown', (event: MouseEvent) => {
		pushUndoState();
		dragFeat.isDrawing = false;
		dragFeat.isDragging = false;
		dragFeat.isErasing = false;
		handleMouseDown(event, pathCanvas);
	});
	pathCanvas.addEventListener('mousemove', (event: MouseEvent) => {
		dragFeat.isDrawing = false;
		dragFeat.isDragging = false;
		dragFeat.isErasing = false;
		handleMouseMove(event, pathCanvas);
	});
	pathCanvas.addEventListener('mouseup', async (event: MouseEvent) => {
		dragFeat.isDrawing = false;
		dragFeat.isDragging = false;
		dragFeat.isErasing = false;
		handleMouseUp(event, pathCanvas);
		drawPathLines(true);
		drawArrow(true);
	});
	pathCanvas.addEventListener('mouseout', (event: MouseEvent) => {
		dragFeat.isDrawing = false;
		dragFeat.isDragging = false;
		dragFeat.isErasing = false;
		handleMouseOut(event, pathCanvas);
		drawPathLines(true);
		drawArrow(true);
	});
}
export function addEraseMouseTile(
	key: string,
	canvas: HTMLCanvasElement | null,
	x: number,
	y: number
) {
	if (!canvas) return;
	let selectedPath = findPathUnderCursor({ x: x * TILE_SIZE, y: y * TILE_SIZE });

	let tileFound = false;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		drawPathLines();
		drawArrow();
		draw();
		// Draw eraser for path if exists
		if (selectedPath != null) {
			drawPathEraser(selectedPath.pathSegment, ctx);
		} else {
			for (let layer = 0; layer < canvasState.layers.length; layer++) {
				if (canvasState.layers[layer][key]) {
					tileFound = true;
					break;
				}
			}
			// draw();
			if (tileFound) {
				ctx.fillStyle = 'rgba(255,0,0,0.3)'; // Erase Mouse Cursor
				ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
			}
		}
	}
}
function highlightBezier(pathSegment: Line, ctx: CanvasRenderingContext2D, width = 5, steps = 100) {
	if (!pathSegment.bendPt) return;
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;

	const startPt = pathSegment.startPt;
	const bendPt = pathSegment.bendPt;
	const endPt = pathSegment.endPt;

	ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';

	let prev = startPt;
	// Find a point on the Bezier curve after startPt.
	// B(t) = (1 - t)^2 P_0 + 2(1 - t)t P_1 + t^2 P_2, \quad 0<= t <=1
	// where  P_0  is the start point,  P_1  is the control point, and  P_2  is the end point.
	// In Bézier curves, t is a parameter that controls the interpolation where t=0 start point and t=1 is end point
	// Iterate over t values (0 to 1) and find the closest point on the curve to the mouse.
	for (let t = 0; t <= 1; t += 0.01) {
		// const t = i / steps;
		let x =
			(1 - t) * (1 - t) * startPt.x * scale +
			2 * (1 - t) * t * bendPt.x * scale +
			t * t * endPt.x * scale;
		let y =
			(1 - t) * (1 - t) * startPt.y * scale +
			2 * (1 - t) * t * bendPt.y * scale +
			t * t * endPt.y * scale;
		// Now find next point on the curve after the one we just found.
		const curr = { x, y };

		// draw a small quad between prev and curr
		const dx = curr.x - prev.x;
		const dy = curr.y - prev.y;
		const len = Math.hypot(dx, dy);
		const ux = -dy / len;
		const uy = dx / len;

		ctx.beginPath();
		ctx.moveTo(prev.x + ux * width, prev.y + uy * width);
		ctx.lineTo(prev.x - ux * width, prev.y - uy * width);
		ctx.lineTo(curr.x - ux * width, curr.y - uy * width);
		ctx.lineTo(curr.x + ux * width, curr.y + uy * width);
		ctx.closePath();
		ctx.fill();

		prev = curr;
	}
}
function drawPathEraser(pathSegment: Line, ctx: CanvasRenderingContext2D) {
	if (pathSegment.bendPt != null) {
		highlightBezier(pathSegment, ctx);
	} else {
		// The coordinates of the rectangle around the line segment
		const x1 = pathSegment.startPt.x;
		const y1 = pathSegment.startPt.y;
		const x2 = pathSegment.endPt.x;
		const y2 = pathSegment.endPt.y;
		const width = 5;

		// Line formula = √((x2-x1)² + (y2-y1)²).
		const dx = x2 - x1;
		const dy = y2 - y1;
		const len = Math.hypot(dx, dy);

		const dxNorm = -dy / len;
		const dyNorm = dx / len;

		ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';

		ctx.beginPath();
		ctx.moveTo(x1 + dxNorm * width, y1 + dyNorm * width);
		ctx.lineTo(x1 - dxNorm * width, y1 - dyNorm * width);
		ctx.lineTo(x2 - dxNorm * width, y2 - dyNorm * width);
		ctx.lineTo(x2 + dxNorm * width, y2 + dyNorm * width);
		ctx.closePath();
		ctx.fill();
	}
}
