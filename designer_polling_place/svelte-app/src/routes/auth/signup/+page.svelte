<script lang="ts">
	import Logos from '$lib/components/Logos.svelte';

	export let data: {
		username: string;
		email: string;
		password: string;
		confirmPassword: string;
		message: string;
		isError: boolean;
		loading: boolean;
	};

	let { username, email, password, confirmPassword, message, isError, loading } = data;
	
	let formSignup: HTMLFormElement;

	async function handleSubmit(event: Event) {
		event.preventDefault();
		message = '';
		isError = false;
		loading = true;

		if (password !== confirmPassword) {
			message = 'The passwords must match.';
			isError = true;
			loading = false;
			return;
		}

		if (password.length < 8) {
			message = 'Passwords must be at least 8 characters.';
			isError = true;
			loading = false;
			return;
		}

		// All checks passed: submit the form
		formSignup.submit();
	}
</script>

<svelte:head>
	<link rel="stylesheet" href="/auth.css" />
</svelte:head>

<div class="page-container">
	<h1 class="title">Welcome to Voting Layout Designer</h1>
	<h3 class="title-helper">Please create an Account</h3>
	
	<form
		method="POST"
		class="display-box"
		style="opacity: {loading ? 0.5 : 1}"
		bind:this={formSignup}
		on:submit={handleSubmit}
	>
		<div class="form-input">
			{#if message}
				<div id="message" style="color: {isError ? 'red' : '#28a745'}">{message}</div>
			{/if}

			<div class="label-input">
				<strong><label for="username">Create a Unique Username</label></strong>
				<input type="text" id="username" name="username" bind:value={username} required />
			</div>

			<div class="label-input">
				<strong><label for="email">Email</label></strong>
				<input type="email" id="email" name="email" bind:value={email} required />
			</div>

			<div class="label-input">
				<strong><label for="password">Password</label></strong>
				<input type="password" id="password" name="password" bind:value={password} required autocomplete="off"/>
			</div>

			<div class="label-input">
				<strong><label for="confirmPassword">Confirm Password</label></strong>
				<input
					type="password"
					id="confirmPassword"
					name="confirmPassword"
					bind:value={confirmPassword}
					required
				/>
			</div>
		</div>

		<button type="submit" id="signup-button" class="btn-font primary-button">Sign Up</button>

		<div class="signup-login-group">
			<span>Already have an account?</span>
			<a href="/auth/login" class="signup-login-link">Login</a>
		</div>
	</form>

	<div class="display-help">
		Currently we do not support emailing account information or password recovery options.
		Please contact Shaun Wallace at the University of Rhode Island (shaun.wallace[at]uri.edu) for any account help.
		<hr class="soft-line" />
		<i>We will not share your email or personal information with 3rd parties.</i>
	</div>

	<Logos />
</div>
