<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { mapInfo } from '$lib/stores/items.svelte';
	import { canvasState, isDemoMode, presets, getPresetById, maxColRow } from '$lib/state';
	import { draw } from '$lib/features/draw';
	import { drawLine } from '$lib/features/drawLine';
	import { annotations } from '$lib/features/annotations';
	
	const SelectedOption = {
		TEMPLATE: 'template',
		CUSTOM: 'custom',
		DEFAULT: 'default',
	} as const;
	type SelectedOption = typeof SelectedOption[keyof typeof SelectedOption];

	let selectedOption: SelectedOption = $state('default');
	let selectedTemplate = $state(presets.slice(1)[0].id); // 2nd option id
	let diagramscale = $state(1.0)
	let layoutWidth = $state(40)
	let layoutHeight = $state(80)
	let visible = $state(false);
	const newMapWelcomeMsg =  'Congrats you Created a New Design! :)'
	const demoWelcomeMsg = 'Welcome to our Demo Mode';
	let welcomeMsg = $state(demoWelcomeMsg);

	function isLoadingTemplate(): boolean {
		return !!page.url.searchParams.get('template');
	}
	
	function updateDiagramscale() {
		mapInfo.diagramscale = diagramscale.toString()
	}

	function create() {
		if (selectedOption === SelectedOption.TEMPLATE) {
			//console.log(selectedTemplate)
			const presetLayer = getPresetById(selectedTemplate);
			if(presetLayer) {
				annotations.length = 0;
				canvasState.layers = presetLayer;
				draw(true);
			}
		} else if (selectedOption === SelectedOption.CUSTOM) {
			const xStart = 4;
			const yStart = 4;
			const xEnd = xStart+layoutWidth;
			const yEnd = yStart+layoutHeight;
			drawLine(xStart,yStart,xEnd,yStart);
			drawLine(xEnd,yStart,xEnd,yEnd);
			drawLine(xEnd,yEnd,xStart,yEnd);
			drawLine(xStart,yEnd,xStart,yStart);
		}
		// nothing to do for selectedOption === 'default'
		close()
	}

	function close() {
		if (visible) {
			window.removeEventListener('keydown', handleKeyDown);
			visible = false;
		}
	}

	function handleKeyDown(ev: KeyboardEvent) {
		if (ev.key === 'Escape') {
			close();
		}
	}

	function maybeShowWelcome() {
		// Opening a specific template should go straight to the canvas — no welcome/settings modal.
		if (isLoadingTemplate()) {
			close();
			return;
		}

		if (isDemoMode() || mapInfo.newMap) {
			window.addEventListener('keydown', handleKeyDown);
			if (mapInfo.newMap) {
				welcomeMsg = newMapWelcomeMsg;
			} else {
				welcomeMsg = demoWelcomeMsg;
			}
			visible = true;
		} else {
			close();
		}
	}

	onMount(() => {
		maybeShowWelcome();
	});

	afterNavigate(() => {
		maybeShowWelcome();
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
{#if visible}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		id="modal-backdrop"
		class="modal-backdrop"
		onclick={close}
		transition:fade>
		<div class="create-float-window" onclick={(e) => e.stopPropagation()} transition:fade>
			<h1 class="welcome-msg">{welcomeMsg}</h1>

			<div class="intro-text bottom-spacer">
				You'll create voting layouts using pre-made assets to draw on a tile-based canvas.
				<br>
				<span class="m-2">Our Diagram Scale (tile size in feet, 0.5 to 2.0 ft): </span>
				<input
					class="input-diagramscale"
					type="number"
					min="0.5"
					max="2.0"
					step="0.5"
					bind:value={diagramscale}
					onchange={updateDiagramscale}
				/> (ft per tile)
			</div>

			<div class="intro-text">
				Please select one of the options to start:
			</div>
			
			<form class="options-select">
				<label>
					<input type="radio" bind:group={selectedOption} value="{SelectedOption.DEFAULT}" />
					Use Default Settings (blank design)
				</label>

				<label>
					<input type="radio" bind:group={selectedOption} value="{SelectedOption.TEMPLATE}" />
					Choose a Design Template (recommended for first-time users)
				</label>

				<label>
					<input type="radio" bind:group={selectedOption} value="{SelectedOption.CUSTOM}" />
					Input Custom Exterior Dimensions for Width and Length (recommended for large layouts)
				</label>
			</form>

			{#if selectedOption === SelectedOption.DEFAULT}
				<div class="section">
					<h3>Start with a Blank Canvas with Default Settings</h3>
					<br>
					<p>We will initialize your design with a blank canvas.</p>
					<br>
					<p><i>This is a recommended option if you are familiar with the app.</i></p>
					<br>
					<p>
						You can always use the design <b>Templates</b> anytime. Look for the <b>gold button</b> at the top of the screen. Happy designing! :)
					</p>
				</div>
			{:else if selectedOption === SelectedOption.TEMPLATE}
				<div class="section">
					<h3>Choose a Design Template</h3>
					<p>Select from templates to explore how assets are used for common layouts.</p>
					<div class="template-options">
						{#each presets.slice(1) as preset}
							<label>
								<input type="radio" bind:group={selectedTemplate} value="{preset.id}" />
								{preset.label}
							</label>
						{/each}
					</div>
				</div>
			{:else if selectedOption === SelectedOption.CUSTOM}
				<div class="section">
					<h3>Custom Exterior Dimensions in Feet</h3>
					<p>Please enter your design's width and length (max is {maxColRow} ft):</p>
					<label class="dimension-label">
						<span>Width (ft):</span>
						<input class="input-dimensions" type="number" min="1" step="1" bind:value={layoutWidth}/>
					</label>
					<label class="dimension-label">
						<span>Length (ft):</span>
						<input class="input-dimensions" type="number" min="1" step="1" bind:value={layoutHeight}/>
					</label>
				</div>
			{/if}

			<div class="create-actions">
				<button onclick={close} class="grey-button btn-font">Close (use default settings)</button>
				<button onclick={create} class="green-button btn-font">Create (use selected settings)</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background-color: rgba(0, 0, 0, 0.5);
		z-index: 9999;
		display: flex;
		justify-content: center;
		align-items: center;
	}

	.create-float-window {
		background: white;
		padding: 1.5rem;
		border-radius: 12px;
		box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
		min-width: 50%;
		width: 67%;
		max-width: 80%;
		z-index: 1000;
	}

	.welcome-msg {
		text-align: center;
		font-weight: bold;
		font-size: 1.5em;
		border-bottom: 1px solid #ada28e;
		padding-bottom: 0.5em;
	}

	.bottom-spacer {
		border-bottom: 1px solid #ada28e;
		margin-bottom: 0.25em;
	}

	.intro-text {
		size: 18px;
		text-align: left;
		font-size: 1.5em;
		padding: 0.5em;
	}

	.create-actions {
		display: flex;
		justify-content: space-between;
		margin-top: 1rem;
	}

	.options-select {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		max-width: 400px;
		margin-bottom: 1.5rem;
		padding: 0.5em;
		padding-left: 1.5em;
		width: 100%;
		max-width: none;
	}

	h3 {
		font-size: 20px;
		font-weight: 600;
	}

	label {
		display: flex;
		gap: 0.75rem;
		font-size: 18px;
		font-weight: 500;
		cursor: pointer;
		width: 100%;              /* Full width */
	}

	input[type="radio"] {
		accent-color: #3e4f66;
		transform: scale(1.5);
	}
	
	.section {
		min-height: 16.5em;
		transition: min-height 0.2s ease;
		font-size: 18px;
		padding: 1rem;
		border: 1px solid #ccc;
		border-radius: 0.5rem;
		background-color: #f9f9f9;
	}

	.dimension-label {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		margin-top: 1rem;
	}

	.input-dimensions {
		width: 100%;
		box-sizing: border-box;
		border: 1px solid #737373;
		border-radius: 4px;
		padding: 0.5rem;
	}

	.input-diagramscale {
		width: 3.5em;
		box-sizing: border-box;
		border: 1px solid #737373;
		border-radius: 4px;
		padding: 0.25rem;
	}

	.template-options {
		display: flex;
		flex-direction: column;
		padding: 0.5em 0 0 1.5em;
	}
</style>
