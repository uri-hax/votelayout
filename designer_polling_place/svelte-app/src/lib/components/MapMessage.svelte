<script lang="ts">
	import { mapMessage } from '$lib/stores/mapMessage';

	let message: string | null = null;
	$: message = $mapMessage;

	function closeError() {
		mapMessage.set(null);
	}
</script>

{#if message}
	<div class="backdrop">
		<div class="modal">
			<p class="map-message">{@html message}</p>
			<button type="button" class="primary-button btn-font" on:click={closeError}>Close</button>
		</div>
	</div>
{/if}

<style>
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
		min-width: 300px;
		max-width: 90%;
		text-align: center;
	}

	.map-message {
		font-size: 16px !important;
		margin-bottom: 2em;
	}
</style>
