<script lang="ts">
	import { attachMouseListeners, addEraseMouseTile } from '$lib/features/canvasInteraction';
	import { attachTileSetImage, attachSelectTile } from '$lib/initCanvas';
	import {
		canvasMouseActive,
		mouseLastMoveX,
		mouseLastMoveY,
		mouseTileX,
		mouseTileY,
		mouseX,
		mouseY
	} from '$lib/stores/mouse';
	import { onMount } from 'svelte';
	import {
		currentTilesetIndex,
		getActiveLayerMouseHoverWithIndex,
		getContiguousTiles,
		stateUpdate,
		TILE_SIZE,
		ToolMode
	} from '$lib/state';
	import { tileHoverCoord, tileHoverCount } from '$lib/stores/items.svelte';
	import { getCanvas, getCoordsScroll } from '$lib/dom';
	import { get } from 'svelte/store';
    import { updateTileSelectUI } from '$lib/initCanvas';
    import { allTilesets } from '$lib/tileset';
    import { annotationInput } from '$lib/stores/annotationInput';
    import { annotations } from '$lib/features/annotations';
    import { draw } from '$lib/features/draw';


	// Maximum x and y values for our current tileset. (only y={18,19,20} have x={0,5})
	const TILESET_MAX_X = 5;
	const TILESET_MAX_Y = 20;

	function clamp(val: number, min: number, max: number) {
		const range = max - min + 1;
		return ((val - min + range) % range) + min;
	}

	function handleTileSelectionKeyboard(event: KeyboardEvent) {
		if (!event.shiftKey) return;
		let [x, y] = stateUpdate.selection;
		let changed = false;

		switch (event.key) {
			case 'ArrowUp':
				y = clamp(y - 1, 0, TILESET_MAX_Y);
				changed = true;
				break;
			case 'ArrowDown':
				y = clamp(y + 1, 0, TILESET_MAX_Y);
				changed = true;
				break;
			case 'ArrowLeft':
				if ([18, 19, 20].includes(y)) {
					// Adjusting for 3 tiles, so that it jumps in between "floors" and "clerk,moderators,tables"
					x = clamp(x - 3, 0, TILESET_MAX_X);
					changed = true;
				}
				break;
			case 'ArrowRight':
				if ([18, 19, 20].includes(y)) {
					x = clamp(x + 3, 0, TILESET_MAX_X);
					changed = true;
				}
				break;
		}

		if (changed) {
			console.log(`x and y: ${x}, ${y}`);
			stateUpdate.selection = [x, y];
			updateTileSelectUI();
			event.preventDefault();
		}
	}

	let select = $state({ top: 0, left: 0 });

	let canvasWrapper;

	let prevScrollTop = 0;
	let prevScrollLeft = 0;

	function crossedMultipleOf32(prev: number, curr: number) {
		return Math.floor(prev / TILE_SIZE) !== Math.floor(curr / TILE_SIZE);
	}

	// Calling draw only on scroll events that cross a multiple of TILE_SIZE pixels.
	// I am saving previous scrolls because the scroll event is fired multiple times, and can skip exact pixels like 32, 64, etc.
	function handleScroll(e: Event) {
		const [x, y, newMouseX, newMouseY] = getCoordsScroll(
			e,
			get(mouseLastMoveX),
			get(mouseLastMoveY)
		);

		//mouseX.set(newMouseX);
		//mouseY.set(newMouseY);
		mouseTileX.set(x);
		mouseTileY.set(y);
		//setTileHoverCoord(x,y);
		tileHoverCoord.value = `${x}-${y}`;

		const layerInfo = getActiveLayerMouseHoverWithIndex(tileHoverCoord.value);
		if (layerInfo) {
			const { index: layerIndex, layer } = layerInfo;
			tileHoverCount.value = getContiguousTiles(tileHoverCoord.value, layerIndex).length;
		} else {
			tileHoverCount.value = 0; // or handle missing key case
		}

		if (stateUpdate.currentTool === ToolMode.erase) {
			const canvas = getCanvas();
			addEraseMouseTile(tileHoverCoord.value, canvas, x, y);
		}

		/* sw removing for now to test for performance
        const el = event.currentTarget as HTMLElement;

        const crossedRow = crossedMultipleOf32(prevScrollTop, el.scrollTop);
        const crossedCol = crossedMultipleOf32(prevScrollLeft, el.scrollLeft);
        if (crossedRow || crossedCol ) {
            //console.log(`Redrawing, scrollTop: ${el.scrollTop}, scrollLeft: ${el.scrollLeft}`);
            //console.log(`Tilesize: ${TILE_SIZE}`);
            draw();
        }

        prevScrollTop = el.scrollTop;
        prevScrollLeft = el.scrollLeft;
        */
	}

	currentTilesetIndex.set(0); // Initialize to first tileset
	let tilesetImageEl: HTMLImageElement | null = null;

	function showTileset(idx: number) {
		currentTilesetIndex.set(idx);
		if (tilesetImageEl) {
			tilesetImageEl.src = allTilesets[get(currentTilesetIndex)].imageUrl;
		}
		console.log(`Showing tileset index: ${idx}`);

		document.querySelectorAll('.tileset-carousel-controls button.selected').forEach((btn) => {
			btn.classList.remove('selected');
		});

		const targetButton = Array.from(
			document.querySelectorAll('.tileset-carousel-controls button')
		).find((btn) => btn.textContent?.trim() === String(idx + 1));

		if (targetButton) {
			targetButton.classList.add('selected');
		}
	}

	function prevTileset(): void {
		let newIndex = (get(currentTilesetIndex) - 1 + allTilesets.length) % allTilesets.length;
		currentTilesetIndex.set(newIndex);
		showTileset(newIndex);
	}
	function nextTileset() {
		let newIndex = (get(currentTilesetIndex) + 1) % allTilesets.length;
		currentTilesetIndex.set(newIndex);
		showTileset(newIndex);
	}
	function goToFirstTileset(): void {
		currentTilesetIndex.set(0);
		showTileset(0);
	}
	function goToLastTileset(): void {
		currentTilesetIndex.set(allTilesets.length - 1);
		showTileset(allTilesets.length - 1);
	}
	function goToTileset(idx: number): void {
		currentTilesetIndex.set(idx);
		showTileset(idx);
	}

	onMount(async () => {
		console.log(`onMount() :: initCanvas component`);

		// Basic functions and features that don't require any "cosmetic" changes to the board
		await attachTileSetImage();
		//attachDoubleClickListener(); off
		attachMouseListeners();
		console.log(`Mouse listeners attached for canvas interaction.`);
		attachSelectTile();

        // Add keyboard navigation for tile selection
        window.addEventListener('keydown', handleTileSelectionKeyboard);
        
        // Initialize tileset UI elements
        tilesetImageEl = document.getElementById("tileset-source") as HTMLImageElement;
        showTileset(get(currentTilesetIndex));

        // Listen for edit start event to populate input text
        editStartHandler = (event: CustomEvent<{ text: string }>) => {
            annotationText = event.detail.text;
        };

        window.addEventListener('annotation-edit-start', editStartHandler as EventListener);
    });

    let annotationText = $state('');
    let inputElement: HTMLInputElement;
    let editStartHandler: ((event: CustomEvent<{ text: string }>) => void) | null = null;
    let inputWidth = $state(200); // Start with minimum width

    function handleAnnotationSubmit() {
        const inputState = get(annotationInput);
        if (annotationText.trim() && inputState.visible) {
            if (inputState.editingIndex >= 0 && inputState.editingIndex < annotations.length) {
                const existingAnnotation = annotations[inputState.editingIndex];
                annotations[inputState.editingIndex] = {
                    text: annotationText.trim(),
                    relX: inputState.relX,
                    relY: inputState.relY,
                    size: existingAnnotation.size || 16
                };
            } else {
                // Create new annotation - convert fontSize back to base size
                const baseSize = inputState.fontSize * (32 / TILE_SIZE);
                annotations.push({
                    text: annotationText.trim(),
                    relX: inputState.relX,
                    relY: inputState.relY,
                    size: baseSize
                });
            }
        }
        // Hide input and clear text, reset editingIndex first so draw() will show the annotation
        annotationInput.set({ ...inputState, visible: false, editingIndex: -1 });
        annotationText = '';
        // Redraw to show the updated/new annotation
        draw();
    }

    function handleAnnotationBlur() {
        setTimeout(() => {
            handleAnnotationSubmit();
        }, 0);
    }

    function handleAnnotationKeydown(event: KeyboardEvent) {
        if (event.key === 'Enter') {
            event.preventDefault();
            handleAnnotationSubmit();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            const inputState = get(annotationInput);
            // Reset editingIndex first so draw() will show the annotation again
            annotationInput.set({ ...inputState, visible: false, editingIndex: -1 });
            annotationText = '';
            // Redraw to show the annotation again (in case it was being edited)
            draw();
        }
    }
    const INPUT_PADDING_X = 10;
    const INPUT_PADDING_Y = 4;

    const inputLeft = $derived(Math.max(0, $annotationInput.x - INPUT_PADDING_X));

    const inputTop = $derived(Math.max(0, $annotationInput.y - ($annotationInput.fontSize * 1.15 + INPUT_PADDING_Y)));

    // Function to measure text width and update input width
    function updateInputWidth() {
        if (!inputElement) return;
        
        // Create a temporary canvas to measure text width
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) return;
        
        // Use the same font properties as the input
        const fontSize = $annotationInput.fontSize;
        context.font = `${fontSize}px Arial`;
        
        // Measure the text width
        const textWidth = context.measureText(annotationText || 'M').width;
        
        // Calculate width: text width + padding (8px left + 8px right) + border (2px * 2)
        const calculatedWidth = textWidth + 16 + 4;
        
        // Set width to at least 200px (minimum width)
        inputWidth = Math.max(200, calculatedWidth);
    }

    function handleAnnotationInput() {
        updateInputWidth();
    }

    // Update width when input becomes visible or text changes
    $effect(() => {
        if ($annotationInput.visible && inputElement) {
            // Use setTimeout to ensure the element is fully rendered
            setTimeout(() => {
                updateInputWidth();
            }, 0);
        }
    });

    // Also update width when annotationText changes
    $effect(() => {
        if ($annotationInput.visible && inputElement) {
            updateInputWidth();
        }
    });

    
</script>

<!--
<div class="left-sidebar">
    <aside>
        <div class="myLabel"> <strong>SELECT</strong> ASSETS on left</div>
        <br>
         ASSETS PNG -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions 
        <div id="tileset-container" class="tileset-container">
            <img id="tileset-source" crossorigin="anonymous" alt="assets png" draggable="false" width="192"/>
            <div
                id="tileset-container_selection"
                class="tileset-container_selection" 
                style:top={`${select.top}px`} 
                style:left={`${select.left}px`}>
            </div>
        </div>
    </aside>
</div>
-->

<div class="left-sidebar">
	<aside>
		<div id="tileset-container" class="tileset-container">
			<img
				id="tileset-source"
				crossorigin="anonymous"
				alt="assets png"
				draggable="false"
				width="192"
			/>
			<div id="tileset-container_selection" class="tileset-container_selection"></div>
		</div>

		<div class="tileset-carousel-controls" style="margin-bottom: 8px;">
			<button onclick={goToFirstTileset}>&laquo;</button>
			<button onclick={prevTileset}>&lt;</button>
			{#each allTilesets as _, idx}
				<button class:selected={get(currentTilesetIndex) === idx} onclick={() => goToTileset(idx)}
					>{idx + 1}</button
				>
			{/each}
			<button onclick={nextTileset}>&gt;</button>
			<button onclick={goToLastTileset}>&raquo;</button>
		</div>
	</aside>
</div>

<!-- Initialize Canvas - grid -->
<div class="main-canvas">
    <!-- The main canvas -->
    <div id="canvas-wrapper" class="canvas-wrapper" bind:this={canvasWrapper} onscroll={handleScroll}>
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div id="gridlines" class="grid">
            <!-- svelte-ignore a11y_mouse_events_have_key_events -->
            <!-- svelte-ignore event_directive_deprecated -->
            <canvas id="canvas" onmouseleave={() => canvasMouseActive.set(false)}></canvas>
            <canvas id="pathCanvas" class="annotation-canvas"></canvas>
            <canvas id="annotation-canvas" class="annotation-canvas"></canvas>
        </div>
        {#if $annotationInput.visible}
            <input 
                id="text-input-over-canvas"
                bind:this={inputElement}
                bind:value={annotationText}
                type="text"
                placeholder=""
                style="
                    position: absolute;
                    top: {`${inputTop}px`};
                    left: {`${inputLeft}px`};
                    width: {`${inputWidth}px`};
                    z-index: 9999;
                    padding: 4px 8px;   
                    font-family: Arial;
                    font-size: {`${$annotationInput.fontSize}px`};
                    color: #737373;
                    min-width: 200px;
                    outline: none;
                    box-shadow: none;
                    border: none;
                    border: 2px dashed #4e84fa;
                    background: rgba(0, 0, 255, 0.08);
                "
                onblur={handleAnnotationBlur}
                onkeydown={handleAnnotationKeydown}
                oninput={handleAnnotationInput}
            />
        {/if}
    </div>
</div>

<style>
    .main-canvas {
      flex: 1;
      overflow-y: auto;
      background-color: #fff;
      box-sizing: border-box;
      min-width: 0; /* IMPORTANT!: allows flex child to shrink properly */
      margin-bottom: 8px;
    }
    
    .annotation-canvas {
        position: absolute;
        top: 0;
        left: 0;
        pointer-events: none;
        z-index: 5;
  }
    
    .myLabel {
        font-family: monospace;
        margin-bottom: 0.5em;
        font-weight: bold;
        display: block;
    }
    
    .left-sidebar {
      position: sticky;
      box-sizing: border-box;
      overflow-y: auto;
      padding: 8px;
    }

	.tileset-container {
		position: relative;
	}

	.tileset-container_selection {
		position: absolute;
		outline: 3px dashed #4e84fa;
		left: 0;
		top: 0;
		width: 32px;
		height: 32px;
	}
	.canvas-wrapper {
		margin: 0;
		padding: 0;
		position: relative;
		overflow-x: auto;
		border: solid 1px #ccc;
		max-width: 100%;
		max-height: 100%;
	}
	.tileset-carousel-controls {
		padding-top: 25px;
	}
	.tileset-carousel-controls button.selected {
		background: #3d4e65;
		color: white;
		font-weight: bold;
	}
	.tileset-carousel-controls button {
		margin: 0px;
		padding: 2px 8px;
		border-radius: 3px;
		border: 1px solid #ccc;
		background: #f8f8f8;
		cursor: pointer;
	}
</style>
