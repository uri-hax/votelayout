<script lang="ts">
	import { canvasMouseActive, selTileX, selTileY, mouseX, mouseY, dist_away } from "$lib/stores/mouse";
</script>

{#if $canvasMouseActive}
  <div
    class="floating-info"
    style="top: {$mouseY}px; left: {$mouseX}px;"
  >
    <div>Last selection: {$selTileX}, {$selTileY}</div>
    <div>Next is {$dist_away} tiles away</div>
  </div>
{/if}

<style>
  .floating-info {
    position: fixed;
    pointer-events: none;
    background: rgb(62, 79, 102, 0.7); /* translucent black */
    color: white;
    padding: 8px 12px;
    border-radius: 4px;
    font-size: 14px;
    z-index: 1000;
    transform: translate(12px, 12px); /* offset from cursor */
    white-space: nowrap;
  }
</style>