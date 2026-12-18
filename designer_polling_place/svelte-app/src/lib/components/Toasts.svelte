<script lang="ts">
  import { toasts } from '$lib/stores/toast';
  import { fly, fade } from 'svelte/transition';
  //toasts.subscribe(value => $toasts = value);
</script>


<div class="toast-container">
  {#each $toasts as toast (toast.id)}
    <div class="toast {toast.type}" in:fly={{x:200}} out:fade>
      {toast.message}
    </div>
  {/each}
</div>


<style>
.toast-container {
  position: fixed;
  bottom: 2rem;
  right: 2rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  z-index: 9999;
}
.toast {
  background: #333;
  color: #fff;
  padding: 1em 1.5em;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
  min-width: 200px;
  max-width: 320px;
  font-size: 1rem;
  opacity: 0.95;
}
.toast.success { background: 	#2ECC71; }
.toast.error { background: #E74C3C; }
.toast.warning { background: #E67E22; }
</style>