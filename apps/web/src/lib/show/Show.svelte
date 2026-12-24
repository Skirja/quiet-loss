<script lang="ts">
	import { onMount } from 'svelte';
	import type { Side } from '@quiet-loss/engine';
	import type { HandKind, PuppetId } from '#lib/stage/types.js';
	import Stage from '#lib/stage/Stage.svelte';
	import { deal as dealSound, overture, tap } from '#lib/stage/sound.js';
	import { buildScene, turnText, type ShownTurn } from './scene.js';

	interface Props {
		turns: ShownTurn[];
		puppets: Record<Side, PuppetId>;
		labels: Record<Side, string>;
		scale: { min: number; max: number };
		limits?: Partial<Record<Side, number | null>>;
		hands?: Partial<Record<Side, { kind: HandKind; name: string } | null>>;
		deal: number | null;
		/** Shown on the stage's corner, so a recording never passes for something live. */
		badge?: string;
		/** Start with every turn already played. */
		finished?: boolean;
		/** Turn off where the page already prints every sentence. */
		transcript?: boolean;
		onend?: () => void;
	}
	let {
		turns,
		puppets,
		labels,
		scale,
		limits,
		hands,
		deal,
		badge = 'Recording',
		finished = false,
		transcript = true,
		onend
	}: Props = $props();

	type Pace = 'step' | '1' | '2';
	// The show begins from its props once. A new recording gets a new component through {#key}.
	// svelte-ignore state_referenced_locally
	let shown = $state(finished ? turns.length : 0);
	let pace = $state<Pace>('1');
	let skipped = $state(false);

	const over = $derived(shown >= turns.length);
	const scene = $derived(
		buildScene({
			turns,
			shown,
			puppets,
			labels,
			scale,
			deal,
			...(limits ? { limits } : {}),
			...(hands ? { hands } : {})
		})
	);

	onMount(() => {
		if (!finished) overture();
	});

	/** Long enough to read the line that is on stage, about 15 characters a second at 1x. */
	const readingTime = (turn: ShownTurn | undefined) =>
		turn ? 900 + Math.min(5200, (turn.move?.say.length ?? 10) * 42) : 500;

	function advance() {
		if (over) return;
		shown++;
		const price = turns[shown - 1]?.move?.price;
		if (price) tap((price - scale.min) / (scale.max - scale.min));
		if (shown === turns.length) {
			if (deal !== null) dealSound();
			onend?.();
		}
	}

	function skip() {
		skipped = true;
		if (over) return;
		shown = turns.length;
		onend?.();
	}

	$effect(() => {
		if (pace === 'step' || over) return;
		const timer = setTimeout(advance, readingTime(turns[shown - 1]) / Number(pace));
		return () => clearTimeout(timer);
	});

	function onkeydown(event: KeyboardEvent) {
		// Once it is over, Space scrolls the page again.
		if (over || (event.key !== ' ' && event.key !== 'Enter')) return;
		// Buttons, links and radios keep their own keys.
		if (
			event.target instanceof Element &&
			event.target.closest('button, a, input, textarea, select, summary')
		)
			return;
		event.preventDefault();
		advance();
	}
</script>

<svelte:window {onkeydown} />

<section class="show" aria-label="The negotiation">
	<!-- A tap anywhere on the stage moves on. The Next line button does the same for the keyboard. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="stage" onclick={advance}>
		<Stage {scene} mode="full" />
		<span class="badge">{badge}</span>
	</div>

	{#if !over}
		<div class="controls">
			<fieldset>
				<legend class="visually-hidden">Speed</legend>
				{#each [['step', 'Step'], ['1', '1×'], ['2', '2×']] as const as [value, label] (value)}
					<label class={['pace', pace === value && 'on']}>
						<input type="radio" name="pace" {value} bind:group={pace} />{label}
					</label>
				{/each}
			</fieldset>
			<button class="btn" onclick={advance}>Next line</button>
			<button class="btn-link" onclick={skip}>Skip to end</button>
		</div>
	{/if}

	<ol
		class="visually-hidden"
		aria-live="polite"
		aria-relevant="additions"
		aria-label="What was said"
	>
		{#each turns.slice(0, shown) as turn (turn.n)}
			<li>{turnText(turn)}</li>
		{/each}
	</ol>

	{#if over && transcript}
		<details class="words" open={skipped}>
			<summary>Every word they said</summary>
			<ol>
				{#each turns as turn (turn.n)}
					<li>
						<strong>{labels[turn.side]}</strong>
						{#if turn.move?.price}<span class="price">{turn.move.price}</span>{/if}
						{turn.move?.say ?? 'lost the turn.'}
					</li>
				{/each}
			</ol>
		</details>
	{/if}
</section>

<style>
	.show {
		width: 100%;
		max-width: var(--stage);
		margin-inline: auto;
	}
	.stage {
		position: relative;
	}
	@media (max-height: 500px) and (min-width: 600px) {
		.stage {
			max-width: 726px;
			margin-inline: auto;
		}
	}
	.badge {
		position: absolute;
		top: 0.6rem;
		left: 0.6rem;
		padding: 0.1rem 0.6rem;
		background: var(--card);
		color: var(--ink);
		font-size: 0.875rem;
		font-weight: 650;
		border-radius: 3px;
		rotate: -2deg;
		pointer-events: none;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem 1rem;
		margin-top: 0.9rem;
	}
	fieldset {
		display: flex;
		border: 2px solid var(--cel);
		border-radius: 10px;
		overflow: clip;
	}
	.pace {
		display: grid;
		place-items: center;
		min-width: 52px;
		min-height: 44px;
		padding: 0 0.7rem;
		font-weight: 650;
		cursor: pointer;
	}
	.pace input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	.pace.on {
		background: var(--cel);
		color: var(--ink);
	}
	.pace:has(:focus-visible) {
		outline: 3px solid var(--cel);
		outline-offset: -7px;
	}
	.pace.on:has(:focus-visible) {
		outline-color: var(--ink);
	}
	.words {
		margin-top: 0.75rem;
		background: var(--wing);
		border-radius: 6px;
		padding: 0.25rem 1rem;
	}
	:global(.day) .words {
		background: #fff;
		border: 1px solid var(--ink);
	}
	summary {
		min-height: 44px;
		padding: 0.6rem 0;
		cursor: pointer;
		font-weight: 650;
	}
	.words ol {
		display: grid;
		gap: 0.6rem;
		padding: 0 0 0.8rem 1.4rem;
	}
</style>
