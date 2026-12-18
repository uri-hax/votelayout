<script lang="ts">
	import { customAlert } from '$lib/features/alert';
	import { helpMessages } from '$lib/features/helpMessages';
  import { stateUpdate } from '$lib/state';

  //toggle help mode
  const toggleHelp = (): void => {
      if(!stateUpdate.helpMode) customAlert(helpMessages.help);
    stateUpdate.helpMode = !stateUpdate.helpMode;
    //change cursor style to a question mark 
    document.body.style.cursor = stateUpdate.helpMode ? 'help' : 'default';
  };
</script>
  
  