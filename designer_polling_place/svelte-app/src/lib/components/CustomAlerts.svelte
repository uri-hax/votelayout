<script lang="ts">
    import { alertStore, clearAlert } from '$lib/features/alert';
    import { onDestroy } from 'svelte';
  
    let alertData: { message: string; resolve: () => void } | null = null;
    //subscribe to the alert store
    const unsubscribe = alertStore.subscribe((data) => {
      alertData = data;
    });
    onDestroy(unsubscribe);
  
    //when closing -> call the stored resolve callback and clear the store
    const closeAlert = (): void => {
      if (alertData && alertData.resolve) {
        alertData.resolve();
      }
      clearAlert();
    };
  
    //allow keyboard activation (Enter && Space) on the backdrop
    const handleKeydown = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' || e.key === ' ') {
        closeAlert();
      }
    };
  </script>
  
  {#if alertData}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="custom-alert-backdrop"
      role="button"
      tabindex="0"
      on:click={closeAlert}
      on:keydown={handleKeydown}
    >
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div class="custom-alert" on:click|stopPropagation>
        <h1>Interactive Help Mode: {alertData.message.split("~")[0]}</h1> <!--Display first word of the message-->
        <br><hr><br>
        <p>{alertData.message.split("~")[1]}</p>
        <button type="button" class="primary-button btn-font " on:click={closeAlert}>
          Close
        </button>
      </div>
    </div>
  {/if}
  
  <style>
    .custom-alert-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 2000;
    }
    .custom-alert {
      font-size: 18px;
      background: #fff;
      padding: 16px;
      border-radius: 4px;
      box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
      min-width: 80%;
      max-width: 80%;
    }

    @media (min-width: 600px) {
      .custom-alert {
        min-width: 600px;
        max-width: 600px;
      }
    }
    .custom-alert p {
      margin-bottom: 16px;
      font-family: monospace;
    }

    .custom-alert h1 {
      font-size: 20px;
      font-weight: 600;
      font-family: monospace;
    }
    .custom-alert button {
      font-size: 20px;
      font-family: monospace;
      width: 100%;
      margin: auto;
    }
  </style>
  