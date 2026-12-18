//layer structure
import { writable } from 'svelte/store';
import {
	basic_square,
	basic_L,
	basic_post,
	basic_mpuzzle,
	basic_fpuzzle,
	basic_trapezium
} from './presets';
import { resetRecentTileSelection } from './stores/mouse';
import { draw } from './features/draw';
import { defaultTileset, allTilesets } from './tileset';
import type { TileType, TileInfo } from './tileset';
import { paths, pathSegments } from './pathTypes';
import type { Line, Point, pathState } from './pathTypes';
import { drawArrow, drawPathLines } from './features/pathCreation';
import { annotations, type Annotation } from '$lib/features/annotations';

/** Reactive so UI (e.g. Save & Share) updates when entering/leaving demo via client nav. */
export const demoMode = writable(false);
export function setDemoMode(active: boolean) {
	demoMode.set(active);
}
export function isDemoMode(): boolean {
	let value = false;
	demoMode.subscribe((v) => (value = v))();
	return value;
}

export type TileData =
	| [number, number, number?, number?] // [x,y,size?,tilesetIndex?]
	| ['ghost', string]
	| [number, number, number, 'master', number?]; // [x,y,size?, 'master', tilesetIndex?]
export type Layer = Record<string, TileData>; //maps all the grid cell keys (x-y format)
export const notesVisible = writable(true);

export let tempLayer: Layer[] = [{}, {}, {}, {}]; // temporary storage
export let tempPaths: Map<number, pathState> = new Map(); // temporary storage for paths
export function resetTempLayer() {
	tempLayer = [{}, {}, {}, {}];
}
//Writable value for layer visibility. visibility[4] is annotations.
export const globalVisibility = writable<boolean[]>([true, true, true, true, true])

// Helper functions for tileset object in tileset.ts
export function getSelectedTileInfo(selection: [number, number]): TileInfo | undefined {
	// Use the currently selected tileset so changing tilesets immediately affects selection
	const tileset = allTilesets[getCurrentTilesetIndex()] ?? allTilesets[0];
	return tileset.tiles.find((t) => t.x === selection[0] && t.y === selection[1]);
}

export function getSelectedTileType(): TileType | undefined {
	const info = getSelectedTileInfo(stateUpdate.selection);
	return info?.type;
}
export const currentTilesetIndex = writable(0);

export function getCurrentTilesetIndex(): number {
	let value: number;
	currentTilesetIndex.subscribe((v) => (value = v))(); // Immediately unsubscribe
	return value!;
}
// Helper function to extract tilesetIndex from TileData
export function getTilesetIndex(tile: TileData): number {
	if (tile[0] === 'ghost') return 0;
	if (typeof tile[tile.length - 1] === 'number') {
		return tile[tile.length - 1] as number;
	}
	return 0; // fallback to default tileset
}

// 0.5 (24px), 1.0 (32px), 1.5 (40px), 2.0 (48px)
export const TILE_SIZE_DEFAULT = 32;
export let TILE_SIZE = TILE_SIZE_DEFAULT; // originally developed at 32px
export function updateTileSizeDiagramScale(newDiagramScale: number) {
	const BASE_SCALE = 1.0;
	const BASE_TILE_SIZE = TILE_SIZE_DEFAULT;
	const SIZE_PER_HALF_STEP = 4;
	const MAX_SCALE = 2.0;

	const clampedScale = Math.min(newDiagramScale, MAX_SCALE);

	// the number of 0.5 steps away from base
	const stepsFromBase = (clampedScale - BASE_SCALE) / 0.5;

	TILE_SIZE = BASE_TILE_SIZE + stepsFromBase * SIZE_PER_HALF_STEP;
	draw();
	drawPathLines();
	drawArrow();
}
export function updateTileSizeZoom(newZoom: number) {
	TILE_SIZE = TILE_SIZE_DEFAULT * (newZoom / 100);
	draw();
	drawPathLines();
	drawArrow();
}

export const TILE_SIZE_UI_SELECTION = 32; // UI select is 32px box
export const maxColRow = 180;
export const COLS = maxColRow;
export const ROWS = maxColRow;
export const ToolMode = {
  draw: "draw",
  line: "line",
  clickPath: "clickPath",
  anchorPath: "anchorPath",
  pathGoogleSlide: "pathGoogleSlide",
  freehandPath: "freehandPath",
  erase: "erase",
  move: "move",
  enlarge: "enlarge",
  fillfloor: "fillfloor",
  help: "help",
  annotate: "annotate"
} as const;

export type ToolMode = (typeof ToolMode)[keyof typeof ToolMode];
export const toolModes: ToolMode[] = Object.values(ToolMode);
export const googleSlidesPathActive = writable(false);
export const anchorPathActive = writable(false);
export const freehandPathActive = writable(false);

/**
 *  - currentLayer: index of the active drawing layer
 *  - layers: an array of layers, each mapping grid keys to tile data
 *  - lineStart: the starting coordinate for auto-line
 * -  paths: map of path IDs and paths
 * - pathSegments: array of all line segments for path drawing
 */
export const canvasState: {
	currentLayer: number;
	layers: Layer[];
	lineStart: [number, number] | null;
	paths: Map<number, pathState>;
	pathSegments: Array<Line>;
	pointToPath: Map<string, number>;
} = {
	currentLayer: 0,
	layers: [{}, {}, {}, {}],
	lineStart: null,
	paths: paths,
	pathSegments: pathSegments,
	pointToPath: new Map<string, number>()
};

export async function defaultCanvasState() {
	await resetCanvasState();
	canvasState.layers = [{}, {}, {}, {}];
	canvasState.paths = new Map<number, pathState>();
	canvasState.pathSegments = [];
	canvasState.pointToPath = new Map<string, number>();
}

export async function resetCanvasState() {
	canvasState.currentLayer = 0;
	canvasState.paths.clear();
	canvasState.pathSegments = [];
	canvasState.pointToPath.clear();
	resetRecentTileSelection();
}

/**
 * Additional helpful objects
 *  - lastNonPersonnelLayer: the last layer before switching to Personnel
 *  - currentTool: current drawing tool ("draw" or "line")
 *  - selection: selected tile from the tileset
 *  - exteriorWallMode: to treat exterior walls differently in resize feature
 *  - selectedWallCluster: holds an array of tile keys for the current selected cluster
 *  - currentClusterOrientations: store orientationSet from BFS (resize feature)
 *  - lastRightClickedTile: track the last right-clicked tile *FILL THE FLOOR FEATURE*
 *  - isMouseDown: is the mouse currently pressed?
 *  - lineClicked: the coordinates where a line was clicked (auto-line)
 *  - editMode: modify aka draw vs delete mode - user can switch between these two
 */
export const stateUpdate: {
	lastNonPersonnelLayer: number;
	currentTool: ToolMode;
	selection: [number, number];
	exteriorWallMode: boolean;
	selectedWallCluster: string[];
	currentClusterOrientations: Set<string> | null;
	lastRightClickedTile: string | null;
	isMouseDown: boolean;
	lineClicked: [number, number];
	editMode: 'modify' | 'delete';
	helpMode: boolean;
	featureMode: 'move' | 'enlargeTile' | 'fillFloor' | null; // TODO remove
	showGrid: boolean;
} = {
	lastNonPersonnelLayer: canvasState.currentLayer,
	currentTool: ToolMode.draw,
	selection: [0, 0],
	exteriorWallMode: false,
	selectedWallCluster: [],
	currentClusterOrientations: null,
	lastRightClickedTile: null,
	isMouseDown: false,
	lineClicked: [0, 0],
	editMode: 'modify',
	helpMode: false,
	featureMode: null,
	showGrid: true
};

/* DRAGGING FEATURE */
export const dragFeat: {
	isDragging: boolean;
	isDrawing: boolean;
	draggedTiles: Map<string, TileData>;
	startDragCoords: { x: number; y: number } | null;
	isErasing: boolean;
	isDeleteDragging: boolean;
} = {
	isDragging: false,
	isDrawing: false,
	draggedTiles: new Map<string, TileData>(),
	startDragCoords: null,
	isErasing: false,
	isDeleteDragging: false
};

/* PATH DRAGGING FEATURE */
export const pathDraggingFeat: {
	isDragging: boolean;
	isDrawing: boolean;
	pathDragCoords: { x: number; y: number } | null;
	isErasing: boolean;
	isDeleteDragging: boolean;
	selectedPath: Array<Line> | null;
} = {
	isDragging: false,
	isDrawing: false,
	pathDragCoords: null,
	isErasing: false,
	isDeleteDragging: false,
	selectedPath: null
};

// Dragging feature for annotations.
export const dragAnnotation: {
	isDragging: boolean;
	active: Annotation | null;
	offsetX: number;
	offsetY: number;
} = {
	isDragging: false,
	active: null,
	offsetX: 0,
	offsetY: 0
};

/*
 * ==============================================
 *                  PRESETS
 * ==============================================
 */
export type Preset = {
	id: string;
	label: string;
	layer: Layer[];
};
//BASIC SHAPES HERE:
export const presets: Preset[] = [
	{ id: 'default_design', label: 'New Blank Design', layer: [{}, {}, {}, {}] },
	{ id: 'basic_square', label: 'Square', layer: basic_square },
	{ id: 'basic_L', label: 'L shape', layer: basic_L },
	{ id: 'basic_postit', label: 'Post it', layer: basic_post },
	{ id: 'basic_mpuzzle', label: 'Puzzle Male', layer: basic_mpuzzle },
	{ id: 'basic_fpuzzle', label: 'Puzzle Female', layer: basic_fpuzzle },
	{ id: 'basic_trapezium', label: 'Trapezium', layer: basic_trapezium }
];
export function getPresetById(id: string): Layer[] {
	const preset = presets.find((p) => p.id === id);
	if (!preset) {
		throw new Error(`Preset not found for id: ${id}`);
	}
	return preset.layer;
}

/*
 *
 * Determine orientation of the cluster
 *
 */
//ORIENTATION
const VERTICAL_TILES = new Set([
	'0-0', //Exterior Wall
	'0-5', //Interior Wall (vert)
	'0-7', //Closed Door (vert)
	'0-9' //Windows (vert)
]);

const HORIZONTAL_TILES = new Set([
	'0-0', //Exterior Wall
	'0-6', //Interior Wall (horz)
	'0-8', //Closed Door (horz)
	'0-10' //Windows (horz)
]);

const DIAGONAL_TILES = new Set([
	'0-1', //Diagonal
	'0-2', //Diagonal
	'0-3', //Diagonal
	'0-4' //Diagonal
]);

/**
 * Result of detecting line orientation.
 */
interface LineOrientationResult {
	orientation: 'horizontal' | 'vertical' | 'diagonal';
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
	lineX?: number; // Only for vertical lines
	lineY?: number; // Only for horizontal lines
}

/**
 * Data structure for a shape used in diagonal replication.
 */
interface ShapeData {
	dx: number;
	dy: number;
	tileX: number | 'ghost';
	tileY: number | string;
}

/**
 * Structure holding extracted shape information.
 */
interface ExtractedShape {
	shapeData: ShapeData[];
	refX: number;
	refY: number;
}

/**
 * Determines the line orientation.
 *
 * It calculates the min and max X and Y coordinates and then:
 *  - Returns "diagonal" -> width = height,
 *  - Returns "horizontal" -> all tiles == the same Y,
 *  - Returns "vertical" -> all tiles == the same X,
 *  - Otherwise: "diagonal."
 *
 * @param {string[]} tileKeysArray - Array of tile keys ("x-y").
 * @returns {LineOrientationResult | null} The orientation result or null if the array is empty.
 */
export function detectLineOrientation(tileKeysArray: string[]): LineOrientationResult | null {
	if (!tileKeysArray || tileKeysArray.length === 0) return null;

	const xs = tileKeysArray.map((k) => parseInt(k.split('-')[0], 10));
	const ys = tileKeysArray.map((k) => parseInt(k.split('-')[1], 10));

	const minX = Math.min(...xs);
	const maxX = Math.max(...xs);
	const minY = Math.min(...ys);
	const maxY = Math.max(...ys);

	// Perfect diagonal check
	if (maxX - minX === maxY - minY) return { orientation: 'diagonal', minX, maxX, minY, maxY };
	// Horizontal => same Y
	if (minY === maxY) return { orientation: 'horizontal', lineY: minY, minX, maxX, minY, maxY };
	// Vertical => same X
	if (minX === maxX) return { orientation: 'vertical', lineX: minX, minX, maxX, minY, maxY };
	//default to diagonal
	return { orientation: 'diagonal', minX, maxX, minY, maxY };
}

/**
 * Extracts shape data from a cluster of tile keys for diagonal replication.
 *
 * Computes the relative positions (dx, dy) of each tile with respect to the top-leftmost tile.
 * This is used to replicate the shape diagonally.
 *
 * @param {string[]} clusterKeys - Array of tile keys in the cluster.
 * @returns {ExtractedShape} The shape data and reference coordinates.
 */
export function extractShapeData(clusterKeys: string[]): ExtractedShape {
	//check if input is valid
	if (!Array.isArray(clusterKeys) || clusterKeys.length === 0)
		return { shapeData: [], refX: 0, refY: 0 };

	let minX: number = Infinity,
		minY: number = Infinity;

	for (const key of clusterKeys) {
		const [cx, cy] = key.split('-').map(Number); //x-y from the key
		if (cx < minX) minX = cx;
		if (cy < minY) minY = cy;
	}

	const shapeData = [];
	for (const key of clusterKeys) {
		const [cx, cy] = key.split('-').map(Number);
		if (!canvasState.layers[1][key]) continue;

		const [tileSheetX, tileSheetY] = canvasState.layers[1][key];
		shapeData.push({
			dx: cx - minX,
			dy: cy - minY,
			tileX: tileSheetX,
			tileY: tileSheetY
		});
	}

	return {
		shapeData,
		refX: minX,
		refY: minY
	};
}

/**
 *
 *  Determines the set of possible orientations for a wall cluster.
 *
 *
 * @param {string[]} cluster - Array of tile keys in the wall cluster.
 * @returns {Set<"vertical" | "horizontal" | "diagonal" | "not-resizable">} The set of possible orientations.
 */
export function getOrientationSetForCluster(
	cluster: string[]
): Set<'vertical' | 'horizontal' | 'diagonal' | 'not-resizable'> {
	const orientationSet = new Set<'vertical' | 'horizontal' | 'diagonal' | 'not-resizable'>();

	for (const tileKey of cluster) {
		const tileData = canvasState.layers[1][tileKey];
		if (!tileData) continue;
		const [tsX, tsY]: [number, number] = tileData as [number, number];
		const tileKeyStr: string = `${tsX}-${tsY}`;

		if (VERTICAL_TILES.has(tileKeyStr)) orientationSet.add('vertical');
		else if (HORIZONTAL_TILES.has(tileKeyStr)) orientationSet.add('horizontal');
		else if (DIAGONAL_TILES.has(tileKeyStr)) orientationSet.add('diagonal');
		//the tile doesn’t match vertical/horizontal/diagonal sets
		else orientationSet.add('not-resizable');
	}
	return orientationSet;
}

/**
 * BFS to find all contiguous floor tiles.
 *
 * Checks all 8 directions.
 *
 * @param {string} startKey - The starting tile key ("x-y").
 * @returns {string[]} The contiguous region.
 */
export function getContiguousFloorTiles(startKey: string): string[] {
	const queue: string[] = [startKey];
	const visited: Set<string> = new Set([startKey]);

	while (queue.length > 0) {
		const currentKey = queue.shift() as string;
		const [x, y] = currentKey.split('-').map(Number);

		//8 directions
		const neighbors = [
			[x + 1, y],
			[x - 1, y],
			[x, y + 1],
			[x, y - 1],
			[x + 1, y + 1],
			[x - 1, y - 1],
			[x + 1, y - 1],
			[x - 1, y + 1]
		];

		for (let [nx, ny] of neighbors) {
			const neighborKey = `${nx}-${ny}`;
			if (canvasState.layers[0][neighborKey] && !visited.has(neighborKey)) {
				visited.add(neighborKey);
				queue.push(neighborKey);
			}
		}
	}

	return Array.from(visited); //array of tile keys
}

/**
 * BFS to find all contiguous tiles. FOR ANYTHING BUT EXTERIOR WALLS.
 *
 * Checks all 8 directions.
 *
 * @param {string} startKey - The starting tile key ("x-y").
 * @returns {string[]} The contiguous region.
 */
export function getContiguousWallTiles(startKey: string): string[] {
	const queue: string[] = [startKey];
	const visited: Set<string> = new Set([startKey]);

	while (queue.length > 0) {
		const currentKey = queue.shift() as string;
		const [x, y] = currentKey.split('-').map(Number);

		//8 directions
		const neighbors = [
			[x + 1, y],
			[x - 1, y],
			[x, y + 1],
			[x, y - 1],
			[x + 1, y + 1],
			[x - 1, y - 1],
			[x + 1, y - 1],
			[x - 1, y + 1]
		];

		for (let [nx, ny] of neighbors) {
			const neighborKey = `${nx}-${ny}`;
			if (canvasState.layers[1][neighborKey] && !visited.has(neighborKey)) {
				visited.add(neighborKey);
				queue.push(neighborKey);
			}
		}
	}
	return Array.from(visited); //array of tile keys
}

/**
 * BFS to find all contiguous tiles. FOR EXTERIOR WALLS.
 *
 * Checks all 8 directions.
 *
 * @param {string} startKey - The starting tile key ("x-y").
 * @returns {string[]} The contiguous region.
 */
export function getContiguousExteriorWalls(startKey: string): string[] {
	const queue: string[] = [startKey];
	const visited: Set<string> = new Set([startKey]);

	while (queue.length > 0) {
		const currentKey = queue.shift() as string;
		const [x, y] = currentKey.split('-').map(Number);

		//Up/down/left/right
		const neighbors = [
			[x + 1, y],
			[x - 1, y],
			[x, y + 1],
			[x, y - 1],
			[x + 1, y + 1],
			[x - 1, y - 1],
			[x + 1, y - 1],
			[x - 1, y + 1]
		];

		for (let [nx, ny] of neighbors) {
			const nKey = `${nx}-${ny}`;
			//walls layer check
			if (!canvasState.layers[1][nKey]) continue;
			//exterior tile check
			const [tsX, tsY] = canvasState.layers[1][nKey];
			if (tsX === 0 && tsY === 0 && !visited.has(nKey)) {
				visited.add(nKey);
				queue.push(nKey);
			}
		}
	}
	return Array.from(visited);
}

/**
 *
 * Based on mouse position
 *
 */
export function getActiveLayerMouseHoverWithIndex(
	coord: string
): { index: number; layer: Layer } | null {
	let layer: Layer;
	for (let i = canvasState.layers.length - 1; i >= 0; i--) {
		layer = canvasState.layers[i];
		if (Object.prototype.hasOwnProperty.call(layer, coord)) {
			return { index: i, layer };
		}
	}
	return null;
}

/**
 * BFS to find all contiguous tiles. FOR ANYTHING BUT EXTERIOR WALLS.
 *
 * Checks all 8 directions.
 *
 * @param {string} startKey  - The starting tile key ("x-y").
 * @param {number} layer - The layer index to search in.
 * @returns {string[]} The contiguous region.
 */
export function getContiguousTiles(startKey: string, layer: number): string[] {
	const queue: string[] = [startKey];
	const visited = new Set<string>([startKey]);
	const layerMap = canvasState.layers[layer];
	let i = 0;

	while (i < queue.length) {
		const currentKey = queue[i++];
		const [x, y] = currentKey.split('-').map(Number);

		const neighbors = [
			[x + 1, y],
			[x - 1, y],
			[x, y + 1],
			[x, y - 1],
			[x + 1, y + 1],
			[x - 1, y - 1],
			[x + 1, y - 1],
			[x - 1, y + 1]
		];

		for (let [nx, ny] of neighbors) {
			const neighborKey = `${nx}-${ny}`;
			if (layerMap[neighborKey] && !visited.has(neighborKey)) {
				visited.add(neighborKey);
				queue.push(neighborKey);
			}
		}
	}
	return Array.from(visited);
}

/* placed this into svelte
function updateCursor() {
	if (stateUpdate.currentTool === ToolMode.help) {
		document.body.classList.add('help-mode');
	} else {
		document.body.classList.remove('help-mode');
	}
}
*/

export function setButtonActive(className = 'active') {
	const activeId = `${stateUpdate.currentTool}-button`;
	toolModes.forEach((id) => {
		const btnId = `${id}-button`;
		const btn = document.getElementById(btnId) as HTMLButtonElement | null;
		if (btn) {
			if (btnId === activeId) {
				btn.classList.add(className);
			} else {
				btn.classList.remove(className);
			}
		}
	});
	//updateCursor();
}
/* Returns a JSON formatted string with all of the information
 * needed to represent a map. This is used by both the backend
 * and the PDF generation.
 * Annotations are stored as an array so setMapRepresentation can restore them.
 */
export function getMapRepresentation(): string {
	return JSON.stringify({
		layers: JSON.stringify(canvasState.layers, null, 2),
		paths: JSON.stringify(Array.from(canvasState.paths.entries()), null, 2),
		pathSegments: JSON.stringify(canvasState.pathSegments, null, 2),
		pointToPath: JSON.stringify(Array.from(canvasState.pointToPath.entries()), null, 2),
		annotations
	});
}

/*
 * Updates all of the metadata for a map given a JSON formatted string
 * This is also used by both the backend and the PDF generation.
 */
export function setMapRepresentation(representation: string) {
	const json = JSON.parse(representation);

	// Support both the legacy serializer (stringified fields) and the newer
	// backend payload shape where `layers` is already an array.
	const rawLayers = Array.isArray(json) ? json : json.layers;
	if (rawLayers === null || rawLayers === undefined) {
		throw "Couldn't save map representation data: layers was corrupted";
	}

	const parsedLayers =
		typeof rawLayers === 'string' ? JSON.parse(rawLayers) : rawLayers;

	if (!Array.isArray(parsedLayers)) {
		throw "Couldn't save map representation data: layers was corrupted";
	}

	canvasState.layers = [0, 1, 2, 3].map((idx) => {
		const layer = parsedLayers[idx];
		return layer && typeof layer === 'object' && !Array.isArray(layer) ? layer : {};
	});

	annotations.length = 0;
	if (Array.isArray(json?.annotations)) {
		annotations.push(
			...json.annotations
				.filter((annotation: unknown) => {
					return !!annotation && typeof (annotation as Annotation).text === 'string';
				})
				.map((annotation: any) => ({
					text: annotation.text,
					relX: Number(annotation.relX) || 0,
					relY: Number(annotation.relY) || 0,
					size: typeof annotation.size === 'number' ? annotation.size : undefined
				}))
		);
	}

	if (json.paths && json.pathSegments && json.pointToPath) {
		const pathsArray =
			typeof json.paths === 'string' ? JSON.parse(json.paths) : json.paths;
		const pathSegments =
			typeof json.pathSegments === 'string'
				? JSON.parse(json.pathSegments)
				: json.pathSegments;
		const pointToPath =
			typeof json.pointToPath === 'string'
				? JSON.parse(json.pointToPath)
				: json.pointToPath;

		canvasState.paths = new Map<number, pathState>(pathsArray);
		canvasState.pathSegments = pathSegments;
		canvasState.pointToPath = new Map<string, number>(pointToPath);
	} else {
		canvasState.paths = new Map<number, pathState>();
		canvasState.pathSegments = [];
		canvasState.pointToPath = new Map<string, number>();
	}
}
