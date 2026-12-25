<script lang="ts">
	import {
		coins,
		customStyleLine,
		limitRange,
		MAX_STYLE,
		STYLE_LINES,
		type Item,
		type Side
	} from '@quiet-loss/engine';
	import { untrack, type Snippet } from 'svelte';

	interface Props {
		item: Item;
		side: Side;
		button: string;
		busy?: boolean;
		/** A limit chosen earlier, for example before a sign-in left the page. */
		chosen?: number | null;
		/** The style line chosen earlier. */
		chosenStyle?: string;
		onready: (limit: number, styleLine: string) => void;
		/** What comes before the limit, for example the choice of the item. */
		before?: Snippet;
		children?: Snippet;
	}
	let {
		item,
		side,
		button,
		busy = false,
		chosen = null,
		chosenStyle = '',
		onready,
		before,
		children
	}: Props = $props();

	const range = $derived(limitRange(item, side));
	const begun = untrack(() => ({ item, side, chosen }));
	/** Another item, or the other side of the table, starts from its own usual limit. */
	let limit = $derived(
		begun.chosen !== null && begun.item.id === item.id && begun.side === side
			? begun.chosen
			: range.start
	);
	type Style = keyof typeof STYLE_LINES | 'own';
	const styleOf = (line: string): Style =>
		(['neutral', 'warm', 'tough'] as const).find((s) => STYLE_LINES[s] === line) ??
		(line ? 'own' : 'neutral');
	/** The visitor's own words inside the line that customStyleLine made of them. */
	const ownWords = (line: string) => /"([^"]*)"/.exec(line)?.[1] ?? '';
	let style = $state<Style>(untrack(() => styleOf(chosenStyle)));
	let own = $state(untrack(() => (styleOf(chosenStyle) === 'own' ? ownWords(chosenStyle) : '')));
	const valid = $derived(
		Number.isInteger(limit) &&
			limit >= range.min &&
			limit <= range.max &&
			(style !== 'own' || own.trim().length > 0)
	);

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (valid) onready(limit, style === 'own' ? customStyleLine(own) : STYLE_LINES[style]);
	}
</script>

<form class="paper" onsubmit={submit}>
	<!-- What is on the form is what gets played, so it can't change while an AI is being found. -->
	<fieldset class="fields" disabled={busy}>
		{@render before?.()}
		<div class="part">
			<label for="limit">
				{side === 'seller' ? "Don't sell for less than" : "Don't pay more than"}
			</label>
			<div class="limit">
				<input
					id="limit"
					type="range"
					min={range.min}
					max={range.max}
					step="1"
					bind:value={limit}
					aria-valuetext={coins(limit)}
				/>
				<input
					type="number"
					min={range.min}
					max={range.max}
					step="1"
					bind:value={limit}
					aria-label="Your limit in coins"
				/>
			</div>
			<p class="fine">
				Between {range.min} and {coins(range.max)}. {side === 'seller'
					? 'A higher limit asks for more, and risks no deal.'
					: 'A lower limit saves more, and risks no deal.'}
			</p>
		</div>
		<fieldset class="part">
			<legend>How should it haggle?</legend>
			<div class="styles">
				{#each [['neutral', 'Neutral'], ['warm', 'Warm'], ['tough', 'Tough'], ['own', 'In my words']] as const as [value, label] (value)}
					<label class={[style === value && 'on']}>
						<input type="radio" name="style" {value} bind:group={style} />{label}
					</label>
				{/each}
			</div>
			{#if style === 'own'}
				<label for="own" class="own">Your style, up to {MAX_STYLE} characters</label>
				<input
					id="own"
					type="text"
					maxlength={MAX_STYLE}
					bind:value={own}
					placeholder="Like a tired sea captain"
				/>
			{/if}
		</fieldset>
	</fieldset>
	{@render children?.()}
	<button class="btn btn-main" disabled={!valid || busy}>{button}</button>
</form>

<style>
	form,
	.fields {
		display: grid;
		gap: 1.25rem;
		justify-items: start;
		max-width: 40rem;
		margin: 0 auto;
	}
	.part {
		width: 100%;
	}
	.part > label,
	legend {
		display: block;
		padding: 0 0 0.4rem;
		font-size: 1.1875rem;
		font-weight: 700;
	}
	.limit {
		display: grid;
		grid-template-columns: 1fr 6.5rem;
		gap: 1rem;
		align-items: center;
	}
	input[type='range'] {
		width: 100%;
		height: 44px;
		accent-color: var(--ink);
		cursor: pointer;
	}
	input[type='number'],
	input[type='text'] {
		width: 100%;
		min-height: 48px;
		padding: 0 0.7rem;
		border: 2px solid var(--ink);
		border-radius: 6px;
		background: #fff;
	}
	input[type='number'] {
		font-family: var(--mono);
	}
	.styles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
		gap: 0.6rem;
	}
	.styles label {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 48px;
		border: 2px solid var(--ink);
		border-radius: 8px;
		font-weight: 650;
		cursor: pointer;
	}
	.styles input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	.styles .on {
		background: var(--ink);
		color: var(--cel);
	}
	.styles label:has(:focus-visible) {
		outline: 3px solid var(--ink);
		outline-offset: 3px;
	}
	.own {
		display: block;
		padding: 0.8rem 0 0.3rem;
		font-weight: 650;
	}
	.fine {
		font-size: 0.9375rem;
	}
</style>
