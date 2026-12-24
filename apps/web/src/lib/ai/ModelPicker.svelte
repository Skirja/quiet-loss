<script lang="ts">
	import { onMount } from 'svelte';
	import { errorText } from '#lib/text.js';
	import { ai, type SiteAccount } from './connect.svelte.js';

	let { onpick, onback }: { onpick: (account: SiteAccount) => void; onback: () => void } = $props();

	interface Model {
		id: string;
		name: string;
		price: {
			input: number | null;
			cacheRead: number | null;
			cacheWrite: number | null;
			output: number | null;
		} | null;
		json: boolean | null;
		gameUsd: number | null;
		gamePercent: number | null;
		cheap: boolean;
	}
	let models = $state.raw<Model[] | null>(null);
	let problem = $state<string | null>(null);
	let search = $state('');
	let saving = $state<string | null>(null);

	onMount(async () => {
		const response = await fetch('/api/ai/models').catch(() => null);
		const body = (await response?.json().catch(() => null)) as {
			models?: Model[];
			error?: { code: string };
		} | null;
		if (response?.ok && body?.models) models = body.models;
		else problem = errorText(body?.error?.code ?? null);
	});

	const wanted = $derived(search.trim().toLowerCase());
	const found = $derived(
		(models ?? []).filter((m) => `${m.name} ${m.id}`.toLowerCase().includes(wanted))
	);
	const groups = $derived(
		[
			{ title: 'Good and cheap', list: found.filter((m) => m.cheap) },
			{
				title: found.some((m) => m.cheap) ? 'Everything else' : 'Models',
				list: found.filter((m) => !m.cheap)
			}
		].filter((g) => g.list.length)
	);

	const usd = (n: number | null) => (n === null ? 'not listed' : `$${n}`);
	const cost = (m: Model) =>
		m.gamePercent !== null
			? `${m.gamePercent < 0.01 ? 'under 0.01' : `about ${m.gamePercent.toFixed(2)}`}% of a month's plan`
			: m.gameUsd !== null
				? `about $${m.gameUsd.toFixed(4)}`
				: null;

	async function pick(model: Model) {
		saving = model.id;
		const response = await fetch('/api/ai/model', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ model: model.id })
		}).catch(() => null);
		const body = (await response?.json().catch(() => null)) as {
			account?: SiteAccount;
			error?: { code: string };
		} | null;
		saving = null;
		if (response?.ok && body?.account) onpick(body.account);
		else problem = errorText(body?.error?.code ?? null);
	}
</script>

{#if problem}<p role="alert">{problem}</p>{/if}
{#if models}
	<label for="model-search">Search models</label>
	<input id="model-search" type="search" bind:value={search} autocomplete="off" />
	{#each groups as { title, list } (title)}
		<h3>{title}</h3>
		<ul>
			{#each list as model (model.id)}
				<li>
					<button
						onclick={() => pick(model)}
						disabled={saving !== null}
						aria-current={ai.account?.model?.id === model.id ? 'true' : undefined}
					>
						<strong>{model.name}</strong>{#if ai.account?.model?.id === model.id}<span class="now">
								In use
							</span>{/if}
						{#if model.price}
							<span class="price-line">
								Per million tokens: in {usd(model.price.input)}, cache read {usd(
									model.price.cacheRead
								)}, cache write {usd(model.price.cacheWrite)}, out {usd(model.price.output)}
							</span>
						{/if}
						<span class="price-line">
							{model.json === false ? 'No built-in JSON support. ' : ''}{cost(model)
								? `One long game: ${cost(model)}`
								: ''}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{:else}<p>No model matches "{search}".</p>{/each}
{:else if !problem}<p role="status">Fetching your provider's list…</p>{/if}
<button class="btn-link" onclick={onback}>Back</button>

<style>
	label {
		font-weight: 650;
	}
	input {
		min-height: 48px;
		padding: 0 0.8rem;
		border: 2px solid var(--ink);
		border-radius: 6px;
		background: #fff;
	}
	ul {
		list-style: none;
		border-top: 1px solid color-mix(in srgb, var(--ink) 30%, transparent);
	}
	li {
		border-bottom: 1px solid color-mix(in srgb, var(--ink) 30%, transparent);
	}
	li button {
		display: grid;
		gap: 0.1rem;
		width: 100%;
		min-height: 48px;
		padding: 0.6rem 0.4rem;
		border: 0;
		background: none;
		text-align: left;
	}
	li button:hover {
		background: color-mix(in srgb, var(--card) 40%, transparent);
	}
	.price-line {
		font-size: 0.875rem;
	}
	.price-line:empty {
		display: none;
	}
	.now {
		justify-self: start;
		padding: 0 0.5rem;
		border: 2px solid var(--ink);
		border-radius: 3px;
		font-size: 0.875rem;
	}
	.btn-link {
		justify-self: start;
	}
</style>
