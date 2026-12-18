<script lang="ts">
	import { Permission, permissionToString } from '$lib/backend/helpers';
	import { saveMap, deleteMap, shareMap, revoke } from '$lib/backend/map';
	import { mapMessage } from '$lib/stores/mapMessage';
	import { goto } from '$app/navigation';
	import { mapInfo } from '$lib/stores/items.svelte';
	import { toasts, ToastType } from '$lib/stores/toast';

	let showDropdown = false;
	let showPermissions = false;

	let sharePermission = Permission.READ;
	let shareEmail = '';

	// Allow enter to exit input
	function handleInputKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			(e.target as HTMLInputElement).blur();
		}
	}

	function toggleDropdown() {
		showDropdown = !showDropdown;
	}

	async function saveClicked() {
		await saveMap();
		showDropdown = false;
		toasts.addToast('Map saved successfully', ToastType.SUCCESS);
	}

	function permissionsClicked() {
		showPermissions = true;
		showDropdown = false;
	}

	function closePermissions() {
		showPermissions = false;
	}

	async function shareClicked() {
		if (shareEmail === '') {
			mapMessage.set('Email must be provided. Please try again.');
		} else {
			await shareMap(mapInfo.pid, shareEmail, sharePermission);
		}
	}

	async function revokeClicked() {
		if (shareEmail === '') {
			mapMessage.set('Email must be provided. Please try again.');
		} else {
			await revoke(mapInfo.pid, shareEmail);
		}
	}

	async function deleteClicked() {
		await deleteMap(mapInfo.pid);
		showDropdown = false;

		// Go to home after the user presses ok that the map has been deleted
		const unsubscribe = mapMessage.subscribe((msg) => {
			if (msg === null) {
				goto('/home');
				unsubscribe(); // TODO - not sure why this is throwing erros, i tried initialization above, i tried onDestroy()... 
			}
		});
	}
</script>

<div class="map-info">
	<!--
	<div class="map-inputs">
		<input id="map-name"
			type="text" 
			bind:value={name} 
			on:keydown={handleInputKeydown} 
		/>
		<input id="map-description"
			type="text"
			bind:value={description}
			on:keydown={handleInputKeydown}
			placeholder="Description"
		/>
	</div>
	-->
	
	<div class="dropdown">
		<button class="dropdown-button btn-font gold-button" type="button" on:click={toggleDropdown}>
			<i class="fa-solid fa-share-nodes"></i>
			Save &amp; Share
			<i class="fa-solid fa-caret-down"></i>
		</button>

		{#if showDropdown}
			<div class="dropdown-content dropdown-content-drawing-mode">
				{#if mapInfo.permission >= Permission.UPDATE}
					<button class="dropdown-item" on:click={saveClicked}>
						<i class="fa-solid fa-download"></i> Save
					</button>
				{/if}

				<button class="dropdown-item" on:click={permissionsClicked}>
					<i class="fa-solid fa-share-nodes"></i> Permissions
				</button>

				{#if mapInfo.permission === Permission.OWNER}
					<button id="trash-button" class="dropdown-item" on:click={deleteClicked}>
						<i class="fa-solid fa-trash"></i> Delete
					</button>
				{/if}
			</div>
		{/if}
	</div>

	{#if showPermissions}
		<div class="backdrop">
			<div class="modal">
				<p id="permission">Your current permission is: {permissionToString(mapInfo.permission)}</p>

				{#if mapInfo.permission >= Permission.ADMIN}
					<div id="sharing">
						<input placeholder="Enter email to share with others..." bind:value={shareEmail} />
						<select id="permission-select" bind:value={sharePermission}>
							<option value={Permission.READ}>Read</option>
							<option value={Permission.UPDATE}>Update</option>
							<option value={Permission.ADMIN}>Admin</option>
							<option value={Permission.OWNER}>Owner</option>
						</select>
					</div>
					<div class="account-warning">* user must have or create an account with that email.</div>
				{/if}

				<div class="buttons-container">
					<button id="cancel-button" class="grey-button btn-font" on:click={closePermissions}
						>Cancel</button
					>
					{#if mapInfo.permission >= Permission.ADMIN}
						<div id="share-revoke-buttons">
							<button id="share-button" class="green-button btn-font" on:click={shareClicked}
								>Share</button
							>
							<!--
							<button id="revoke-button" class="btn-font" on:click={revokeClicked}>Revoke</button>
							-->
						</div>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.map-info {
		display: inline-block;
		align-items: center;
	}

	.map-inputs {
		display: inline-block;
	}

	.map-inputs input {
		max-width: 125px;
		border: 1px solid transparent;
		border-radius: 3px;
		box-sizing: border-box;
		text-overflow: ellipsis;
		padding: 0.5rem 0.5rem;
		margin-right: 0;
	}

	input:hover {
		border-color: black;
	}

	.dropdown-content {
		position: absolute;
		background-color: #fff;
		width: 100%;
		box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
		z-index: 1;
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
		width: 100%;
	}

	.dropdown-item:hover {
		background-color: #f1f1f1;
	}

	#trash-button {
		color: red;
	}

	.backdrop {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.4);
		display: flex;
		justify-content: center;
		align-items: center;
		z-index: 10000;
	}

	.modal {
		background: white;
		padding: 1.5rem;
		border-radius: 8px;
		box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
		min-width: 450px;
		max-width: 90%;
		text-align: center;
	}

	#permission {
		font-size: 14px;
	}

	#permission-select {
		padding: 0.5rem;
		border-radius: 3px;
		border: 1px solid #ccc;
	}

	#sharing {
		margin-top: 10px;
		width: 100%;
		display: flex;
		gap: 0.5rem;
	}

	#sharing input {
		width: 100%;
		border: 1px solid;
		border-radius: 3px;
		box-sizing: border-box;
		padding: 0.5rem 0.5rem;
	}

	#permission-select {
		padding: 0.5rem;
		border-radius: 3px;
		border: 1px solid #ccc;
	}

	.buttons-container {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		margin-top: 1rem;
	}

	#share-revoke-buttons {
		justify-content: flex-end;
	}

	#share-button {
		border: 0;
		border-top: 4px solid transparent;
		border-bottom: 4px solid #218838;
		color: #fff;
		font-weight: bold;
		border-radius: 3px;
		outline: 0;
		padding: 8px 20px;
		cursor: pointer;
	}

	#revoke-button {
		background: #c62828; /* Darker red */
		border-bottom: 4px solid #8e0000; /* Even darker for border */
		border-top: 4px solid transparent;
		color: #fff;
		font-weight: bold;
		border-radius: 3px;
		outline: 0;
		padding: 8px 20px;
		cursor: pointer;
	}

	.account-warning {
		padding-top: 0.5em;
	}
</style>
