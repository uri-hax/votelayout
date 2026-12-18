<script lang="ts">
	import type { PageProps } from './$types';
	import ListDisplay from '$lib/components/home/ListDisplay.svelte';
	import { toasts, ToastType } from '$lib/stores/toast';
	import { defaultCanvasState } from '$lib/state';
	import { helpMessages } from '$lib/features/helpMessages';

	let selectedPage = $state('Layouts');

	let { data }: PageProps = $props();

	if(data.mapLoadError) {
		toasts.addToast(
			"We are so sorry there was an Error Loading the Map. :(", 
			ToastType.ERROR
		);
	}

	defaultCanvasState();

	// get help sections
	const helpSections = Object.values(helpMessages)
    .map(str => {
        const [title, ...rest] = str.split('~');
        if (title.length === 0) {
            return null;
        }
        const message = rest.join('~')
			.split('\n')
			.map(line => line.trim())
			.join(' ')
			.replace(/\s+/g, ' ')
			.trim();
        return { title: title.trim(), message };
    })
    .filter(section => section !== null);

</script>

<div id="page-container">
	<div id="sidebar">
		<span class="app-title-small">
			Vote Layout Designer
		</span>
		<span class="app-username-small">
			{#if typeof data.user === 'object' && data.user !== null && 'username' in data.user}
				welcome {data.user.username}
			{/if}
		</span>
		<button type="button" on:click={() => (selectedPage = 'Layouts')} class="btn-font" class:selected={selectedPage === 'Layouts'}>
			<i class="fas fa-map"></i> Layouts
		</button>
		<!-- Add the help button -->
		<button type="button" on:click={() => (selectedPage = 'Help')} class="btn-font" class:selected={selectedPage === 'Help'}>
			<i class="fas fa-circle-question"></i> Help
		</button>
		<form method="POST" action="/auth/logout">
			<button type="submit" class="btn-font" class:selected={selectedPage === 'Logout'}>
				<i class="fas fa-right-from-bracket"></i> Logout
			</button>
		</form>
	</div>

	<div id="main-display-user">
		{#if selectedPage === 'Layouts'}
			<ListDisplay pageName={selectedPage} />
		{:else if selectedPage === 'Help'}
			<h1>Help and Intructions</h1>
			<div class="help-msg">Thank you for visiting! <b>Currently, this app is being actively developed.</b> Please contact the University of Rhode Island <a class="help-link" href="https://web.uri.edu/edi/">Engineering for Democracy Institute</a> if you have any interest or feedback.</div>
			<hr class="help-spacer">
			{#each helpSections as section}
				<h2 class="help-title">{section.title}</h2>
				<div class="help-msg">{@html section.message}</div>
				<hr class="help-spacer">
			{/each}
		{:else}
			<h1>{selectedPage}</h1>
		{/if}
	</div>
</div>

<style>
	#page-container {
		display: flex;
		flex-direction: row;
		margin: 0;
		height: 100vh;
		width: 100%;
		font-size: large;
	}
	#sidebar {
		height: 100vh;
		min-width: fit-content;
		display: flex;
		flex-direction: column;
		padding: 1em;
	}
	#sidebar button {
		margin: 5px 0;
		padding: 7px;
		border: none;
		border-radius: 3px;
		text-align: left;
		font-size: 16px !important;
	}
	#sidebar button:hover {
		background-color: #dcdcdcdd;
	}
	#sidebar button.selected {
		background-color: #ada28e;
		color: white !important;
		font-weight: bold;
	}
	#main-display-user {
		display: flex;
		flex-direction: column;
		background-color: white;
		height: 100%;
		flex: 1;
		background: #ffffff;
		border-radius: 8px;
		box-shadow: 0 6px 12px rgba(0, 0, 0, 0.15);
		padding: 2em;
		width: 100%;
		gap: 1em;
		border: 1px solid #e0e0e0;
		overflow-y: auto;
	}
	#main-display-user h1 {
		font-weight: bold;
		font-size: 1.5em;
		margin: 0;
	}
	.btn-font {
		color: #000!important;
	}
	.app-title-small {
		color: #3e4f66;
		font-size: 1.0em;
		font-weight: bold;
		margin-top: 0.5em;
		margin-bottom: 0.5em;
		white-space: nowrap;
	}
	.app-username-small {
		color: #ada28e;
		font-size: 1.0em;
		font-weight: bold;
		margin-bottom: 0.5em;
		white-space: nowrap;
		text-align: center;
		border-bottom: 1px solid #ada28e;
		padding: 0.5em;
	}

	.help-title {
		color: #3e4f66;
		font-weight: bold;
		font-size: 1.25em;
	}

	.help-msg {
		white-space: pre-wrap;
	}
	
	.help-spacer {
		border: none;
		border-top: 1px solid #ada28d;
		height: 0;
		margin: 0.75em 0;
	}

	.help-link {
		color: #3e4f66;
		text-decoration: underline;
	}
</style>
