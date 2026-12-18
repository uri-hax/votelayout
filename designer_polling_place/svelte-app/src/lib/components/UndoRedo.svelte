<script lang="ts">
	import { redo, undo } from '$lib/features/undoRedo';
</script>
  
<button type="button" class="grey-button btn-font" aria-label="undo map change" on:click={undo}><i class="fa-solid fa-rotate-left"></i></button>
<button type="button" class="grey-button btn-font" aria-label="redo map change" on:click={redo}><i class="fa-solid fa-rotate-right"></i></button>
