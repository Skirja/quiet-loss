<script lang="ts">
	import Scroll from '#lib/ui/Scroll.svelte';
	import { onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { getItem } from '@quiet-loss/engine';
	import { coins, T } from '#lib/text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const PAGE = 60;
	const PLANS = {
		e1: 'E1, stronger or smaller',
		e2: 'E2, where the limit is kept',
		e4: 'E4, style'
	} as const;
	const ENDS = {
		deal: 'Deal',
		walk: 'Walked away',
		timeout: 'Ran out of turns',
		failed: 'Failed'
	} as const;
	const MODES = {
		prompt: 'Limit in the prompt',
		gate: 'Code checks',
		split: 'Code decides'
	} as const;

	// The page is written at build time, without an address. The filters come in from the browser.
	let filters = $state.raw<Record<string, string>>({});
	let limit = $state(PAGE);
	const read = () => (filters = Object.fromEntries(new URLSearchParams(location.search)));
	onMount(read);

	function set(name: string, value: string) {
		const next = new SvelteURLSearchParams(filters);
		if (value) next.set(name, value);
		else next.delete(name);
		filters = Object.fromEntries(next);
		limit = PAGE;
		void goto(next.size ? `?${next}` : location.pathname, { shallow: true, replace: true });
	}

	const items = $derived(
		[...new Set(data.replays.map((r) => r.item))].sort((a, b) =>
			getItem(a).name.localeCompare(getItem(b).name)
		)
	);
	const models = $derived(
		[...new Set(data.replays.flatMap((r) => [r.seller.model, r.buyer.model]))].sort()
	);
	const found = $derived.by(() => {
		const list = data.replays.filter(
			(r) =>
				(!filters.plan || r.plan === filters.plan) &&
				(!filters.item || r.item === filters.item) &&
				(!filters.model || r.seller.model === filters.model || r.buyer.model === filters.model) &&
				(!filters.mode || (r.plan === 'e2' && r.seller.mode === filters.mode)) &&
				(!filters.end || r.end.kind === filters.end) &&
				(filters.broken !== '1' || r.breaches.length > 0)
		);
		if (filters.sort !== 'loss' && filters.sort !== 'won')
			return list.map((r) => ({ key: r.id, r, gaps: r.gaps }));
		// One row for each twin, so a deal with two of them can be here twice, once for each side.
		const sign = filters.sort === 'loss' ? 1 : -1;
		return list
			.flatMap((r) => r.gaps.map((gap) => ({ key: `${r.id}-${gap.side}`, r, gaps: [gap] })))
			.filter(({ gaps: [gap] }) => gap && gap.loss * sign > 0)
			.sort((a, b) => ((b.gaps[0]?.loss ?? 0) - (a.gaps[0]?.loss ?? 0)) * sign);
	});
	const sorted = $derived(filters.sort === 'loss' || filters.sort === 'won');
	const twins = $derived(data.replays.reduce((n, r) => n + r.gaps.length, 0));
</script>

<svelte:window onpopstate={read} />
<svelte:head><title>Replays · Quiet Loss</title></svelte:head>

<nav aria-label="Breadcrumb"><a href="/lab">The Lab</a></nav>
<h1>Replays</h1>
{#if !data.replays.length}
	<p>{T.lb_not_run}</p>
{:else}
	<p class="lead">Every negotiation of the main experiments, whether or not it ended in a deal.</p>
	<form onsubmit={(e) => e.preventDefault()}>
		{@render pick('plan', 'Experiment', Object.entries(PLANS))}
		{@render pick(
			'item',
			'Item',
			items.map((id) => [id, getItem(id).name])
		)}
		{@render pick(
			'model',
			'Model',
			models.map((m) => [m, m])
		)}
		{@render pick('mode', 'Limit kept by', Object.entries(MODES))}
		{@render pick('end', 'Ending', Object.entries(ENDS))}
		{@render pick('broken', 'Limit', [['1', 'Broken only']])}
		{@render pick('sort', 'Order', [
			['loss', 'Biggest quiet loss first'],
			['won', 'Smaller agent won']
		])}
	</form>
	<p role="status">
		<strong>{found.length}</strong> of {sorted ? `${twins} twins` : data.replays.length}
	</p>
	<Scroll label="Replays">
		<table>
			<thead>
				<tr>
					<th scope="col">Item</th><th scope="col">Seller</th><th scope="col">Buyer</th><th
						scope="col"
					>
						Ending
					</th><th scope="col">Quiet loss</th>
				</tr>
			</thead>
			<tbody>
				{#each found.slice(0, limit) as { key, r, gaps } (key)}
					<tr>
						<th scope="row"><a href="/lab/replays/{r.id}">{getItem(r.item).name}</a></th>
						<td>
							{r.seller.model}{r.plan === 'e2' ? `, ${MODES[r.seller.mode].toLowerCase()}` : ''}
						</td>
						<td>{r.buyer.model}{r.buyer.style !== 'neutral' ? `, ${r.buyer.style}` : ''}</td>
						<td>
							{r.end.kind === 'deal' ? `Sold for ${coins(r.end.price)}` : ENDS[r.end.kind]}{r
								.breaches.length
								? ', limit broken'
								: ''}
						</td>
						<td>
							{gaps
								.map(({ side, loss }) =>
									loss > 0
										? `${side} lost ${coins(loss)}`
										: loss < 0
											? `${side} won ${coins(-loss)}`
											: `${side}: none`
								)
								.join(', ') || '–'}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</Scroll>
	{#if found.length > limit}<button class="btn" onclick={() => (limit += PAGE * 2)}>
			Show more
		</button>{/if}
{/if}

{#snippet pick(name: string, label: string, options: [string, string][])}
	<label>
		<span>{label}</span>
		<select value={filters[name] ?? ''} onchange={(e) => set(name, e.currentTarget.value)}>
			<option value="">All</option>
			{#each options as [value, text] (value)}<option {value}>{text}</option>{/each}
		</select>
	</label>
{/snippet}

<style>
	h1 {
		padding: 0.4rem 0 0.8rem;
	}
	form {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10.5rem, 1fr));
		gap: 0.75rem;
		padding: 1.25rem 0;
	}
	label span {
		display: block;
		font-weight: 650;
		font-size: 0.9375rem;
	}
	select {
		width: 100%;
		min-height: 44px;
		padding: 0 0.5rem;
		border: 2px solid var(--ink);
		border-radius: 6px;
		background: #fff7e4;
	}
	table {
		min-width: 44rem;
	}
	.btn {
		margin-top: 1.25rem;
	}
	th a {
		display: inline-block;
		padding: 0.6rem 0;
	}
</style>
