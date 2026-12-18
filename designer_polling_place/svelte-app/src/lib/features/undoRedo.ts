import { canvasState, stateUpdate } from '$lib/state';
import { pointToPath, type Line, type pathState } from '$lib/pathTypes';
import { drawArrow, drawPathLines } from './pathCreation';
import { draw } from '$lib/features/draw';
import { customAlert } from './alert';
import { helpMessages } from './helpMessages';
import type { Annotation } from '$lib/features/annotations';
import { annotations } from '$lib/features/annotations';
import { crossoutLayer } from './crossoutCanvas';
import { ToolMode } from '$lib/state';

interface Snapshot {
	layers: typeof canvasState.layers;
	paths: Map<number, pathState>;
	pathSegments: Array<Line>;
	pointToPath: Map<string, number>;
	annotations: Annotation[];
}

//holds snapshots of canvasState.layers, paths, pathSegments
let undoStack: Snapshot[] = [];
let redoStack: Snapshot[] = [];

/**
 * Saves a snapshot of the current state
 *
 * CALL IT BEFORE MAKING ANY STATE-CHANGING
 *
 * @returns {void}
 */
export function pushUndoState(): void {
	const pathSnapshot = new Map<number, pathState>();

	// Deep clone paths because JSON.parse(JSON.stringify()) does not work with Maps
	for (const [key, pathState] of canvasState.paths.entries()) {
		const startKeyClone = pathState.startKey;
		const endKeyClone = pathState.endKey;
		const clonedLines = pathState.lines.map((line) => ({
			startPt: { x: line.startPt.x, y: line.startPt.y },
			bendPt: line.bendPt ? { x: line.bendPt.x, y: line.bendPt.y } : null,
			endPt: { x: line.endPt.x, y: line.endPt.y }
		}));
		const clonedPathState: pathState = {
			lines: clonedLines,
			startKey: startKeyClone,
			endKey: endKeyClone
		};
		pathSnapshot.set(key, clonedPathState);
	}

	const pointToPathSnapshot = new Map<string, number>();

	// Deep clone paths because JSON.parse(JSON.stringify()) does not work with Maps
	for (const [key, pathId] of canvasState.pointToPath.entries()) {
		pointToPathSnapshot.set(key, pathId);
	}
	const snapshot = {
		layers: JSON.parse(JSON.stringify(canvasState.layers)),
		paths: pathSnapshot,
		pathSegments: JSON.parse(JSON.stringify(canvasState.pathSegments)),
		pointToPath: pointToPathSnapshot,
		annotations: JSON.parse(JSON.stringify(annotations))
	};
	console.log('Pushing snapshot:', snapshot);
	undoStack.push(snapshot);
	redoStack = [];
	return;
}

/**
 * Restores the last saved state from the undo stack.
 *
 * @returns {void}
 */
export function undo(): void {
	if (stateUpdate.helpMode) {
		customAlert(helpMessages.undo);
		return;
	}
	if (undoStack.length === 0) {
		console.log('Undo stack empty');
		return;
	}
	// Deep clone paths because JSON.parse(JSON.stringify()) does not work with Maps
	const pathSnapshot = new Map<number, pathState>();

	for (const [key, pathState] of canvasState.paths.entries()) {
		const startKeyClone = pathState.startKey;
		const endKeyClone = pathState.endKey;
		const clonedLines = pathState.lines.map((line) => ({
			startPt: { x: line.startPt.x, y: line.startPt.y },
			bendPt: line.bendPt ? { x: line.bendPt.x, y: line.bendPt.y } : null,
			endPt: { x: line.endPt.x, y: line.endPt.y }
		}));
		const clonedPathState: pathState = {
			lines: clonedLines,
			startKey: startKeyClone,
			endKey: endKeyClone
		};
		pathSnapshot.set(key, clonedPathState);
	}
	const pointToPathSnapshot = new Map<string, number>();

	// Deep clone paths because JSON.parse(JSON.stringify()) does not work with Maps
	for (const [key, pathId] of canvasState.pointToPath.entries()) {
		pointToPathSnapshot.set(key, pathId);
	}
	const currentSnapshot = {
		layers: JSON.parse(JSON.stringify(canvasState.layers)),
		paths: pathSnapshot,
		pathSegments: JSON.parse(JSON.stringify(canvasState.pathSegments)),
		pointToPath: pointToPathSnapshot,
		annotations: JSON.parse(JSON.stringify(annotations))
	};
	redoStack.push(currentSnapshot);
	const snapshot = undoStack.pop()!;
	//console.log("Undo snapshot:", snapshot);
	canvasState.layers = snapshot.layers;
	annotations.length = 0;
    annotations.push(...snapshot.annotations);
	canvasState.paths.clear();
	for (const [key, value] of snapshot.paths) {
		canvasState.paths.set(key, value);
	}
	canvasState.pathSegments = snapshot.pathSegments;
	canvasState.pointToPath = snapshot.pointToPath;

	draw(true);
	drawPathLines(true);
	drawArrow(true);

	// Update crossout canvas if enlarge tool is active
    if (stateUpdate.currentTool === ToolMode.enlarge) {
        crossoutLayer(2); //equipment layer
    }
}

/**
 * Restores the last undone state from the redo stack.
 *
 * @returns {void}
 */
export function redo(): void {
	if (stateUpdate.helpMode) {
		customAlert(helpMessages.redo);
		return;
	}
	if (redoStack.length === 0) return;
	// Deep clone paths because JSON.parse(JSON.stringify()) does not work with Maps
	const pathSnapshot = new Map<number, pathState>();

	for (const [key, pathState] of canvasState.paths.entries()) {
		const startKeyClone = pathState.startKey;
		const endKeyClone = pathState.endKey;
		const clonedLines = pathState.lines.map((line) => ({
			startPt: { x: line.startPt.x, y: line.startPt.y },
			bendPt: line.bendPt ? { x: line.bendPt.x, y: line.bendPt.y } : null,
			endPt: { x: line.endPt.x, y: line.endPt.y }
		}));
		const clonedPathState: pathState = {
			lines: clonedLines,
			startKey: startKeyClone,
			endKey: endKeyClone
		};
		pathSnapshot.set(key, clonedPathState);
	}
	const pointToPathSnapshot = new Map<string, number>();

	// Deep clone paths because JSON.parse(JSON.stringify()) does not work with Maps
	for (const [key, pathId] of canvasState.pointToPath.entries()) {
		pointToPathSnapshot.set(key, pathId);
	}
	const currentSnapshot = {
		layers: JSON.parse(JSON.stringify(canvasState.layers)),
		paths: pathSnapshot,
		pathSegments: JSON.parse(JSON.stringify(canvasState.pathSegments)),
		pointToPath: pointToPathSnapshot,
		annotations: JSON.parse(JSON.stringify(annotations))
	};
	undoStack.push(currentSnapshot);
	const snapshot = redoStack.pop()!;
	canvasState.layers = snapshot.layers;
	annotations.length = 0;
    annotations.push(...snapshot.annotations);
	canvasState.paths.clear();
	for (const [key, value] of snapshot.paths) {
		canvasState.paths.set(key, value);
	}
	canvasState.pathSegments = snapshot.pathSegments;
	canvasState.pointToPath = snapshot.pointToPath;
	draw(true);
	drawPathLines(true);
	drawArrow(true);
	
	// Update crossout canvas if enlarge tool is active
    if (stateUpdate.currentTool === ToolMode.enlarge) {
        crossoutLayer(2); //equipment layer
    }
}
