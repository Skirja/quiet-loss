<script lang="ts">
	import { ai } from './connect.svelte.js';

	/** Who answers, always in sight while an account is in use. */
	let { onopen }: { onopen: () => void } = $props();
</script>

<p class="account">
	<span>{ai.name}, as reported by your account</span>
	<button class="btn-link" onclick={onopen}>Change or disconnect</button>
	{#if ai.lastUsage?.meta && ai.lastUsage.meta.cacheRead !== null}
		<span class="cache">
			Last answer: {ai.lastUsage.meta.cacheRead} tokens read from cache, {ai.lastUsage.meta
				.cacheWrite === null
				? 'writes not reported'
				: `${ai.lastUsage.meta.cacheWrite} written`}
		</span>
	{/if}
</p>

<style>
	.account {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0 1rem;
		font-size: 0.9375rem;
	}
	.cache {
		flex-basis: 100%;
		text-align: center;
	}
</style>
