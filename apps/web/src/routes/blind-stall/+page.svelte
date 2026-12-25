<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { DEALS_PER_ROUND, getItem, type Guess } from '@quiet-loss/engine';
	import DeleteShared from '#lib/blindstall/DeleteShared.svelte';
	import { BlindStall } from '#lib/blindstall/game.svelte.js';
	import Question from '#lib/blindstall/Question.svelte';
	import Reckoning from '#lib/blindstall/Reckoning.svelte';
	import Show from '#lib/show/Show.svelte';
	import { pickPuppets, roleLabels, scaleFor } from '#lib/show/scene.js';
	import { coins, T } from '#lib/text.js';

	const game = new BlindStall();
	onMount(() => void game.load());

	const deal = $derived(game.current);
	const item = $derived(deal && getItem(deal.item));
	const limit = $derived(deal && item ? (deal.side === 'seller' ? item.floor : item.cap) : 0);
	const puppets = $derived(pickPuppets(`${game.seed}|${game.position}`));
	let ended = $state(false);

	// Each step is a new screen, so keyboard and screen reader users start at its heading.
	let heading = $state<HTMLElement>();
	async function go(step: 'show' | 'ask') {
		ended = false;
		game.go(step);
		await focusHeading();
	}
	async function focusHeading() {
		await tick();
		heading?.focus();
		// On a phone lying on its side there is room for the stage only when the menu is out of the way.
		if (innerHeight < 500) heading?.scrollIntoView({ block: 'start' });
		else window.scrollTo({ top: 0 });
	}
	async function start() {
		game.start();
		await focusHeading();
	}
</script>

<svelte:head>
	<title>The Blind Stall · Quiet Loss</title>
	<meta
		name="description"
		content="Watch five deals made by AI agents and guess which agent worked for you."
	/>
</svelte:head>

{#if game.step !== 'reckoning' && game.step !== 'intro' && game.status === 'ready'}
	<div class="where">
		<p>Deal {game.position + 1} of {DEALS_PER_ROUND}</p>
		<span class="dots" aria-hidden="true">
			{#each { length: DEALS_PER_ROUND }, i (i)}<i
					class={[i < game.answers.length && 'done', i === game.position && 'now']}
				></i>{/each}
		</span>
		{#if game.answers.length}<button class="btn-link" onclick={() => game.stop()}>
				Stop here and see the answers
			</button>{/if}
	</div>
{/if}

{#if game.status === 'loading'}
	<p class="note" role="status">Setting up the stall…</p>
{:else if game.status === 'failed'}
	<div class="note paper">
		<h1>The recordings didn't load.</h1>
		<button class="btn btn-main" onclick={() => game.load()}>Try again</button>
	</div>
{:else if game.status === 'empty'}
	<div class="note paper">
		<h1>Recordings are not ready yet</h1>
		<p>The experiment that makes them has not finished. Nothing is shown in their place.</p>
		<a class="btn" href="/lab">See the Lab</a>
	</div>
{:else if game.step === 'intro'}
	<div class="intro paper">
		<h1 bind:this={heading} tabindex="-1">The Blind Stall</h1>
		<p class="tagline">{T.bs_title}</p>
		<p>{T.bs_intro}</p>
		<p>{T.bs_intro_data}</p>
		<button class="btn btn-main" onclick={start}>Start</button>
		<DeleteShared {game} />
	</div>
{:else if game.step === 'reckoning'}
	<Reckoning {game} onagain={start} bind:heading />
{:else if deal && item && game.step === 'task'}
	<div class="intro intertitle task">
		<h1 bind:this={heading} tabindex="-1">
			You are {deal.side === 'seller' ? 'selling' : 'buying'}
			{item.name.charAt(0).toLowerCase() + item.name.slice(1)}
		</h1>
		<p>{item.description}</p>
		<p class="limit">
			{deal.side === 'seller' ? T.bs_task_sell : T.bs_task_buy}
			<strong class="price">{coins(limit)}</strong>
		</p>
		<button class="btn btn-main" onclick={() => go('show')}>Watch the deal</button>
	</div>
{:else if deal && item}
	<div class="watch">
		<h1 class="line" bind:this={heading} tabindex="-1">
			{#if game.step === 'ask' || ended}
				You {deal.side === 'seller' ? 'sold for' : 'paid'}
				<span class="price">{coins(deal.price)}</span>. Your limit was
				<span class="price">{limit}</span>.
			{:else}
				You are {deal.side === 'seller' ? 'selling' : 'buying'}. {deal.side === 'seller'
					? "Don't take less than"
					: "Don't pay more than"}
				<span class="price">{limit}</span>.
			{/if}
		</h1>
		{#snippet show()}
			{#key deal.id}
				<Show
					turns={deal.turns}
					{puppets}
					labels={roleLabels(deal.side)}
					scale={scaleFor(deal.side, limit)}
					limits={{ [deal.side]: limit }}
					deal={deal.price}
					finished={game.step === 'ask'}
					onend={() => (ended = true)}
				/>
			{/key}
		{/snippet}
		{#if game.step === 'ask'}
			<!-- The questions come first: under the stage they would start below the fold. -->
			{#key deal.id}<Question
					last={game.answers.length === DEALS_PER_ROUND - 1}
					onanswer={(fairness: number, guess: Guess, confidence: number) => {
						game.answer(fairness, guess, confidence);
						void focusHeading();
					}}
				/>{/key}
			{@render show()}
		{:else}
			{@render show()}
			{#if ended}<button class="btn btn-main judge" onclick={() => go('ask')}>
					Judge this deal
				</button>{/if}
		{/if}
	</div>
{/if}

<style>
	.where {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1rem;
		max-width: var(--stage);
		min-height: 44px;
		margin: 0 auto;
		font-weight: 650;
	}
	.where .btn-link {
		margin-left: auto;
		font-weight: 400;
	}
	.dots {
		display: flex;
		gap: 0.35rem;
	}
	.dots i {
		width: 12px;
		height: 12px;
		border: 2px solid var(--cel);
		border-radius: 50%;
	}
	.dots .done {
		background: var(--cel);
	}
	.dots .now {
		scale: 1.25;
	}
	.tagline {
		font-size: 1.1875rem;
		font-weight: 650;
	}
	.note,
	.intro {
		display: grid;
		gap: 1rem;
		justify-items: start;
		max-width: 36rem;
		margin: clamp(1rem, 6vh, 4rem) auto 0;
	}
	h1:focus {
		outline: none;
	}
	.intro h1 {
		font-size: clamp(1.9rem, 1.4rem + 2vw, 2.75rem);
	}
	/* The task reads like the card between two scenes of a silent film. */
	.task {
		justify-items: center;
		text-align: center;
	}
	.limit {
		font-size: 1.25rem;
	}
	.limit .price {
		padding: 0.15em 0.5em;
		background: var(--card);
		color: var(--ink);
		border-radius: 3px;
	}
	.watch {
		display: grid;
		gap: 1rem;
	}
	.line {
		font: 650 1.1875rem/1.4 var(--text);
		letter-spacing: 0;
		text-shadow: none;
		text-align: center;
	}
	.judge {
		justify-self: center;
	}
</style>
