<script lang="ts">
	import ClearCanvasToggle from '$lib/components/ClearCanvasToggle.svelte';
	import ExportImageButton from '$lib/components/ExportImageButton.svelte';
	import LayerToggle from '$lib/components/LayerToggle.svelte';
	import Mode from '$lib/components/Mode.svelte';
	import RoomPresetsDropdown from '$lib/components/RoomPresetsDropdown.svelte';
	import InitCanvas from './InitCanvas.svelte';
	import UndoRedo from '$lib/components/UndoRedo.svelte';
	import CustomAlerts from '$lib/components/CustomAlerts.svelte';
	import NotesPanel from '$lib/components/NotesPanel.svelte';
	import MapInfo from '$lib/components/MapInfo.svelte';
	import MapMessage from '$lib/components/MapMessage.svelte';
	import { mapInfo } from '$lib/stores/items.svelte';
	import { afterNavigate } from '$app/navigation';
	import { draw } from '$lib/features/draw';
	import FloatingCursorInfo from '$lib/components/FloatingCursorInfo.svelte';
	import { demoMode, isDemoMode } from '$lib/state';
	import WelcomeMap from '$lib/components/WelcomeMap.svelte';
	import { page } from '$app/state';
	import { getDemoTemplate } from '$lib/backend/map';
	import { drawPathLines, drawArrow } from '$lib/features/pathCreation';

	/**
	 * [slug] is reused when going map_01 -> demo?template=..., so onMount alone
	 * misses the first template open. afterNavigate runs on every navigation.
	 */
	afterNavigate(async () => {
		console.log(`afterNavigate() :: map page for pid=${mapInfo.pid} name=${mapInfo.name}`);
		if (isDemoMode()) {
			const templateId = page.url.searchParams.get('template');
			if (templateId) {
				await getDemoTemplate(templateId);
			}
		}
		await draw(false);
		await drawPathLines(false);
		drawArrow(false);
	});
</script>

<WelcomeMap />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="body">
	<header class="flex-row-group">
		<div class="flex-row-group items-center justify-between">
			<div class="flex items-center gap-x-4">
				<a href="https://taketheplej.org/"
					><img src="/plejlogo.png" alt="PLEJ logo" width="220px" /></a
				>
				<div class="h-10 w-px bg-gray-300"></div>
				<!-- vertical divider -->
				<!--<a href="https://web.uri.edu/edi/"><img src="/EDI-CheckMark-Full-swc-cyc-b.png" alt="EDI logo" width="122px"></a>-->
				<a href="https://web.uri.edu/edi/"
					><img
						src="https://web.uri.edu/edi/wp-content/uploads/sites/931/EDI-CheckMark-website-600.jpg"
						alt="EDI logo"
						width="50px"
					/></a
				>
			</div>
			<a href="/home">
				<h1 id="app-title">
					<span>
						<!--<i class="fa-solid fa-draw-polygon"></i>-->
						Layout for
					</span>
					{mapInfo.name}
				</h1>
			</a>
			<div class="flex flex-wrap gap-x-1 gap-y-1">
				<RoomPresetsDropdown />
				<ExportImageButton />
				{#if !$demoMode}
					<MapInfo />
				{/if}
			</div>
		</div>

		<div class="flex-row-group place-content-stretch justify-between">
			<Mode />
			<div class="flex flex-wrap gap-x-1 gap-y-1">
				<LayerToggle />
				<UndoRedo />
				<ClearCanvasToggle />
			</div>
		</div>

		<MapMessage />
	</header>

	<div class="container-body">
		<InitCanvas />
		<NotesPanel />
	</div>
</div>

<CustomAlerts />
<FloatingCursorInfo />

<style>
	.body {
		display: flex;
		flex-direction: column !important;
		height: 100vh;
		max-height: 100%;
	}
	/* Layout container for left | main | right */
	.container-body {
		display: flex;
		overflow: hidden;
		padding: 8px;
		max-height: 100%;
	}
</style>
