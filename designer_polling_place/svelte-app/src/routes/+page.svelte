<script lang="ts">
    import { browser } from '$app/environment';
    import { goto } from '$app/navigation';

    if (browser) {
        goto('/auth/login');
    }
</script>

<h1>Welcome to our homepage</h1>