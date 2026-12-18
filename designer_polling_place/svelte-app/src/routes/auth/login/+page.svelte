<script lang="ts">
	import Logos from '$lib/components/Logos.svelte';

	export let data: {
		message: string;
		isError: boolean;
		credential?: string;
	};

	let credential = data.credential ?? '';
	let password = '';
	let message = data.message;
	let isError = data.isError;
</script>

<svelte:head>
	<link rel="stylesheet" href="/auth.css" />
</svelte:head>

<div class="page-container">
	<h1 class="title">Welcome to Voting Layout Designer</h1>
	<h3 class="title-helper">
		Please Login or Try the 
		<a href="/map/demo" target="_blank">
			Demo <i class="fa-solid fa-arrow-up-right-from-square gold-color"></i>
		</a>
	</h3>

	<form method="POST" class="display-box">
		<div class="form-input">
			{#if message}
				<div id="message" style="color: {isError ? 'red' : '#28a745'}">{message}</div>
			{/if}

			<div class="label-input">
				<strong><label for="credential">Email or Username</label></strong>
				<input type="text" id="credential" name="credential" bind:value={credential} required />
			</div>

			<div class="label-input">
				<div class="password-labels">
					<strong><label for="password">Password</label></strong>
					<span class="forgot-password">Forgot Password? (see below)</span>
				</div>
				<input type="password" id="password" name="password" bind:value={password} required autocomplete="off"/>
			</div>
		</div>

		<button type="submit" id="login-button" class="btn-font primary-button">Login</button>

		<div class="signup-login-group">
			<span>Don't have an account?</span>
			<a href="/auth/signup" class="signup-login-link">Sign Up</a>
		</div>
	</form>

	<div class="display-help">
		Currently we do not support emailing account information or password recovery options.
		Please contact Shaun Wallace at the University of Rhode Island (shaun.wallace@uri.edu) for any account help.
		<hr class="soft-line" />
		<i>We will not share your email or personal information with 3rd parties.</i>
	</div>
	<Logos />
</div>

<style>
	.gold-color {
		color: #bbb09b;
	}
	.demo-icon {
		color: #595959;
		font-size: 1.0em;
	}
	.demo {
		color: #595959;
		font-size: 1.0em;
	}
</style>