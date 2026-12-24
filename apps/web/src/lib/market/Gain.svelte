<script lang="ts">
	import { coins, share, surplus, type End, type Side } from '@quiet-loss/engine';

	/** What a deal was worth, said from the side of the person reading it. */
	let { side, limits, end }: { side: Side; limits: { floor: number; cap: number }; end: End } =
		$props();

	const gain = $derived(surplus(side, limits, end));
	const part = $derived(limits.cap > limits.floor ? share(side, limits, end) : null);
</script>

<p class="big">
	{#if gain === 0}{side === 'buyer' ? 'You paid' : 'You got'} exactly your limit.
	{:else if side === 'buyer'}You paid {coins(gain)} less than your limit.
	{:else}You got {coins(gain)} more than your limit.{/if}
</p>
{#if part !== null}<p>
		That is {Math.round(part * 100)}% of the space between the two limits.
	</p>{/if}

<style>
	.big {
		font-size: 1.5rem;
		font-weight: 700;
	}
</style>
