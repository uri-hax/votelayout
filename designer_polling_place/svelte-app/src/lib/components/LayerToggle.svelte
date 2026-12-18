<script lang="ts">
  import { canvasState, globalVisibility, stateUpdate, tempLayer, tempPaths } from '$lib/state';
  import { draw } from '$lib/features/draw';
  import { customAlert } from '$lib/features/alert';
  import { helpMessages } from '$lib/features/helpMessages';
  import { get } from 'svelte/store'
  import { drawArrow, drawPathLines } from '$lib/features/pathCreation';
  
  // TODO - should refrerence Types like layers.GROUND define layers with display names and ID prefixes.
  const layers = [
    { name: "Ground", prefix: "ground" },
    { name: "Walls", prefix: "walls" },
    { name: "Equipment", prefix: "equipment" },
    { name: "Markers", prefix: "markers" },
	{ name: "Annotations", prefix: "annotations"}
  ];

	//local visibility state for each layer (all visible by default)
	let visibility: boolean[] = [true, true, true, true, true]; //last true is for paths layer

	//dropdown open state
	let dropdownOpen: boolean = false;

  //toggle the dropdown open/close
  function toggleDropdown(): void {
    if(stateUpdate.helpMode){
      customAlert(helpMessages.view);
      return;
    } 
    dropdownOpen = !dropdownOpen;
  }
  
  //toggle a single layer and then close the dropdown
  export function toggleLayer(n: number): void {
    const iconEl = document.getElementById(`toggle-icon-${layers[n].prefix}`);
    if(!iconEl) return;
    //Get current visibility layers from state.ts
    const currentVisibility = get(globalVisibility)
    const newVisibility = [...currentVisibility]

    // Annotation "Layer" (not a real layer, checks on draw call.)
    if (layers[n].prefix === "annotations") {
      newVisibility[n] = !newVisibility[n];
      globalVisibility.set(newVisibility);
      draw();
      dropdownOpen = false;
      return;
    }

    if(iconEl.classList.contains("fa-eye")) {
      //hide layer: store current state in tempLayer and clear
      tempLayer[n] = canvasState.layers[n];
      canvasState.layers[n] = {};
      iconEl.classList.replace("fa-eye", "fa-eye-slash");
      newVisibility[n] = false;
    } else {
      //show layer: restore from tempLayer
      canvasState.layers[n] = tempLayer[n];
      tempLayer[n] = {};
      iconEl.classList.replace("fa-eye-slash", "fa-eye");
      newVisibility[n] = true;
    }
    visibility[n] = newVisibility[n];
    // Keeps global and local representation in sync.
    globalVisibility.set(newVisibility);

    draw();
    dropdownOpen = false; //close dropdown after selection
  }

  export function togglePaths(): void {
		const iconEl = document.getElementById(`toggle-icon-paths`);
		if (!iconEl) return;
		if (iconEl.classList.contains('fa-eye')) {
			//hide layer: store current state in tempLayer and clear
			canvasState.paths.forEach((value, key) => {
				tempPaths.set(key, value);
			});
			canvasState.paths.clear();
			iconEl.classList.replace('fa-eye', 'fa-eye-slash');
			visibility[4] = false;
		} else {
			//show layer: restore from tempLayer
			tempPaths.forEach((value, key) => {
				canvasState.paths.set(key, value);
			});
			tempPaths.clear();
			iconEl.classList.replace('fa-eye-slash', 'fa-eye');
			visibility[4] = true;
		}
		drawPathLines();
		drawArrow();
		dropdownOpen = false; //close dropdown after selection
	}
  
  //toggle all layers. If at least one is hidden -> show all; otherwise -> hide all
  function toggleAll(): void {
    const current = get(globalVisibility);
    const allVisible = current.every(v => v);
    const newVisibility = [...current];

	if (allVisible && visibility[4]) {
			togglePaths();
		} else {
			togglePaths();
		}
    layers.forEach((layer, i) => {
      if(allVisible && newVisibility[i]) {
        toggleLayer(i);
      } else if(!allVisible && !newVisibility[i]) {
        toggleLayer(i);
      }
    });
    dropdownOpen = false;
  }
  
  //reactive labels: if all visible, show "Hide All", otherwise "Show All"
  $: allVisible = $globalVisibility.every(v => v);
  $: toggleAllLabel = allVisible ? "Hide All" : "Show All";
</script>

<div class="dropdown">
	<!-- Dropdown button with an eye icon and a caret arrow -->
	<button type="button" class="dropdown-button grey-button btn-font" on:click={toggleDropdown}>
		<i id="toggle-icon-dropdown" class="fas {allVisible ? 'fa-eye' : 'fa-eye-slash'}"></i>
		View
		<i class="fa-solid fa-caret-down"></i>
	</button>
	{#if dropdownOpen}
		<div class="dropdown-content">
			{#each layers as layer, i}
				<button type="button" class="dropdown-item" on:click={() => toggleLayer(i)}>
					<i id={`toggle-icon-${layer.prefix}`} class="fas {$globalVisibility[i] ? 'fa-eye' : 'fa-eye-slash'}"></i>
					{layer.name}
				</button>
			{/each}
			<button type="button" class="dropdown-item" on:click={() => togglePaths()}>
				<i id={`toggle-icon-paths`} class="fas {visibility[4] ? 'fa-eye' : 'fa-eye-slash'}"></i>
				Paths
			</button>
			<hr />
			<button type="button" class="dropdown-item" on:click={toggleAll}>
				{toggleAllLabel}
			</button>
		</div>
	{/if}
</div>

<style>
	.dropdown-content {
		position: absolute;
		background: #fff;
		width: 160px;
		box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
		border-radius: 3px;
		overflow: hidden;
		margin-top: 4px;
		display: flex;
		flex-direction: column;
	}
	.dropdown-item {
		background: none;
		border: none;
		padding: 10px 16px;
		text-align: left;
		font-size: 14px;
		color: #333;
		cursor: pointer;
		display: flex;
		align-items: center;
	}
	.dropdown-item i {
		margin-right: 8px;
	}
	.dropdown-item:hover {
		background-color: #f1f1f1;
	}
</style>
