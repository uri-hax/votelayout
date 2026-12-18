<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { stateUpdate } from '$lib/state';
  import { customAlert } from '$lib/features/alert';
  import { helpMessages } from '$lib/features/helpMessages';
  import { demoModeUrl } from '$lib/config/common';
  import {
    enumerateTemplates,
    type TemplateListItem
  } from '$lib/backend/map';

  const BLANK_TEMPLATE: TemplateListItem = {
    pid: '',
    name: 'New Blank Design',
    description: ''
  };

  let open: boolean = false;
  let templates: TemplateListItem[] = [BLANK_TEMPLATE];
  let loadingTemplates = true;
  let loadError = '';

  onMount(async () => {
    try {
      const list = await enumerateTemplates();
      templates = [BLANK_TEMPLATE, ...list];
    } catch {
      loadError = 'Could not load templates.';
      templates = [BLANK_TEMPLATE];
    } finally {
      loadingTemplates = false;
    }
  });

  function toggleDropdown(): void {
    if (stateUpdate.helpMode) {
      customAlert(helpMessages.roomPresets);
      return;
    }
    open = !open;
  }

  /**
   * Templates are example maps — always open them in demo mode via URL.
   * Never apply/autosave into the currently open saved map.
   */
  async function applyTemplate(template: TemplateListItem): Promise<void> {
    open = false;
    const url = template.pid
      ? `/map/${demoModeUrl}?template=${encodeURIComponent(template.pid)}`
      : `/map/${demoModeUrl}`;
    await goto(url, { invalidateAll: true });
  }
</script>

<!-- Preset Rooms -->
<div class="dropdown">
  <button class="dropdown-button btn-font gold-button" type="button" onclick={toggleDropdown}>
    <i class="fa-solid fa-map"></i>
    Templates
    <i class="fa-solid fa-caret-down"></i>
  </button>
  {#if open}
    <div class="dropdown-content">
      {#if loadingTemplates}
        <span class="dropdown-item dropdown-status">Loading templates...</span>
      {:else if loadError}
        <span class="dropdown-item dropdown-status">{loadError}</span>
      {/if}
      {#each templates as template (template.pid || 'blank')}
        <button
          type="button"
          class="dropdown-item"
          onclick={() => applyTemplate(template)}
        >
          {template.name}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .dropdown-status {
    cursor: default;
    color: #595959;
    font-style: italic;
  }
  .dropdown-status:hover {
    background: transparent;
  }
</style>
