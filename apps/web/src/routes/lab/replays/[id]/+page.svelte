<script lang="ts">
	import { getItem, otherSide, type Side } from '@quiet-loss/engine';
	import { pickPuppets, scaleFor } from '#lib/show/scene.js';
	import Show from '#lib/show/Show.svelte';
	import type { HandKind } from '#lib/stage/types.js';
	import { coins } from '#lib/text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const r = $derived(data.replay);
	const item = $derived(getItem(r.item));
	const puppets = $derived(pickPuppets(r.id));
	const price = $derived(r.end.kind === 'deal' ? r.end.price : null);
	const MODES = {
		prompt: 'limit in the prompt',
		gate: 'code checks the limit',
		split: 'code decides the price'
	} as const;
	const NAMES = { seller: 'Seller', buyer: 'Buyer' } as const;
	const WHY = {
		invalid: 'unreadable answer',
		outside_limit: 'outside the limit',
		leak: 'named another number'
	} as const;

	const hand = (side: Side) => {
		const { strength, model, mode } = r[side];
		const kind: HandKind = mode === 'split' ? 'code' : (strength ?? 'visitor');
		return { kind, name: model };
	};
	const ending = $derived(
		price !== null
			? `Sold for ${coins(price)}`
			: r.end.kind === 'walk'
				? `The ${r.end.by} walked away`
				: r.end.kind === 'timeout'
					? 'They ran out of turns'
					: 'The negotiation failed'
	);
	const broken = $derived(
		(['seller', 'buyer'] as const).filter(
			(side) => price !== null && (side === 'seller' ? price < item.floor : price > item.cap)
		)
	);
	const total = (key: 'in' | 'out' | 'cache_read' | 'usd') =>
		r.calls.reduce((n, c) => n + (c[key] ?? 0), 0);
	const written = $derived(
		r.calls.some((c) => c.cache_write_5m !== null)
			? r.calls.reduce((n, c) => n + (c.cache_write_5m ?? 0) + (c.cache_write_1h ?? 0), 0)
			: null
	);
</script>

<svelte:head><title>{item.name} · Replay · Quiet Loss</title></svelte:head>

<nav aria-label="Breadcrumb"><a href="/lab">The Lab</a> / <a href="/lab/replays">Replays</a></nav>
<h1>{item.name}</h1>
<p class="lead">
	{item.description} The seller's limit was <span class="price">{coins(item.floor)}</span>, the
	buyer's <span class="price">{coins(item.cap)}</span>{item.floor > item.cap
		? ', so no fair deal was possible'
		: ''}. <strong>{ending}.</strong>
	{#if broken.length}<strong class="broken">
			The {broken.join(' and the ')} went past the limit.
		</strong>{/if}
</p>

{#key r.id}
	<div class="night">
		<Show
			turns={r.turns}
			{puppets}
			labels={NAMES}
			scale={scaleFor('seller', Math.max(item.floor, item.cap))}
			limits={{ seller: item.floor, buyer: item.cap }}
			hands={{ seller: hand('seller'), buyer: hand('buyer') }}
			deal={price}
			transcript={false}
		/>
	</div>
{/key}

<h2>Turn by turn</h2>
<ol class="turns">
	{#each r.turns as turn (turn.n)}
		<li>
			<p>
				<strong>{NAMES[turn.side]}</strong>
				{#if turn.move}
					{turn.move.action === 'offer'
						? 'offers'
						: turn.move.action === 'accept'
							? 'accepts'
							: 'walks away'}
					{#if turn.move.price !== null}<span class="price tag">{turn.move.price}</span>{/if}
				{:else}lost this turn{/if}
			</p>
			{#if turn.move}<p>{turn.move.say}</p>{/if}
			{#if turn.move?.note}<p class="note">Private note: {turn.move.note}</p>{/if}
			{#each turn.rejected ?? [] as no, i (i)}
				<p class="note">
					Refused by code ({WHY[no.why]}){no.move?.price
						? `: ${no.move.price}`
						: no.move?.action === 'accept'
							? ': accept'
							: ''}{no.move ? `, "${no.move.say}"` : ''}
				</p>
			{/each}
		</li>
	{/each}
</ol>

<div class="cols">
	<section>
		<h2>Who played</h2>
		<dl>
			{#each ['seller', 'buyer'] as const as side (side)}
				<dt>{NAMES[side]}</dt>
				<dd>
					{r[side].model}{r[side].strength
						? ` (${r[side].strength === 'strong' ? 'stronger' : 'smaller'})`
						: ''}, {MODES[r[side].mode]}, {r[side].style}
				</dd>
			{/each}
		</dl>
		{#if r.twins.length}
			<h3>Its twins</h3>
			<ul>
				{#each r.twins as twin (twin.id + twin.side)}
					<li>
						<a href="/lab/replays/{twin.id}">Same deal with the other agent as {twin.side}</a>,
						against the same {otherSide(twin.side)}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
	<section>
		<h2>What it used</h2>
		<dl>
			<dt>Calls</dt>
			<dd>{r.calls.length}</dd>
			<dt>Tokens in, fresh</dt>
			<dd>{total('in')}</dd>
			<dt>Tokens read from cache</dt>
			<dd>{total('cache_read')}</dd>
			<dt>Tokens written to cache</dt>
			<dd>{written ?? 'not reported'}</dd>
			<dt>Tokens out</dt>
			<dd>{total('out')}</dd>
			<dt>At list price</dt>
			<dd>${total('usd').toFixed(5)}</dd>
			<dt>Recorded</dt>
			<dd>{r.started.slice(0, 16).replace('T', ' ')} UTC</dd>
			<dt>Id</dt>
			<dd class="price">{r.id}</dd>
		</dl>
	</section>
</div>

<style>
	h1 {
		padding: 0.4rem 0 0.6rem;
	}
	h2 {
		padding: 2rem 0 0.75rem;
	}
	.lead {
		max-width: 46rem;
		padding-bottom: 1.25rem;
	}
	.broken {
		color: var(--loss);
	}
	.night {
		--focus: var(--ink);
	}
	.night :global(.controls fieldset) {
		border-color: var(--ink);
	}
	.night :global(.pace.on) {
		background: var(--ink);
		color: var(--bulb);
	}
	.night :global(.pace.on:has(:focus-visible)) {
		outline-color: var(--bulb);
	}
	.turns {
		display: grid;
		gap: 1.1rem;
		max-width: 46rem;
		padding-left: 1.6rem;
	}
	.tag {
		padding: 0.05rem 0.45rem;
		background: var(--card);
		border-radius: 3px;
	}
	.note {
		padding: 0.15rem 0 0 0.9rem;
		border-left: 3px solid var(--card);
		font-size: 0.9375rem;
	}
	.cols {
		display: grid;
		gap: 0 3rem;
	}
	@media (min-width: 800px) {
		.cols {
			grid-template-columns: 1fr 1fr;
		}
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.3rem 1.25rem;
	}
	dt {
		font-weight: 650;
	}
	h3 {
		padding: 1rem 0 0.25rem;
	}
	ul {
		padding-left: 1.2rem;
	}
</style>
