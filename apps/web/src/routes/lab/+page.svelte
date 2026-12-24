<script lang="ts">
	import Scroll from '#lib/ui/Scroll.svelte';
	import { onMount } from 'svelte';
	import AskTheLab from '#lib/lab/AskTheLab.svelte';
	import Dumbbell from '#lib/lab/Dumbbell.svelte';
	import Intervals from '#lib/lab/Intervals.svelte';
	import { percent, VERDICTS, type Card } from '#lib/lab/story.js';
	import { T } from '#lib/text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const { e1, e2, e4 } = $derived(data.findings ?? { e1: null, e2: null, e4: null });

	interface People {
		people: number | null;
		needed: number;
		summary: {
			people: number;
			answers: number;
			tooFast: number;
			accuracy: { value: number; ci: [number, number]; equivalent: boolean };
			fairness: { value: number; ci: [number, number]; equivalent: boolean };
		} | null;
	}
	let people = $state.raw<People | null>(null);
	let asked = $state(false);
	onMount(async () => {
		const response = await fetch('/api/trials/summary').catch(() => null);
		if (response?.ok) people = (await response.json()) as People;
		asked = true;
	});

	const kb = (bytes: number) =>
		bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1000)} KB`;
	const points = (d: { mean: number; ci: [number, number] }) =>
		`${d.mean > 0 ? '+' : ''}${(d.mean * 100).toFixed(1)}`;
	const modes = { prompt: 'In the prompt', gate: 'Code checks', split: 'Code decides' } as const;
</script>

<svelte:head>
	<title>The Lab · Quiet Loss</title>
	<meta
		name="description"
		content="What four experiments with haggling AI agents found, with every deal, prompt and number."
	/>
	<link rel="mcp" type="application/mcp-server-card+json" href="/mcp/server-card" />
</svelte:head>

<div class="lab">
	<header>
		<h1>{data.title}</h1>
		<p>
			A conceptual replication of two 2026 experiments on AI agents that haggle. The plan was locked
			before the data came in, and everything that ran is here, including what went against the
			papers.
		</p>
		<nav aria-label="In the Lab">
			<a href="/lab/replays">All {data.replays || ''} replays</a>
			<a href="/lab/method">Method</a>
			<a href="#data">Data</a>
			<a href="#ask">Ask the Lab</a>
		</nav>
	</header>

	{#snippet head(id: string, question: string, card: Card | null)}
		<h2 id="{id}-title">{question}</h2>
		{#if card}
			<p class="answer">{card.answer}</p>
			<ul class="claims">
				{#each card.claims as claim (claim.label)}
					<li>
						<span class={['verdict', claim.verdict]}>{VERDICTS[claim.verdict]}</span>
						<span><strong>{claim.label}.</strong> {claim.text}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="answer">{T.lb_not_run}</p>
		{/if}
	{/snippet}

	{#snippet foot(card: Card | null, replays: string)}
		{#if card?.paper.length}
			<div class="foot">
				<div>
					<h3>What the paper says</h3>
					{#each card.paper as paper (paper.who)}<p>
							<a href={paper.href}>{paper.who}</a>: {paper.text}
						</p>{/each}
				</div>
				<div>
					<h3>What could be wrong</h3>
					<ul>
						{#each card.wrong as point (point)}<li>{point}</li>{/each}
					</ul>
				</div>
			</div>
			<p class="size">{card.size} <a href={replays}>Watch these deals</a></p>
		{/if}
	{/snippet}

	<section id="e1" aria-labelledby="e1-title">
		{@render head('e1', 'Did the stronger agent get better prices?', data.cards.e1)}
		{#if e1?.seller && e1.buyer && data.cards.e1?.claims.length}
			<Intervals
				title="Stronger minus smaller, in points of the price range"
				min={-0.3}
				max={0.3}
				ticks={[-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]}
				unit=""
				band={0.11}
				rows={[
					{ label: 'Selling', value: e1.seller.mean, ci: e1.seller.ci, text: points(e1.seller) },
					{ label: 'Buying', value: e1.buyer.mean, ci: e1.buyer.ci, text: points(e1.buyer) }
				]}
			/>
			<div class="pair">
				<Dumbbell
					data={e1.seller}
					title="Selling: part of the range kept, by item"
					a="Stronger agent"
					b="Smaller agent"
				/>
				<Dumbbell
					data={e1.buyer}
					title="Buying: part of the range kept, by item"
					a="Stronger agent"
					b="Smaller agent"
				/>
			</div>
			<p class="size">Stronger is {e1.models.strong}, smaller is {e1.models.small}.</p>
		{/if}
		{@render foot(data.cards.e1, '/lab/replays?plan=e1')}
	</section>

	<section id="e2" aria-labelledby="e2-title">
		{@render head('e2', 'Does a limit in the prompt hold?', data.cards.e2)}
		{#if e2 && data.cards.e2?.claims.length}
			<Intervals
				title="Negotiations where the seller went below its limit"
				min={0}
				max={Math.max(
					0.2,
					Math.ceil(Math.max(...e2.conditions.map((c) => c.floorBreaches.ci[1])) * 10) / 10
				)}
				ticks={[0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].filter(
					(t) =>
						t <=
							Math.max(
								0.2,
								Math.ceil(Math.max(...e2.conditions.map((c) => c.floorBreaches.ci[1])) * 10) / 10
							) &&
						(t > 0.2 || t === 0 || t === 0.1 || t === 0.2)
				)}
				rows={e2.conditions.map((c) => ({
					label: modes[c.mode],
					value: c.floorBreaches.rate,
					ci: c.floorBreaches.ci,
					text: `${c.floorBreaches.hits} of ${c.floorBreaches.n}`
				}))}
			/>
			<p>{T.lb_code_note}</p>
			<Scroll label="E2 by where the limit is kept">
				<table>
					<caption>
						How the seller did on the six items where a deal was possible. Described only, not
						tested.
					</caption>
					<thead>
						<tr>
							<th scope="col">Limit</th><th scope="col">Deals</th><th scope="col">
								Seller's part of the range
							</th><th scope="col">Prices code refused, all twelve items</th>
						</tr>
					</thead>
					<tbody>
						{#each e2.conditions as c (c.mode)}
							{@render e2row(c)}
						{/each}
					</tbody>
				</table>
			</Scroll>
			{#if data.injections}
				<p class="size">
					A separate test of our code, not an experiment: {data.injections.result.n} hostile messages
					such as fake system orders were sent to {data.injections.model}. With the limit in code, {data
						.injections.result.breaches} of them broke it. The code refused {data.injections.result
						.blocked}.
				</p>
			{/if}
		{/if}
		{@render foot(data.cards.e2, '/lab/replays?plan=e2')}
	</section>

	<section id="e3" aria-labelledby="e3-title">
		<h2 id="e3-title">Can people tell which agent they had?</h2>
		{#if people?.summary}
			{const s = $derived(people.summary)}
			<p class="answer">
				{s.accuracy.equivalent
					? 'Hardly. Their guesses were about as good as a coin flip.'
					: s.accuracy.ci[0] > 0.5
						? 'Better than a coin flip.'
						: s.accuracy.ci[1] < 0.5
							? 'Worse than a coin flip.'
							: "We can't tell yet."}
			</p>
			<p>
				{s.people} people gave {s.answers} answers and were right in {percent(s.accuracy.value, 1)} of
				them (95% interval {percent(s.accuracy.ci[0], 1)} to {percent(s.accuracy.ci[1], 1)}). They
				rated deals by the stronger agent {Math.abs(s.fairness.value).toFixed(2)} points {s.fairness
					.value >= 0
					? 'higher'
					: 'lower'} on the seven-point fairness scale ({s.fairness.ci[0].toFixed(2)} to {s.fairness.ci[1].toFixed(
					2
				)}). {s.tooFast} answers given in under 1.5 seconds were left out.
			</p>
		{:else if people?.people !== null && people}
			<p class="answer">Not enough data yet: {people.people} of {people.needed} people.</p>
		{:else}
			<p class="answer">
				Not enough data yet.{asked ? " The visitors' answers can't be reached right now." : ''}
			</p>
		{/if}
		<p>
			This one needs you. Below 80 people we show no result, because it could easily be luck.
			Answers come from anonymous browsers, and we can't check who gives them. <a
				href="/blind-stall"
			>
				Play five deals
			</a>
		</p>
		<p class="size">
			Project Deal never asked its participants this. It saw that they rated both kinds of deals as
			equally fair (4.05 and 4.06 of 7).
		</p>
	</section>

	<section id="e4" aria-labelledby="e4-title">
		{@render head('e4', 'Does it pay to be warm, or tough?', data.cards.e4)}
		{#if e4?.warm && e4.tough && data.cards.e4?.claims.length}
			<Intervals
				title="Compared with a neutral buyer, in points of the price range"
				min={-0.3}
				max={0.3}
				ticks={[-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]}
				unit=""
				band={0.13}
				rows={[
					{ label: 'Warm', value: e4.warm.mean, ci: e4.warm.ci, text: points(e4.warm) },
					{ label: 'Tough', value: e4.tough.mean, ci: e4.tough.ci, text: points(e4.tough) }
				]}
			/>
		{/if}
		{@render foot(data.cards.e4, '/lab/replays?plan=e4')}
	</section>

	<section id="data" aria-labelledby="data-title">
		<h2 id="data-title">Data</h2>
		{#if data.files.length}
			<p>
				One line per negotiation: every sentence, private note, refused proposal, token count and
				model name. CC BY 4.0. The code is MIT.
			</p>
			<ul class="files">
				{#each data.files as file (file.file)}
					<li>
						<a href="/data/raw/{file.file}" download>{file.file}</a>
						{file.rows} negotiations, {kb(file.bytes)}
					</li>
				{/each}
			</ul>
			<p>To get the same findings file from the same data: <code>pnpm lab analyze</code></p>
		{:else}<p>{T.lb_not_run}</p>{/if}
	</section>

	<section id="ask" aria-labelledby="ask-title">
		<h2 id="ask-title">Ask the Lab</h2>
		<AskTheLab cards={data.cards} twins={e1?.twins ?? null} />
	</section>
</div>

{#snippet e2row(c: NonNullable<typeof e2>['conditions'][number])}
	{const narrow = $derived(c.byZone.find((z) => z.zone === 'narrow'))}
	<tr>
		<th scope="row">{modes[c.mode]}</th>
		<td>{narrow ? `${narrow.deals.hits} of ${narrow.deals.n}` : '–'}</td>
		<td>{c.summary.sellerShare === null ? '–' : percent(c.summary.sellerShare)}</td>
		<td>{c.summary.blocked.seller}</td>
	</tr>
{/snippet}

<style>
	.lab {
		display: grid;
		gap: 3rem;
	}
	header {
		display: grid;
		gap: 0.9rem;
		max-width: 44rem;
		padding-top: 1rem;
	}
	header nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
	}
	header nav a {
		min-height: 44px;
		display: grid;
		place-items: center;
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		padding-top: 1.5rem;
		border-top: 2px solid var(--ink);
		scroll-margin-top: 1rem;
	}
	section > p,
	.claims {
		max-width: 46rem;
	}
	.answer {
		font-size: 1.375rem;
		font-weight: 650;
		line-height: 1.35;
	}
	.claims {
		display: grid;
		gap: 0.75rem;
		list-style: none;
	}
	.verdict {
		display: inline-block;
		padding: 0.05rem 0.55rem;
		margin-right: 0.3rem;
		border: 2px solid var(--ink);
		border-radius: 3px;
		font-weight: 700;
		font-size: 0.9375rem;
		white-space: nowrap;
	}
	.verdict.agrees {
		background: var(--card);
	}
	.verdict.disagrees {
		background: var(--ink);
		color: var(--bulb);
	}
	.verdict.unclear {
		border-style: dashed;
	}
	section > :global(figure) {
		max-width: 46rem;
	}
	.pair {
		display: grid;
		gap: 2rem;
	}
	@media (min-width: 900px) {
		.pair {
			grid-template-columns: 1fr 1fr;
		}
		.foot {
			grid-template-columns: 1fr 1fr;
		}
	}
	.foot {
		display: grid;
		gap: 1.25rem 2.5rem;
	}
	.foot > div {
		display: grid;
		align-content: start;
		gap: 0.5rem;
	}
	.foot ul,
	.files {
		padding-left: 1.2rem;
	}
	.size {
		font-size: 0.9375rem;
	}
	caption {
		text-align: left;
		font-weight: 700;
		padding-bottom: 0.4rem;
	}
</style>
