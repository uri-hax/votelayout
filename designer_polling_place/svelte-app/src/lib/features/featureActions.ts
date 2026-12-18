import { moveObject, moveAllLayers } from './moveFeature';
import {
	stateUpdate,
	canvasState,
	getOrientationSetForCluster,
	getContiguousExteriorWalls,
	TILE_SIZE
} from '$lib/state';
import { dragFeat, type TileData } from '$lib/state';
import { draw } from './draw';
import { clearCrossoutCanvas, crossoutLayer } from './crossoutCanvas';
import { attachEnlargeTile, getEnlargedTileCluster } from './enlargeTile';
import { fillFloor } from './fillFloor';
import { annotations } from '$lib/features/annotations';
import { getCanvas } from '$lib/dom';
import { ToolMode } from '$lib/state';

/*
export function handleMoveAction(tileKey: string): void {
	console.log('handlemoveActioncalled-b')
	dragFeat.isDragging = true;
	dragFeat.isDrawing = false;
	dragFeat.isErasing = false;
	const [x, y] = tileKey.split('-').map(Number);
	dragFeat.startDragCoords = { x , y };
	dragFeat.draggedTiles.clear();
	
	//gather cluster
	let cluster: string[] = [];
	if (canvasState.currentLayer === 2) {
		const tileData = canvasState.layers[2][tileKey];
		if (tileData) {
			if (tileData[0] === 'ghost') {
				console.log('GHOST TILES');
				const masterKey = tileData[1];
				cluster = getEnlargedTileCluster(masterKey);
			} else if (tileData[3] === 'master') {
				console.log('MASTER TILES');
				cluster = getEnlargedTileCluster(tileKey);
			} else {
				console.log('ELSE ELSE TILES');
				cluster = [tileKey];
			}
		}
	} else if (canvasState.currentLayer === 1) {
		console.log('WALL TILES');
		cluster = getContiguousWallTiles(tileKey);
	} else if (canvasState.currentLayer === 0) {
		console.log('FLOOR TILES');
		cluster = getContiguousFloorTiles(tileKey);
	} else {
		console.log('ELSE TILES');
		cluster = [tileKey];
	}
	for (const tileKey of cluster) {
		dragFeat.draggedTiles.set(tileKey, canvasState.layers[canvasState.currentLayer][tileKey]);
	}
}
 DEVENV testing features
export function handleMoveAction(tileKey: string): void {
	console.log('handlemoveActioncalled')
	const [x, y] = tileKey.split('-').map(Number);
	dragFeat.startDragCoords = { x, y };
	dragFeat.draggedTiles.clear();
	//gather cluster
	const floorTiles = canvasState.layers[0][tileKey];
	const wallTiles = canvasState.layers[1][tileKey];
	const equipmentTiles = canvasState.layers[2][tileKey];
	const markerTiles = canvasState.layers[3][tileKey];
	let cluster: string[] = [];
	let moveLayer: number = -1;
	// Move works on highest layer first, down to lowest.
	if (markerTiles) {
		console.log('Move: Marker Tiles');
		cluster = [tileKey];
		moveLayer = 3;
	} else if (equipmentTiles) {
		//console.log('Move: Equipment Tiles');
		// Equipment could be enlarged; we check for all cases.
		if (equipmentTiles[0] === 'ghost') {
				console.log('Move: Ghost Tiles');
				const masterKey = equipmentTiles[1];
				cluster = getEnlargedTileCluster(masterKey);
		} else if (equipmentTiles[3] === 'master') {
				console.log('Move: Master Tiles');
				cluster = getEnlargedTileCluster(tileKey);
		} else {
				console.log('Move: Equipment Tiles');
				cluster = [tileKey];
		}
		moveLayer = 2;
	} else if (wallTiles) {
		console.log('Move: Wall Tiles')
		cluster = getContiguousWallTiles(tileKey);
		moveLayer = 1;
	} else if (floorTiles) { //this could be an else, doing else if so its easier to reason when we add arrows/paths.
		console.log('Move: Floor Tiles');
		cluster = getContiguousFloorTiles(tileKey);
		moveLayer = 0;
	}
	canvasState.currentLayer = moveLayer;
	for (const tileKey of cluster) {
		dragFeat.draggedTiles.set(tileKey, canvasState.layers[canvasState.currentLayer][tileKey]);
    }
}
*/


export function handleEnlargeTileAction(tileKey: string, event?: MouseEvent): void {
	let cluster: string[] = [];
	const rect = getCanvas().getBoundingClientRect();
	const clickX = event.clientX - rect.left;
	const clickY = event.clientY - rect.top;

	//Checking bounding box of the text.
	const ann = annotations.find(a => {
		const drawX = a.relX * rect.width;
		const drawY = a.relY * rect.height;
		return (
			a.width && a.height &&
			clickX >= drawX &&
			clickX <= drawX + a.width &&
			clickY <= drawY &&
			clickY >= drawY - a.height
		);
	});
	
	if(ann){
		const sizes = [16, 20, 24];
		let next = sizes.indexOf(ann.size) + 1;
		if(next >= sizes.length) next = 0;
		ann.size = sizes[next];
		draw();
		
		// Update crossout canvas if enlarge tool is active
		if (stateUpdate.currentTool === ToolMode.enlarge) {
			crossoutLayer(2); //equipment layer
		}
		
		return; // Return early - don't process as a tile
	}


	const prevLayer = canvasState.currentLayer;
	canvasState.currentLayer = 2; //switch to equipment layer
	stateUpdate.lastRightClickedTile = tileKey;
	const tileData = canvasState.layers[2][tileKey];
	if (!tileData) {
		console.log('Enlarge Else Tiles');
		cluster = [tileKey];
	} else if (tileData[0] === 'ghost') {
		console.log('Enlarge Ghost Tiles');
		const masterKey = tileData[1];
		cluster = getEnlargedTileCluster(masterKey);
	} else if (tileData[3] === 'master') {
		console.log('Enlarge Master Tiles');
		cluster = getEnlargedTileCluster(tileKey);
	}
	attachEnlargeTile();
	crossoutLayer(2);
	//restore layer(usecase: changing modes without clicking tileset)
	canvasState.currentLayer = prevLayer;
}

export function handleFillFloorAction(tileKey: string): void {
	const prevLayer = canvasState.currentLayer;
	canvasState.currentLayer = 0; //switch to ground
	stateUpdate.lastRightClickedTile = tileKey;
	fillFloor();
	canvasState.currentLayer = prevLayer; //restore
	draw(true);
}


/*  --- OLD CODE --- Move with questions, all, this layer etc...
export function handleMoveAction(tileKey: string): void {
	const prevLayer = canvasState.currentLayer;

	//topmost layer
	let layerIdx: number | null = null;
	for (let i = canvasState.layers.length - 1; i >= 0; i--) {
		if (canvasState.layers[i][tileKey]) {
			layerIdx = i;
			break;
		}
	}
	if (layerIdx === null) {
		alert('No tile found here to move.');
		return;
	}

	//switch to that layer
	canvasState.currentLayer = layerIdx;
	stateUpdate.lastRightClickedTile = tileKey;

	//this v all?
	const modeRaw = prompt("Move 'this' layer or 'all' layers? (enter this/all)", 'this');
	const mode = modeRaw?.toLowerCase();
	if (mode !== 'this' && mode !== 'all') {
		canvasState.currentLayer = prevLayer;
		return;
	}

	//direction
	const dirRaw = prompt('Direction? (up/down/left/right)', 'up');
	const dir = dirRaw?.toLowerCase();
	if (!dir || !['up', 'down', 'left', 'right'].includes(dir)) {
		canvasState.currentLayer = prevLayer;
		return;
	}

	//offset
	const offRaw = prompt('How many tiles?', '1');
	const offset = Math.max(1, parseInt(offRaw || '1', 10) || 1);

	//move
	if (mode === 'all') {
		moveAllLayers(dir as any, offset);
	} else {
		moveObject(dir as any, offset);
	}

	//done
	canvasState.currentLayer = prevLayer;
	draw();
}
*/