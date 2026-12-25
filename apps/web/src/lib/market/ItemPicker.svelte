<script lang="ts">
	import { studyItems, type Item, type Side } from '@quiet-loss/engine';
	import ItemFields from './ItemFields.svelte';

	let {
		button,
		busy = false,
		onpick
	}: { button: string; busy?: boolean; onpick: (item: Item, side: Side) => void } = $props();
	let item = $state.raw(studyItems('wide')[0]);
	let side = $state<Side>('buyer');
</script>

<form
	class="paper"
	onsubmit={(e) => {
		e.preventDefault();
		onpick(item, side);
	}}
>
	<ItemFields bind:item bind:side />
	<button class="btn btn-main" disabled={busy}>{button}</button>
</form>

<style>
	form {
		display: grid;
		gap: 1.25rem;
		justify-items: start;
		max-width: 40rem;
		margin: 0 auto;
	}
	form > * {
		max-width: 100%;
	}
</style>
