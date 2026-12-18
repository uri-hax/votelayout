<script lang="ts">
	import { clearAlert, customAlert } from '$lib/features/alert';
	import { draw } from '$lib/features/draw';
	import { helpMessages } from '$lib/features/helpMessages';
	import {
		COLS,
		ROWS,
		TILE_SIZE,
		setButtonActive,
		stateUpdate,
		ToolMode,
		googleSlidesPathActive,
		freehandPathActive,
		anchorPathActive
	} from '$lib/state';
	import { clearCrossoutCanvas, crossoutLayer } from '$lib/features/crossoutCanvas';
	import { toasts, ToastType } from '$lib/stores/toast';
	import { canvasMouseActive, resetRecentTileSelection } from '$lib/stores/mouse';
	import {
		attachMouseListeners,
		attachMouseListenersForPath
	} from '$lib/features/canvasInteraction';
	import { getCanvas, getPathCanvas } from '$lib/dom';
	import { setAnchorPoint, setPrevLine, setAnchorPointFlag } from '$lib/features/pathCreation';
	import { annotationInput } from '$lib/stores/annotationInput';
	import { get } from 'svelte/store';

	let prevTool: ToolMode = ToolMode.draw;

	function checkModeKeys(e: KeyboardEvent) {
		const active = document.activeElement;
		if (
			active &&
			(active.tagName === 'INPUT' ||
				active.tagName === 'TEXTAREA' ||
				(active as HTMLElement).isContentEditable)
		) {
			return; // don't handle if typing in an input field ;)
		}
		switch (e.key) {
			case 'd':
				selectMode(ToolMode.draw);
				break;

			case 'w':
				selectMode(ToolMode.line);
				break;

			case 'p':
				selectMode(ToolMode.clickPath);
				break;
			case 'g':
				selectMode(ToolMode.pathGoogleSlide);
				break;
			case 'a':
				selectMode(ToolMode.anchorPath);
				break;
			case 'f':
				selectMode(ToolMode.freehandPath);
				break;
			case 'e':
				selectMode(ToolMode.erase);
				break;

			case 'm':
				selectMode(ToolMode.move);
				break;

			case 'g':
				selectMode(ToolMode.enlarge);
				break;

			case 'f':
				selectMode(ToolMode.fillfloor);
				break;

			case 'a':
				selectMode(ToolMode.annotate);
				break;

			case 'h':
				toggleHelp();
				break;
		}
	}

	//modify
	function selectModify(): void {
		stateUpdate.editMode = 'modify';
		console.log(`Mode.svelte selectModify()`);
		//reset cursor
		const canvas = document.getElementById('canvas');
		if (canvas) {
			canvas.style.cursor = 'default';
		}
	}

	// erase
	function selectErase(): void {
		if (stateUpdate.helpMode) {
			customAlert(helpMessages.deletemode);
			return;
		}
		resetRecentTileSelection();
		console.log(`Mode.svelte selectErase()`);
		draw();

		stateUpdate.editMode = 'delete';
		//Change the cursor to a trashcan icon.
		/*
    const canvas = document.getElementById("canvas");
    if(canvas) {
      canvas.style.cursor = "url('/eraser-solid.png'), auto";
    }
    */
		console.log('Switched to Erase mode');
	}

	// help mode
	const toggleHelp = (): void => {
		if (stateUpdate.helpMode) {
			// toggle help mode
			toasts.addToast('Help mode deactivated', ToastType.WARNING);
			stateUpdate.helpMode = false;
			stateUpdate.currentTool = prevTool;
			if (stateUpdate.currentTool === ToolMode.enlarge) {
				crossoutLayer(2);
			}
			document.body.style.cursor = 'default';
			clearAlert();
		} else {
			// toggle help mode on
			toasts.addToast('Help mode activated', ToastType.SUCCESS);
			stateUpdate.helpMode = true;
			prevTool = stateUpdate.currentTool;
			stateUpdate.currentTool = ToolMode.help;
			document.body.style.cursor = 'help'; // Change cursor to help icon
		}
		setButtonActive();
		selectMode(stateUpdate.currentTool);
	};
	function enableGoogleSlidesPath() {
		googleSlidesPathActive.set(true);
	}
	function disableGoogleSlidesPath() {
		googleSlidesPathActive.set(false);
	}
	function enableFreehandPath() {
		freehandPathActive.set(true);
	}
	function disableFreehandPath() {
		freehandPathActive.set(false);
	}
	function enableAnchorPath() {
		anchorPathActive.set(true);
	}
	export function selectMode(mode: ToolMode): void {
		let canvas = getCanvas();
		let pathCanvas = getPathCanvas();
		// Hide annotation input if switching away from annotation mode
		if (stateUpdate.currentTool === ToolMode.annotate && mode !== ToolMode.annotate) {
			const current = get(annotationInput);
			if (current.visible) {
				annotationInput.set({ ...current, visible: false });
			}
		}

		if (mode != ToolMode.erase) {
			if (canvas != null) {
				let ctx = canvas.getContext('2d');
				if (ctx) {
					const w = COLS * TILE_SIZE;
					const h = ROWS * TILE_SIZE;
					ctx.clearRect(0, 0, w, h);
					draw();
				}
			}
		}
		if (mode != ToolMode.clickPath) {
			if (document.querySelector('.canvas-button')) {
				const btn = document.querySelector('.canvas-button') as HTMLButtonElement;
				btn.remove();
				setAnchorPointFlag(false);
				setAnchorPoint(null);
				setPrevLine(null);
			}
		}
		// clear crossout canvas unless in enlarge mode
		if (mode !== ToolMode.enlarge) {
			clearCrossoutCanvas();
		}

		if (mode !== ToolMode.line) {
			canvasMouseActive.set(false);
		}

		// If help mode is active, show help message for selected mode and return
		if (stateUpdate.helpMode) {
			const helpMap: Partial<Record<ToolMode, string>> = {
				help: helpMessages.help,
				draw: helpMessages.drawmode,
				line: helpMessages.linemode,
				clickPath: helpMessages.clickpathmode,
				anchorPath: helpMessages.anchorpathmode,
				freehandPath: helpMessages.freehandpathmode,
				pathGoogleSlide: helpMessages.pathgoogleslidemode,
				erase: helpMessages.deletemode,
				move: helpMessages.move,
				enlarge: helpMessages.enlargetile,
				fillfloor: helpMessages.fillfloor,
				annotate: helpMessages.annotate
			};

			const helpText = helpMap[mode];
			if (helpText) {
				customAlert(helpText);
			}
			stateUpdate.currentTool = mode;
			return;
		}
		// switch behavior based on selected mode
		// tool mode covered in toggleHelp
		resetRecentTileSelection();
		switch (mode) {
			case ToolMode.draw:
				if (canvas != null) {
					canvas.style.pointerEvents = 'auto';
				}
				if (pathCanvas != null) {
					pathCanvas.style.pointerEvents = 'none';
				}
				selectModify();
				break;

			case ToolMode.line:
				if (canvas != null) {
					canvas.style.pointerEvents = 'auto';
				}
				if (pathCanvas != null) {
					pathCanvas.style.pointerEvents = 'none';
				}
				selectModify();
				break;

			case ToolMode.clickPath:
				console.log(`selectMode(): canvas=\n, ${canvas}, pathCanvas: ${pathCanvas}`);
				if (canvas != null && pathCanvas != null) {
					console.log('selectMode(), pathCanvas found:', canvas, pathCanvas);
					const dpr = window.devicePixelRatio || 1.0;
					pathCanvas.style.width = canvas.style.width || `${canvas.width / dpr}px`;
					pathCanvas.style.height = canvas.style.height || `${canvas.height / dpr}px`;
					canvas.style.pointerEvents = 'none';
					pathCanvas.style.pointerEvents = 'auto';
				}
				disableFreehandPath();
				disableGoogleSlidesPath();
				attachMouseListenersForPath();
				break;
			case ToolMode.pathGoogleSlide:
				console.log(`selectMode(): canvas=\n, ${canvas}, pathCanvas: ${pathCanvas}`);
				if (canvas != null && pathCanvas != null) {
					console.log('selectMode(), pathCanvas found:', canvas, pathCanvas);
					const dpr = window.devicePixelRatio || 1.0;
					pathCanvas.style.width = canvas.style.width || `${canvas.width / dpr}px`;
					pathCanvas.style.height = canvas.style.height || `${canvas.height / dpr}px`;
					canvas.style.pointerEvents = 'none';
					pathCanvas.style.pointerEvents = 'auto';
				}
				disableFreehandPath();
				enableGoogleSlidesPath();
				attachMouseListenersForPath();
				break;

			case ToolMode.freehandPath:
				console.log(`selectMode(): canvas=\n, ${canvas}, pathCanvas: ${pathCanvas}`);
				if (canvas != null && pathCanvas != null) {
					console.log('selectMode(), pathCanvas found:', canvas, pathCanvas);
					const dpr = window.devicePixelRatio || 1.0;
					pathCanvas.style.width = canvas.style.width || `${canvas.width / dpr}px`;
					pathCanvas.style.height = canvas.style.height || `${canvas.height / dpr}px`;
					canvas.style.pointerEvents = 'none';
					pathCanvas.style.pointerEvents = 'auto';
				}
				disableGoogleSlidesPath();
				enableFreehandPath();
				attachMouseListenersForPath();
				break;
			case ToolMode.anchorPath:
				console.log(`selectMode(): canvas=\n, ${canvas}, pathCanvas: ${pathCanvas}`);
				if (canvas != null && pathCanvas != null) {
					console.log('selectMode(), pathCanvas found:', canvas, pathCanvas);
					const dpr = window.devicePixelRatio || 1.0;
					pathCanvas.style.width = canvas.style.width || `${canvas.width / dpr}px`;
					pathCanvas.style.height = canvas.style.height || `${canvas.height / dpr}px`;
					canvas.style.pointerEvents = 'none';
					pathCanvas.style.pointerEvents = 'auto';
				}
				enableAnchorPath();
				attachMouseListenersForPath();
				break;

			case ToolMode.erase:
				if (canvas != null) {
					canvas.style.pointerEvents = 'auto';
				}
				if (pathCanvas != null) {
					pathCanvas.style.pointerEvents = 'none';
				}
				selectErase();
				break;

			case ToolMode.move:
				if (canvas != null) {
					canvas.style.pointerEvents = 'auto';
				}
				if (pathCanvas != null) {
					pathCanvas.style.pointerEvents = 'none';
				}
				selectModify();
				//selectFeature("move");
				break;

			case ToolMode.enlarge:
				if (canvas != null) {
					canvas.style.pointerEvents = 'auto';
				}
				if (pathCanvas != null) {
					pathCanvas.style.pointerEvents = 'none';
				}
				selectModify();
				crossoutLayer(2); // TODO why 2?
				// AnswerTODO: Because the diagional crossout is only applied to parts of the canvas without a layer(2) equipment tile.
				// TODO create a TYPE for layers so we do not rely on numbers like 1 or 2
				break;

			case ToolMode.fillfloor:
				if (canvas != null) {
					canvas.style.pointerEvents = 'auto';
				}
				if (pathCanvas != null) {
					pathCanvas.style.pointerEvents = 'none';
				}
				selectModify();
				//selectFeature("fillFloor");
				break;
		}

		// Update UI state
		stateUpdate.currentTool = mode;
		setButtonActive();
		console.log('Switched to', mode, 'Mode');
	}
	//dropdown open state
	let dropdownOpen: boolean = false;

	//toggle the dropdown open/close
	function toggleDropdown(): void {
		if (stateUpdate.helpMode) {
			customAlert(helpMessages.view);
			return;
		}
		dropdownOpen = !dropdownOpen;
	}
	function selectPathMode(mode: ToolMode) {
		console.log(`selectPathMode(): ${mode}`);
		selectMode(mode);
		dropdownOpen = false;
	}
</script>

<svelte:window onkeydown={checkModeKeys} />

<div class="button-group">
	<button
		type="button"
		id="draw-button"
		class="primary-button btn-font active"
		on:click={() => selectMode(ToolMode.draw)}
	>
		<i class="fa-solid fa-pencil"></i> Draw <span class="key-helper">d</span>
	</button>
	<button
		type="button"
		id="line-button"
		class="primary-button btn-font"
		on:click={() => selectMode(ToolMode.line)}
	>
		<i class="fa-solid fa-ruler-horizontal"></i> Line
		<span class="key-helper">w</span>
	</button>

	<div class="dropdown">
		<button
			type="button"
			id="path-button"
			class="primary-button btn-font"
			on:click={toggleDropdown}
		>
			<i class="fa-solid fa-route"></i> Path
			<span class="key-helper">p</span>
			<i class="fa-solid fa-caret-down"></i>
		</button>
		{#if dropdownOpen}
			<div class="dropdown-content">
				<button
					type="button"
					class="dropdown-item"
					on:click={() => selectPathMode(ToolMode.clickPath)}
				>
					<i class="fa-solid fa-wand-magic-sparkles"></i>
					Click & Drag Path
				</button>
				<button
					type="button"
					class="dropdown-item"
					on:click={() => selectPathMode(ToolMode.anchorPath)}
				>
					<i class="fa-solid fa-share-nodes"></i>
					Anchor Path
				</button>
				<button
					type="button"
					class="dropdown-item"
					on:click={() => selectPathMode(ToolMode.pathGoogleSlide)}
				>
					<i class="fa-solid fa-computer-mouse"></i>
					Google Slide Path
				</button>
				<button
					type="button"
					class="dropdown-item"
					on:click={() => selectPathMode(ToolMode.freehandPath)}
				>
					<i class="fa-solid fa-pen"></i>
					Freehand Path
				</button>
			</div>
		{/if}
	</div>

	<button
		type="button"
		id="erase-button"
		class="primary-button btn-font"
		on:click={() => selectMode(ToolMode.erase)}
	>
		<i class="fa-solid fa-eraser"></i> Erase <span class="key-helper">e</span>
	</button>
	<button
		type="button"
		id="move-button"
		class="primary-button btn-font"
		on:click={() => selectMode(ToolMode.move)}
	>
		<i class="fa-solid fa-arrows-alt"></i> Move <span class="key-helper">m</span>
	</button>
	<button
		type="button"
		id="enlarge-button"
		class="primary-button btn-font"
		on:click={() => selectMode(ToolMode.enlarge)}
	>
		<i class="fa-solid fa-expand"></i> Enlarge <span class="key-helper">g</span>
	</button>
	<button
		type="button"
		id="fillfloor-button"
		class="primary-button btn-font"
		on:click={() => selectMode(ToolMode.fillfloor)}
	>
		<i class="fa-solid fa-fill-drip"></i> Fill Floor <span class="key-helper">f</span>
	</button>

	<button
		type="button"
		id="annotate-button"
		class="primary-button btn-font"
		on:click={() => selectMode(ToolMode.annotate)}
	>
		<i class="fa-solid fa-pen-nib"></i> Annotate <span class="key-helper">a</span>
	</button>
	<button
		type="button"
		id="help-button"
		class="primary-button btn-font"
		on:click={() => toggleHelp()}
	>
		<i class="fa-solid fa-question"></i> Help <span class="key-helper">h</span>
	</button>
</div>

<style>
	/* The Path button is wrapped in .dropdown, so give the wrapper the same
	   flex sizing and seam as the sibling buttons in .button-group, and stop
	   the button matching :first-child/:last-child rounding inside it.
	   With `flex: 1` (basis 0) and border-box sizing, each sibling button
	   starts from its padding + left border (16px + 16px + 1px) before
	   sharing the free space; the wrapper has neither, so it starts from the
	   same 33px to end up the same width.
	   The siblings overlap the next button by 1px (margin-right: -1px) so its
	   dark border-left forms the seam. .dropdown is position: relative, so it
	   would paint over Erase's border instead; it therefore doesn't overlap,
	   and its basis is 1px smaller so every button still has the same width. */
	.button-group > .dropdown {
		flex: 1 1 32px;
		margin-right: 0;
	}
	.button-group > .dropdown > #path-button {
		flex: 1;
		margin-right: 0;
		border-radius: 0;
	}
	.key-helper {
		background-color: color-mix(in oklab, var(--color-gray-50) 15%, transparent);
		border-color: color-mix(in oklab, var(--color-gray-500) 50%, transparent);
		padding-inline: calc(var(--spacing) * 1.5);
	}
</style>
