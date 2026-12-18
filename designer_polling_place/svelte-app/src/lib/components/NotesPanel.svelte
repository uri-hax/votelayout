<script lang="ts">
  import { customAlert } from '$lib/features/alert';
  import { helpMessages } from '$lib/features/helpMessages';
  import { notesVisible, stateUpdate, updateTileSizeZoom } from '$lib/state';
  import { onMount } from 'svelte';
	import GridToggle from '$lib/components/GridToggle.svelte';
	import { mapInfo, diagramscaleDefault, wantedwidthDefault, wantedlengthDefault, tileHoverCount, tileHoverCoord } from '$lib/stores/items.svelte';
	import { saveMap } from '$lib/backend/map';
	import { toasts, ToastType } from '$lib/stores/toast';

  let noteText = '';
  $: tileZoom = 100;
  let editingScale: boolean = false;
  let editingDimensions: boolean = false;
  $: diagramscaleDraft = String(mapInfo.diagramscale ?? diagramscaleDefault).trim();
  let wantedwidthDraft: string = '';
  let wantedlengthDraft: string = '';

  function startEditScale() {
    diagramscaleDraft = String(mapInfo.diagramscale ?? diagramscaleDefault).trim();
    editingScale = true;
  }
  
  function startEditDimensions() {
    wantedwidthDraft = String(mapInfo.wantedwidth ?? wantedwidthDefault).trim();
    wantedlengthDraft = String(mapInfo.wantedlength ?? wantedlengthDefault).trim();
    editingDimensions = true;
  }

  function resetEditDimensions() {
    wantedwidthDraft = wantedwidthDefault;
    wantedlengthDraft = wantedlengthDefault;
    mapInfo.wantedwidth = String(wantedwidthDefault).trim();
    mapInfo.wantedlength = String(wantedlengthDefault).trim();
    editingDimensions = false;
  }

  function saveEditDimensions() {
    mapInfo.wantedwidth = String(wantedwidthDraft ?? wantedwidthDefault).trim();
    mapInfo.wantedlength = String(wantedlengthDraft ?? wantedlengthDefault).trim();
    editingDimensions = false;
    // saveMap(); // TODO store dimensions in backend
  }
  
  function cancelEditDimensions() {
    diagramscaleDraft = String(mapInfo.diagramscale ?? diagramscaleDefault).trim(); // reset draft safely
    //do not save the map on cancel ;)
    editingDimensions = false;
  }

  function saveEditScale() {
    const newDiagramScale = String(diagramscaleDraft ?? diagramscaleDefault).trim()
    mapInfo.diagramscale = newDiagramScale;
    editingScale = false;
    // saveMap(); // TODO store dimensions in backend
  }

  function cancelEditScale() {
    diagramscaleDraft = String(mapInfo.diagramscale ?? diagramscaleDefault).trim(); // reset draft safely
    editingScale = false;
  }

  function handlePanelClick(e: MouseEvent) {
   if (stateUpdate.helpMode) {
     customAlert(helpMessages.notes);
     e.stopPropagation();
     e.preventDefault();
   }
  }

  onMount(() => {
    noteText = mapInfo.notes;
  });

  async function updateNote() {
    mapInfo.notes = noteText;
    await saveMap();
  }

  function toggleNotes() {
    if (stateUpdate.helpMode) {
      customAlert(helpMessages.notesToggle);
      return;
    }
    notesVisible.update(v => !v);
  }

	function tileZoomAdd() {
		tileZoom = tileZoom + 1;
    updateTileSizeZoom(tileZoom);
	}
  function tileZoomMinus() {
		tileZoom = tileZoom - 1;
    updateTileSizeZoom(tileZoom);
	}

  let zoomHoldTimer: ReturnType<typeof setTimeout>;

  function startTileZoomHold(val: number) {
    tileZoom = Math.max(0, Math.min(150, tileZoom + val));
    updateTileSizeZoom(tileZoom);


    zoomHoldTimer = setInterval(() => {
      console.log(`start zoom hold`)
      const newZoom = tileZoom + val;
      if(newZoom > 150) {
        toasts.addToast('Max Zoom level is 150%', ToastType.WARNING);
        return;
      } else if (newZoom < 0) {
        toasts.addToast('Min Zoom level is 0%', ToastType.WARNING);
        return;
      } else {
        tileZoom = tileZoom + val;
        updateTileSizeZoom(tileZoom);
      }
    }, 125); //ms
  }

  function stopTileZoomHold() {
    console.log(`stop zoom hold`)
    clearInterval(zoomHoldTimer);
  }
</script>

<div class="right-sidebar" class:collapsed={!$notesVisible}>
  <button class="toggle-btn" on:click={toggleNotes} aria-label="Toggle notes">
  <i class="fa-solid fa-bars"></i>
  {#if $notesVisible}
    <span class="toggle-text">Hide</span>
  {/if}
</button>

  {#if $notesVisible}
    <div><GridToggle /></div>
    
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="panel" on:click={handlePanelClick}>
      <div class="panel-section">
        <h3>Grid Information</h3>
        <hr />
        <p><strong>Coordinates:</strong> {tileHoverCoord.value}</p>
        <p><strong>Tile Count:</strong> {tileHoverCount.value}</p>
        <p><strong>Tile Zoom:</strong> 
          <span class="zoom-value">{tileZoom}%</span>
          <span class="zoom-plus" 
              on:pointerdown={() => startTileZoomHold(1)}
              on:pointerup={stopTileZoomHold}
              on:pointerleave={stopTileZoomHold}
            ><b>+</b>
          </span>
          <span class="zoom-minus" 
            on:pointerdown={() => startTileZoomHold(-1)}
            on:pointerup={stopTileZoomHold}
            on:pointerleave={stopTileZoomHold}
            ><b>-</b>
          </span>
        </p>
        <div class="draw-tile-scale">
          <strong>Draw Tiles (W x L):</strong>
          <div class="ml-1">
          {#if editingDimensions}
            <input
                class="edit"
                type="number"
                min="1"
                max="199"
                step="1"
                bind:value={wantedwidthDraft}
              />
              <span><b>x</b></span>
              <input
                class="edit"
                type="number"
                min="1"
                max="199"
                step="1"
                bind:value={wantedlengthDraft}
              />
              <button on:click={saveEditDimensions} class="save-diagramscale" aria-label="save"><i class="fa-solid fa-check"></i></button>
              <button on:click={cancelEditDimensions} class="cancel-diagramscale" aria-label="cancel"><i class="fa-solid fa-xmark"></i></button>
            {:else}
              <span on:click={startEditDimensions}>
                <span>{mapInfo.wantedwidth}</span><span>W</span>
                <span>{mapInfo.wantedlength}</span><span>L</span>
                <i class="fa-solid fa-pen-to-square grey-text-color"></i>
              </span>
              <span on:click={resetEditDimensions}>
                <i class="fa fa-refresh grey-text-color" aria-hidden="true"></i>
              </span>
            {/if}
          </div>
        </div>
        <div class="diagramscale">
          <strong>Diagram Scale:</strong>
          <div class="ml-1">
            {#if editingScale}
              <input
                class="edit"
                type="number"
                min="0.5"
                max="2.0"
                step="0.5"
                bind:value={diagramscaleDraft}
              />
              <span><b>ft</b></span>
              <button on:click={saveEditScale} class="save-diagramscale" aria-label="save"><i class="fa-solid fa-check"></i></button>
              <button on:click={cancelEditScale} class="cancel-diagramscale" aria-label="cancel"><i class="fa-solid fa-xmark"></i></button>
            {:else}
            <!-- w/ EDIT
              <div on:click={startEditScale}>
                <span>{getDiagramScaleText()}</span>
                <i class="fa-solid fa-pen-to-square grey-text-color"></i>
              </div>
            -->
            <!-- no EDIT -->
            <div class="ml-1">
              <span>A tile is {mapInfo.diagramscale} ft</span>
            </div>
            {/if}
          </div>
        </div>
      </div>
      <div class="panel-section notes-container">
        <h3>Notes</h3>
        <hr />
        <!-- svelte-ignore element_invalid_self_closing_tag -->
        <textarea class="notes"
          bind:value={noteText}
          on:input={updateNote}
          placeholder="Enter notes here…"
        />
      </div>
    </div>
  {/if}
</div>

<style>
.right-sidebar {
  position: sticky;
  box-sizing: border-box;
  overflow-y: auto;
  padding: 8px;
  padding-top: 0px;
  display:flex;
  flex-direction: column;
  height: auto;
  max-height: 100%;
}

.toggle-btn {
  background: #737373;
  color: #fff;
  border: 0;
  padding: 10px;
  font-weight: bold;
  border-radius: 3px;
  cursor: pointer;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center; 
  width: 100%;
}
.toggle-btn:hover {
  background: #474d52;
}

.notes {
  padding: 8px;
}
.panel {
  background: #fcfcfc;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 8px;
  flex-grow: 1 !important;
  display: flex;
  flex-direction: column;
  height:auto;
  max-height: 100%;
}

.panel-section {
  margin-bottom: 1em;
}

.panel-section h3 {
  margin: 0;
  font-size: 1em;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  text-align: center;
  font-weight: bold;
}

.notes-container {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  max-height: 100%;
}

hr {
  border: none;
  border-top: 1px solid #ccc;
  margin: 0.5em 0;
}

textarea {
  width: 100%;
  box-sizing: border-box;
  font-family: monospace;
  resize: vertical;
  flex-grow: 1;
  height: auto;
  max-height: 100%;
}
.toggle-text {
  margin-left: 8px;
}

.draw-tile-scale {
  cursor: pointer;
}

.diagramscale {
  /* cursor: pointer; */
}

.edit {
  border: 1px solid #737373;
  padding: 4px;
  max-width: 50px;
  text-align: right;
}


.save-diagramscale {
  cursor: pointer;
  color: #218838;
}

.cancel-diagramscale {
  cursor: pointer;
  color: #c62828;
}

.grey-text-color {
  color: #737373;
}

.zoom-value {
  width: 3em;
  user-select: none;
}

.zoom-plus {
  color: #737373;
  padding: 1px;
  padding-left: 4px;
  padding-right: 4px;
  border: 1px solid #737373;
  border-radius: 3px;
  cursor: pointer;
  user-select: none;
}

.zoom-minus {
  color: #737373;
  padding: 1px;
  padding-left: 4px;
  padding-right: 4px;
  border: 1px solid #737373;
  border-radius: 3px;
  cursor: pointer;
  user-select: none;
  margin-left: -2px;
}

</style>
