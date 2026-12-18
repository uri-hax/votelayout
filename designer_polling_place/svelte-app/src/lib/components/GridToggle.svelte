<script lang="ts">
    import { toggleGrid } from '$lib/dom';
</script>

<!-- Render the grid toggle button -->
<button class="grey-button btn-font toggle-btn-text grid-toggle-button" on:click={toggleGrid}>
    <i id="toggle-icon-people" class="fas fa-eye"></i>
    Grid Toggle
</button>

<style>
    .grid-toggle-button {
        width: 100%;
        margin-bottom: 8px;
        border-bottom: 0px;
    }
</style>