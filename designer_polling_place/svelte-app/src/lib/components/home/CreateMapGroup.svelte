<script lang="ts">
	export let pageName: string;
	export let onClose: () => void;

	import { goto } from '$app/navigation';
	import { handleCreate } from '$lib/features/home';
	import { mapInfo } from '$lib/stores/items.svelte';
	import { Permission } from '$lib/backend/helpers';

	let location_name = '';
	let precinct = '';
	let election_when = '';
	let description = '';
	let isPublic = false;
	let notes = '';
	let errorMessage = '';
	let diagram_scale = '1.0';

	async function handleSubmit() {
		try {
			const response = await handleCreate(pageName, { location_name, precinct, election_when, description, isPublic, notes, diagram_scale });
			if (pageName === 'Layouts' && 'map_pid' in response) {
				mapInfo.name = location_name;
				mapInfo.precinct = precinct;
				mapInfo.election_when = election_when;
				mapInfo.description = description;
				mapInfo.diagramscale = diagram_scale;
				mapInfo.notes = notes;
				mapInfo.permission = Permission.OWNER;
				await goto(`/map/${response.map_pid}`, { state: { name, description } });
			} else if (pageName === 'Groups') {
				// TODO:
				throw Error('Not Implemented');
			}
			onClose();
		} catch (err: unknown) {
			if (err instanceof Error) {
				errorMessage = 'Error occurred: ' + err.message;
			} else {
				errorMessage = 'Unkown Error Oucurred. Please Try Again.';
			}
		}
	}

	function handleClose() {
		onClose();
	}
</script>

<div class="modal-backdrop">
	<div class="create-float-window">
		<!-- Voting Layout Designer -->
		<h1>Design Voting Layout</h1>

		{#if errorMessage}
			<div class="error-message">{errorMessage}</div>
		{/if}

		<input placeholder="Location Identifier (i.e. Voting Location Name, etc)" bind:value={location_name} />
		<input placeholder="Precinct Number" bind:value={precinct} />
		<input placeholder="When is the Election being held? (i.e., Fall 2026)" bind:value={election_when} />
		<textarea 
			placeholder="Location Description (enter any reference details thay may be helpful to your team at this time)" 
			bind:value={description}
			rows=4
		>
		</textarea>

		{#if pageName === 'Groups'}
			<label id="checkbox-group">
				<span>Public Group?</span>
				<input type="checkbox" bind:checked={isPublic} />
			</label>
		{/if}

		<div class="create-actions">
			<button id="cancel-button" class="grey-button btn-font" on:click={handleClose}>Cancel</button>
			<button id="create-button" class="green-button btn-font" on:click={handleSubmit}>
				Create
			</button>
		</div>
	</div>
</div>

<style>
	.modal-backdrop {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.5);
		z-index: 999;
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
		max-width: 90%;
		z-index: 1000;
	}

	h1 {
		text-align: center;
		font-weight: bold;
		font-size: 1.5em;
	}

	.error-message {
		color: red;
		text-align: center;
	}

	input,
	textarea {
		width: 100%;
		margin: 0.5rem 0;
		padding: 0.5rem;
		font-size: 1rem;
		box-sizing: border-box;
		background-color: #f7f7f7;
		border: 1px solid #ccc;
		border-radius: 3px;
	}

	#checkbox-group {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.5rem;
		font-size: 1rem;
		cursor: pointer;
		user-select: none;
	}

	#checkbox-group input[type='checkbox'] {
		width: 1.2rem;
		height: 1.2rem;
		cursor: pointer;
	}

	.create-actions {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		margin-top: 1rem;
	}

	#create-button {
		border: 0;
		border-top: 4px solid transparent;
		border-bottom: 4px solid #218838;
		color: #fff;
		font-weight: bold;
		border-radius: 3px;
		outline: 0;
		padding: 8px 20px;
	}
</style>
