<script lang="ts">
	import { studyItems, type Item, type Side } from '@quiet-loss/engine';

	let {
		button,
		busy = false,
		onpick
	}: { button: string; busy?: boolean; onpick: (item: Item, side: Side) => void } = $props();
	const items = studyItems('wide');
	let id = $state(items[0]?.id ?? '');
	let side = $state<Side>('buyer');
	const item = $derived(items.find((i) => i.id === id));
</script>

<form
	class="paper"
	onsubmit={(e) => {
		e.preventDefault();
		if (item) onpick(item, side);
	}}
>
	<fieldset>
		<legend>I want to</legend>
		<div class="sides">
			{#each [['buyer', 'Buy'], ['seller', 'Sell']] as const as [value, label] (value)}
				<label class={[side === value && 'on']}>
					<input type="radio" name="side" {value} bind:group={side} />{label}
				</label>
			{/each}
		</div>
	</fieldset>
	<div>
		<label class="title" for="item">What?</label>
		<select id="item" bind:value={id}>
			{#each items as choice (choice.id)}<option value={choice.id}>{choice.name}</option>{/each}
		</select>
		<p>{item?.description}</p>
	</div>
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
	legend,
	.title {
		display: block;
		padding-bottom: 0.4rem;
		font-size: 1.1875rem;
		font-weight: 700;
	}
	.sides {
		display: flex;
		gap: 0.6rem;
	}
	.sides label {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 7rem;
		min-height: 48px;
		border: 2px solid var(--ink);
		border-radius: 8px;
		font-weight: 650;
		cursor: pointer;
	}
	.sides input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	.sides .on {
		background: var(--ink);
		color: var(--bulb);
	}
	.sides label:has(:focus-visible) {
		outline: 3px solid var(--ink);
		outline-offset: 3px;
	}
	select {
		min-height: 48px;
		max-width: 100%;
		padding: 0 0.6rem;
		border: 2px solid var(--ink);
		border-radius: 6px;
		background: #fff;
	}
	p {
		padding-top: 0.5rem;
	}
</style>
