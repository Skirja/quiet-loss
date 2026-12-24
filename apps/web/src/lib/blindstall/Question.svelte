<script lang="ts">
	import type { Guess } from '@quiet-loss/engine';
	import { FAIRNESS, SURE } from '#lib/text.js';

	let {
		last,
		onanswer
	}: { last: boolean; onanswer: (fairness: number, guess: Guess, confidence: number) => void } =
		$props();

	let fairness = $state<number | null>(null);
	let guess = $state<Guess | null>(null);
	let confidence = $state<number | null>(null);
	const ready = $derived(fairness !== null && guess !== null && confidence !== null);

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (fairness !== null && guess !== null && confidence !== null)
			onanswer(fairness, guess, confidence);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		if (/^[1-7]$/.test(event.key)) fairness = Number(event.key);
		else if (event.key.toLowerCase() === 's') guess = 'strong';
		else if (event.key.toLowerCase() === 'w') guess = 'small';
	}
</script>

<svelte:window {onkeydown} />

<form class="paper" onsubmit={submit}>
	<fieldset>
		<legend>How fair was this deal?</legend>
		<div class="scale">
			{#each FAIRNESS as label, i (i)}
				<label class={['step', fairness === i + 1 && 'on']}>
					<input
						type="radio"
						name="fairness"
						value={i + 1}
						bind:group={fairness}
						aria-label={label ? `${i + 1}, ${label}` : String(i + 1)}
					/>
					<span class="num" aria-hidden="true">{i + 1}</span>
				</label>
			{/each}
		</div>
		<div class="ends" aria-hidden="true">
			<span>{FAIRNESS[0]}</span><span>{FAIRNESS[3]}</span><span>{FAIRNESS[6]}</span>
		</div>
	</fieldset>

	<fieldset>
		<legend>Who was working for you?</legend>
		<div class="two">
			{#each [['strong', 'The stronger agent'], ['small', 'The smaller agent']] as const as [value, label] (value)}
				<label class={['choice', guess === value && 'on']}>
					<input type="radio" name="guess" {value} bind:group={guess} />{label}
				</label>
			{/each}
		</div>
	</fieldset>

	<fieldset>
		<legend>How sure are you?</legend>
		<div class="three">
			{#each SURE as label, i (label)}
				<label class={['choice', confidence === i + 1 && 'on']}>
					<input type="radio" name="confidence" value={i + 1} bind:group={confidence} />{label}
				</label>
			{/each}
		</div>
	</fieldset>

	<div class="end">
		<button class="btn btn-main" disabled={!ready}>{last ? 'Lift the curtain' : 'Next'}</button>
		<p class="keys">
			Keys: <kbd>1</kbd> to <kbd>7</kbd> for fairness, <kbd>S</kbd> stronger, <kbd>W</kbd> smaller.
		</p>
	</div>
</form>

<style>
	form {
		display: grid;
		gap: 1.5rem;
		max-width: 40rem;
		margin-inline: auto;
	}
	legend {
		padding: 0 0 0.6rem;
		font-size: 1.25rem;
		font-weight: 700;
	}
	input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	label {
		position: relative;
		cursor: pointer;
		border: 2px solid var(--ink);
	}
	label:hover {
		background: color-mix(in srgb, var(--card) 40%, var(--bulb));
	}
	label.on {
		background: var(--ink);
		color: var(--bulb);
	}
	label:has(:focus-visible) {
		outline: 3px solid var(--ink);
		outline-offset: 3px;
	}
	.scale {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 0.35rem;
	}
	.step {
		display: grid;
		place-items: center;
		min-height: 48px;
		border-radius: 4px;
	}
	.ends {
		display: grid;
		grid-template-columns: 1fr 1fr 1fr;
		font-size: 0.9375rem;
		padding-top: 0.35rem;
	}
	.ends :nth-child(2) {
		text-align: center;
	}
	.ends :nth-child(3) {
		text-align: right;
	}
	.two,
	.three {
		display: grid;
		gap: 0.6rem;
		grid-template-columns: 1fr 1fr;
	}
	.three {
		grid-template-columns: repeat(3, 1fr);
	}
	.choice {
		display: grid;
		place-items: center;
		min-height: 60px;
		padding: 0.4rem 0.6rem;
		border-radius: 8px;
		font-weight: 650;
		line-height: 1.2;
		text-align: center;
	}
	.three .choice {
		min-height: 48px;
	}
	.end {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.5rem;
	}
	.keys {
		font-size: 0.9375rem;
	}
	kbd {
		font: 500 0.875em var(--mono);
		padding: 0.1em 0.4em;
		border: 1px solid var(--ink);
		border-radius: 4px;
	}
	@media (max-width: 440px) {
		.scale {
			gap: 0;
			margin-inline: -0.35rem;
		}
		.step {
			min-width: 44px;
			margin-left: -2px;
			border-radius: 0;
		}
	}
	@media (hover: none) {
		.keys {
			display: none;
		}
	}
</style>
