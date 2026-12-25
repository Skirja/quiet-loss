<script lang="ts">
	import { onMount } from 'svelte';
	import { ai } from './connect.svelte.js';
	import { hasConsent } from './consent.js';
	import ConnectSheet from './ConnectSheet.svelte';

	/** In the header of every page that uses an AI: connect one, or see which one is connected. */
	let sheet = $state(false);
	onMount(() => void (hasConsent() && ai.start()));
	const name = $derived(ai.connected ? (ai.name.split(',')[0] ?? 'Your AI') : null);
</script>

<button
	class="btn"
	aria-label={name ? `Your AI: ${name}` : 'Connect AI'}
	onclick={() => (sheet = true)}
>
	{#if name}<i aria-hidden="true"></i>{/if}<span>{name ?? 'Connect AI'}</span>
</button>

{#if sheet}<ConnectSheet
		cost="Each game says how many answers it can use."
		onclose={() => (sheet = false)}
		onready={() => (sheet = false)}
	/>{/if}

<style>
	.btn {
		min-height: 44px;
		padding: 0.35rem 0.95rem;
		white-space: nowrap;
	}
	span {
		max-width: 9rem;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	i {
		width: 0.65rem;
		aspect-ratio: 1;
		border: 2px solid var(--ink);
		border-radius: 50%;
		background: #7ed08f;
	}
	@media (max-width: 640px) {
		.btn {
			padding: 0.35rem 0.7rem;
			font-size: 0.9375rem;
		}
		span {
			max-width: 6rem;
		}
	}
</style>
