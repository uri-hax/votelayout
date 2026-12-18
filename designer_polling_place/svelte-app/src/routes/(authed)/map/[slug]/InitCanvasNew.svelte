<script lang="ts">
	import { attachMouseListeners } from '$lib/features/canvasInteraction';
	//import { attachDoubleClickListener } from '$lib/features/doubleClick';
    import { attachTileSetImage, attachSelectTile } from '$lib/initCanvas';
	import { canvasMouseActive } from '$lib/stores/mouse';
	import { onMount } from 'svelte';

    let select = $state({ top: 0, left: 0 });

    onMount(async () => {
        console.log(`onMount() :: initCanvas component`);
        // Basic functions and features that don't require any "cosmetic" changes to the board
        await attachTileSetImage();
        //attachDoubleClickListener(); off
        attachMouseListeners();
        attachSelectTile();
    });
</script>

<div class="left-sidebar">
    <aside>
        <div class="myLabel"> <strong>SELECT</strong> ASSETS on left</div>
        <br>
        <!-- ASSETS PNG -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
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

<!-- Initialize Canvas - grid -->
<div class="main-canvas">
    <!-- The main canvas -->
    <div id="canvas-wrapper" class="canvas-wrapper">
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div id="gridlines" class="grid">
            <div id="virtual-space"></div> <!-- huge scrollable area so the canvas is not fully rendered-->
            <!-- svelte-ignore a11y_mouse_events_have_key_events -->
            <!-- svelte-ignore event_directive_deprecated -->
            <canvas id="canvas" class="canvas" on:mouseleave={() => canvasMouseActive.set(false)}></canvas>
        </div>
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
        position: relative;
        overflow: auto;
        width: 800px;   /* /* Set your desired viewport size */
        height: 600px; /* */
    }

    #virtual-space {
        width: 6400px;
        height: 6400px;
        background: transparent;
    }

    #canvas {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 10;
    }
</style>