<script lang="ts">
	import { joinGroup } from '$lib/features/home';
	import CreateMapGroup from './CreateMapGroup.svelte';
	import { enumerateMaps, getUsersGroups } from '$lib/backend/map';
	import type { MapEnumerateResponse, GroupsResponse, ArchivedMapResponse } from '$lib/backend/map';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';

	export let pageName: string = '';
	let showCreate = false;

	onMount(() => {
		updateList();
	});

	// ==============================================================
	// TODO Dummy data for now, to be replaced by API call
	const maps: MapEnumerateResponse[] = [
		{
			pid: '1',
			name: 'Initial Design',
			description: 'Initial design of polling place',
			permission: 'Owner',
			last_modified: '2025-01-15 13:20:00'
		},
		{
			pid: '2',
			name: 'Circle',
			description: 'A circular polling place',
			permission: 'Read',
			last_modified: '2025-01-10 13:20:00'
		},
		{
			pid: '3',
			name: 'Trapezoid',
			description: 'A trapezoid shaped polling place',
			permission: 'Update',
			last_modified: '2024-12-15 13:20:00'
		}
	];

	const groups: GroupsResponse[] = [
		{
			pid: '1',
			name: 'Washington County',
			description: 'A group for polling places in Southern RI',
			permission: 'Owner',
			owner: 'John'
		},
		{
			pid: '2',
			name: 'Newport County',
			description: 'A group for polling places in Newport County',
			permission: 'Admin',
			owner: 'Jane'
		},
		{
			pid: '3',
			name: 'Kent County',
			description: 'A group for polling places in central RI',
			permission: 'Update',
			owner: 'Bob'
		},
		{
			pid: '4',
			name: 'Providence County',
			description: 'A group for polling places in northern RI',
			permission: 'Read',
			owner: 'Janet'
		},
		{
			pid: '5',
			name: 'Bristol County',
			description: 'A group for polling places in Bristol',
			permission: 'Owner',
			owner: 'John'
		}
	];

	const archived: ArchivedMapResponse[] = [
		{
			pid: '1',
			name: 'Has Potential',
			description: 'Thought it would be good but no',
			permission: 'Owner',
			deleted: '2025-01-15 13:20:00'
		},
		{
			pid: '2',
			name: 'Old Vote Layout',
			description: 'No longer relevant',
			permission: 'Admin',
			deleted: '2025-01-10 13:20:00'
		},
		{
			pid: '3',
			name: 'Original Vote Layout',
			description: 'This was our original design but is no longer relevant',
			permission: 'Read',
			deleted: '2024-12-15 13:20:00'
		}
	];
	// ==============================================================

	let currentList: (MapEnumerateResponse | GroupsResponse | ArchivedMapResponse)[] = [];

	// Reactively change the page
	$: if (browser && pageName) {
		updateList();
	}

	async function updateList() {
		if (pageName === 'Layouts') {
			currentList = await enumerateMaps();
			//console.log(JSON.stringify(currentList, null, 2));
		} else if (pageName === 'Groups') {
			//currentList = groups;
			const userGroups = await getUsersGroups();
		} else if (pageName === 'Archive') {
			currentList = archived;
		}
	}

	async function entryClicked(event: MouseEvent) {
	const button = (event.target as HTMLElement).closest('button') as HTMLButtonElement;

	if (button) {
		const pid = button.dataset.entryId;

		if (!pid) {
			console.error('No entryId found on clicked button.');
			return;
		}

		console.log(`ABOUT TO goto MAP for ${pid}`);

		// this is loading map into layers
		// SW not needed anymore, since we do this server side
		/*
		const [name, description, permission] = await getMap(pid);
		console.log(`MapInfo loaded: ${name}, ${description}, ${permission}, ${pid}`);
		console.log(`MapInfo loaded mapInfo...: ${mapInfo.name}, ${mapInfo.description}, ${mapInfo.permission}, ${mapInfo.pid}`);
		*/

		goto(`/map/${pid}`);
	}
}

	function formatIsoToDateTime(input: string): string {
		if (!input) return 'error - refresh page ;)';

		const raw = String(input).trim();
		let candidate = raw;

		// Handle common backend datetime shapes:
		// - 2026-05-05T17:00:00Z
		// - 2026-05-05 17:00:00
		// - 2026-05-05 17:00:00+00:00
		if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)) {
			candidate = raw.replace(' ', 'T') + 'Z';
		} else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(raw)) {
			candidate = raw.replace(' ', 'T');
		}

		const date = new Date(candidate);
		if (Number.isNaN(date.getTime())) {
			return raw;
		}

		const year = date.getUTCFullYear();
		const month = String(date.getUTCMonth() + 1).padStart(2, '0');
		const day = String(date.getUTCDate()).padStart(2, '0');

		let hours = date.getUTCHours();
		const minutes = String(date.getUTCMinutes()).padStart(2, '0');
		const ampm = hours >= 12 ? 'PM' : 'AM';
		hours = hours % 12 || 12;

		return `${year}-${month}-${day} ${hours}:${minutes} ${ampm}`;
	}
</script>

<div id="main-display">
	<div id="header">
		<h1>{pageName}</h1>
		<input type="text" id="search-box" placeholder="Search..." />

		<div id="button-group">
			{#if pageName === 'Groups'}
				<button id="join-button" class="primary-button btn-font" on:click={joinGroup}>Join Group</button>
				<button
					id="create-button"
					class="primary-button btn-font"
					on:click={() => (showCreate = true)}>Create New Group</button
				>
			{/if}

			{#if pageName === 'Layouts'}
				<button
					id="create-button"
					class="primary-button btn-font"
					on:click={() => (showCreate = true)}>Create New Layout</button
				>
			{/if}
		</div>
	</div>
	<div id="list-header">
		<span class="name-header">Name</span>
		<span class="description-header">Description</span>
		<span class="permission-header">Permission</span>

		{#if pageName === 'Layouts'}
			<span class="modified-header">Last Modified</span>
		{:else if pageName === 'Groups'}
			<span class="modified-header">Owner</span>
		{:else if pageName === 'Archive'}
			<span class="modified-header">Deleted</span>
		{/if}
	</div>

	{#key pageName}
		<ul>
			{#each currentList as item}
				<li>
					<button class="btn-font2" data-entry-id={item.pid} on:click={entryClicked}>
						<span class="name-header">{item.name}</span>
						<span class="description-header">{item.description}</span>
						<span class="permission-header">{item.permission}</span>
						{#if pageName === 'Layouts'}
							<span class="modified-header created">{formatIsoToDateTime((item as MapEnumerateResponse).last_modified)}</span>
						{:else if pageName === 'Groups'}
							<span class="modified-header" style="color: #000">{(item as GroupsResponse).owner}</span>
						{:else if pageName === 'Archive'}
							<span class="modified-header">{formatIsoToDateTime((item as ArchivedMapResponse).deleted)}</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/key}
</div>

{#if showCreate}
	<CreateMapGroup {pageName} onClose={() => (showCreate = false)}></CreateMapGroup>
{/if}

<style>
	#header {
		display: flex;
		flex-direction: row;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 1em;
		margin-bottom: 1.5em;
	}

	#header h1 {
		font-weight: bold;
		font-size: 1.75em;
		margin: 0;
	}

	#search-box {
		font-family: monospace;
		font-size: 14px;
		border: 1px solid #ccc;
		border-radius: 3px;
		background-color: #f9f9f9;
		padding: 8px 16px;
		max-width: 600px;
		box-sizing: border-box;
		flex-grow: 1;
	}

	#search-box:focus {
		border-color: #ccccccae; /* just slightly darker */
		outline: none;
		transform: scale(1.01); /* Slightly enlarge the button on hover */
		box-shadow: 0 3px 6px rgba(0, 0, 0, 0.1); /* Subtle shadow effect */
	}

	#create-button {
		border: 0;
		border-top: 4px solid transparent;
		border-bottom: 4px solid #218838;
		font-weight: bold;
		border-radius: 3px;
		outline: 0;
		padding: 8px 75px;
	}

	#join-button {
		color: white;
		font-weight: bold;
		padding: 8px 75px;
	}

	#list-header {
		display: flex;
		justify-content: flex-start;
		font-weight: bold;
		border-bottom: 1px solid #ccc;
	}
	.name-header,
	.description-header,
	.permission-header,
	.modified-header {
		text-align: left;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		margin-right: 20px;
		color: #595959;
	}

	.name-header,
	.description-header {
		flex-basis: 30%;
	}

	.permission-header,
	.modified-header {
		flex-basis: 20%;
	}

	#main-display {
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	#main-display ul {
		list-style-type: none;
		padding: 0;
		margin: 0;
		overflow-y: auto; /* Make it scrollable */
		overflow-x: hidden;
	}

	#main-display ul button {
		border: 0;
		background-color: #f8f8f8;
		display: flex;
		justify-content: flex-start;
		align-items: center;
		font-size: 16px;
		width: 100%;
		padding: 10px;
		margin: 0;
		border-bottom: 1px solid #ccc;
	}

	#main-display ul button:hover {
		background-color: #dcdcdcdd;
		transform: none; /* Text was getting cutoff so don't make bigger*/
	}
</style>
