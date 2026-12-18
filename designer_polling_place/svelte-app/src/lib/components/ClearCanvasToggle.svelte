<script lang="ts">
	import { canvasState, stateUpdate } from '$lib/state';
	import { draw } from '$lib/features/draw';
	import { pushUndoState } from '$lib/features/undoRedo';
	import { customAlert } from '$lib/features/alert';
	import { helpMessages } from '$lib/features/helpMessages';
	import { clearCrossoutCanvas, crossoutLayer } from '$lib/features/crossoutCanvas';
	import { resetRecentTileSelection } from '$lib/stores/mouse';
	import {
		setPrevLine,
		drawPathLines,
		drawArrow,
		setAnchorPoint,
		setAnchorPointFlag
	} from '$lib/features/pathCreation';
	import { getPathCanvas } from '$lib/dom';
	import { annotations } from '$lib/features/annotations';

	function clearCanvas(): void {
		console.log('clearing canvas');

		if (stateUpdate.helpMode) {
			customAlert(helpMessages.clear);
			return;
		}
		pushUndoState(); // Save the current state before clearing in case of undo

		// Clear crossout canvas first, before clearing annotations
		clearCrossoutCanvas();

		for (let i = 0; i < canvasState.layers.length; i++) {
			for (const tileKey in canvasState.layers[i]) delete canvasState.layers[i][tileKey];
		}
		// Remove paths and path segments if they exist and call drawPathLines to update the canvas
		if (canvasState.paths && canvasState.pathSegments && canvasState.pointToPath) {
			if (document.querySelector('.canvas-button')) {
				if (document.querySelector('.canvas-button')) {
					const btn = document.querySelector('.canvas-button') as HTMLButtonElement;
					btn.remove();
					setAnchorPoint(null);
					setAnchorPointFlag(false);
					setPrevLine(null);
				}
			}
			setPrevLine(null);
			canvasState.paths.clear();
			canvasState.pathSegments = [];
			canvasState.pointToPath.clear();
			drawPathLines(true);
			drawArrow(true);
		}
		resetRecentTileSelection();

		annotations.length = 0;
		draw(true);

		// Redraw crossout if in enlarge mode
		if (stateUpdate.currentTool === 'enlarge') {
			console.log('clearing lines');
			crossoutLayer(2); //equipment layer
		}
		draw(true);
	}
</script>

<!-- Button to clear the canvas -->
<button class="grey-button btn-font" on:click={clearCanvas}>
	<i class="fa-solid fa-rotate"></i> Clear
</button>
