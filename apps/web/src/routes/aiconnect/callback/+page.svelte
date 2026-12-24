<script lang="ts">
	import { onMount } from 'svelte';

	// Finishes an OpenRouter or TensorPass sign-in, then this window closes or goes back by itself.
	onMount(async () => {
		const { finishSignIn } = await import('@tensorpass/aiconnect/callback');
		finishSignIn();
	});
</script>

<svelte:head>
	<title>Signing in · Quiet Loss</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<p>Finishing your sign-in. This window closes by itself.</p>
