import { getCoordsAssetSelect } from '$lib/dom';
import { setLayer } from './features/layer';
import {
	canvasState,
	stateUpdate,
	setButtonActive,
	ToolMode,
	TILE_SIZE_UI_SELECTION,
	getSelectedTileInfo
} from '$lib/state';
import { clearCrossoutCanvas } from '$lib/features/crossoutCanvas';
import { customAlert } from '$lib/features/alert';
import { helpMessages } from '$lib/features/helpMessages';
import { draw } from './features/draw';
import { resetRecentTileSelection } from './stores/mouse';
import { allTilesets } from './tileset';
import { getCurrentTilesetIndex } from './state';

/**
 *
 * Attaches the tileset image to the canvas and initializes the tile layers.
 *
 *
 * @returns {Promise<void>}
 */
export async function attachTileSetImage(): Promise<void> {
	//DOM
	const tilesetImage = document.getElementById('tileset-source') as HTMLImageElement | null;
	const tileset_url = allTilesets[getCurrentTilesetIndex()]?.imageUrl ?? allTilesets[0].imageUrl; // use currently selected tileset
	// set image source and onload
	if (tilesetImage) {
		tilesetImage.src = tileset_url;
		tilesetImage.onload = () => {
			draw();
		};
	} else {
		console.warn(`ERROR :: tilesetImage not found at: ${tileset_url}`);
	}
}

function isGroundLayerSelected() {
	const tileInfo = getSelectedTileInfo(stateUpdate.selection);
	return tileInfo?.type === 'floor';
}

function isWallLayerSelected() {
	const tileInfo = getSelectedTileInfo(stateUpdate.selection);
	return tileInfo?.type === 'wall';
}

function switchActiveModeFromTileSelect() {
	// handle selection for tileset.
	let updateSelX = 0; // just an initialization of updateSelX variable.
	// the if statement below doesnt change anything, but it makes it clearer what the logic is.
	if (isWallLayerSelected()) {
		updateSelX = 0;
	} else if (isGroundLayerSelected()) {
		updateSelX = 5; // ground layer starts at x=5
	}

	// If a tile is selected, switch to draw mode ONLY if you are not in line mode.
	if (stateUpdate.currentTool !== ToolMode.line && stateUpdate.currentTool !== ToolMode.path) {
		if (stateUpdate.currentTool === ToolMode.enlarge) {
			clearCrossoutCanvas();
		} else if (stateUpdate.currentTool === ToolMode.erase) {
			stateUpdate.editMode = 'modify';
		} else if (stateUpdate.currentTool === ToolMode.fillfloor) {
			stateUpdate.featureMode = null;
		}

		stateUpdate.currentTool = ToolMode.draw;
		setButtonActive();
		//draw(); // TODO is this necessary?

		console.log('You selected a new tile, switched to draw mode :)');
		//console.log(stateUpdate);
	} else {
		console.log('current tool is line or path, not switching to draw mode');
		// if the current tool is line, we need to delete the lineStart position.
		resetRecentTileSelection();
	}
	stateUpdate.selection[0] = updateSelX;
}

function switchActiveLayerFromTileSelect() {
	const tileInfo = getSelectedTileInfo(stateUpdate.selection);
	if (!tileInfo) return;

	let targetLayer: number | null = null;
	if (tileInfo.type === 'wall') targetLayer = 1;
	else if (tileInfo.type === 'equipment') targetLayer = 2;
	else if (tileInfo.type === 'marker') targetLayer = 3;
	else if (tileInfo.type === 'floor') targetLayer = 0;

	if (targetLayer !== null && canvasState.currentLayer !== targetLayer) {
		stateUpdate.lastNonPersonnelLayer = canvasState.currentLayer;
		canvasState.currentLayer = targetLayer;
		console.log(`Switched to ${tileInfo.type} layer`);
	}
}

export function updateTileSelectUI() {
	const tilesetSelection = document.getElementById(
		'tileset-container_selection'
	) as HTMLDivElement | null;
	if (tilesetSelection) {
		console.log('Tile selected at:', stateUpdate.selection);
		let styleLeft = `${0}px`; // default left-most position for any other tiles
		if (isGroundLayerSelected()) {
			styleLeft = `${5 * TILE_SIZE_UI_SELECTION}px`;
		}
		// update tile selection ui
		tilesetSelection.style.top = `${stateUpdate.selection[1] * TILE_SIZE_UI_SELECTION}px`;
		tilesetSelection.style.left = styleLeft;
	}
}

function handleTileSelect(event: MouseEvent) {
	if (stateUpdate.helpMode) {
		customAlert(helpMessages.designAssets);
		event.stopPropagation(); // Prevent any further grid processing when in help mode
	} else if (stateUpdate.currentTool === ToolMode.path) {
		// customAlert(helpMessages.designAssets);
		console.log('handleTileSelect FUNC => In path mode, cannot select tile.');
		event.stopPropagation(); // Prevent any further grid processing when in help mode
	} else {
		console.log('Tile select event at:', event.clientX, event.clientY);
		stateUpdate.selection = getCoordsAssetSelect(event);

		//console.log(`handleTileSelect()\nfirstSelX ${firstSelX} :: firstSelY ${firstSelY}\n`)
		switchActiveModeFromTileSelect();
		switchActiveLayerFromTileSelect();
		updateTileSelectUI();
	}
}

/**
 * Attaches a mousedown event listener to the tileset container to handle tile selection.
 *
 * The function:
 *  1. Computes the grid coordinates of the click.
 *  2. Updates stateUpdate.selection with the coordinates from 1.
 *  3. Checks the layer the selected tile fits into.
 *
 * @returns {void}
 */
export function attachSelectTile(): void {
	const tilesetContainer = document.getElementById('tileset-source') as HTMLDivElement | null;
	tilesetContainer?.addEventListener('mousedown', (event: MouseEvent) => handleTileSelect(event));
}
