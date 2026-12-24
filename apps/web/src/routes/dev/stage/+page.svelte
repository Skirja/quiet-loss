<script lang="ts">
	import { MERCHANTS } from '@quiet-loss/engine';
	import { page } from '$app/state';
	import Hand from '#lib/stage/Hand.svelte';
	import Puppet from '#lib/stage/Puppet.svelte';
	import Stage from '#lib/stage/Stage.svelte';
	import { coin, curtain, deal, overture, setSound, tap } from '#lib/stage/sound.js';
	import type { HandKind, PuppetState } from '#lib/stage/types.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const STATES: PuppetState[] = ['idle', 'talk', 'offer', 'walk', 'think'];
	const HANDS: HandKind[] = ['strong', 'small', 'code', 'visitor'];

	// A walk through all scenes in one stage, to watch the movements between them.
	let step = $state(0);
	const current = $derived(data.fixtures[step % data.fixtures.length]);
	const only = $derived(page.url.searchParams.get('only'));
</script>

<svelte:head><title>Stage gallery</title></svelte:head>

{#if !only || only === 'play'}
	<section id="play">
		<h2>One stage, scene by scene</h2>
		{#if current}<Stage scene={current.scene} mode="full" />{/if}
		<p class="row">
			<button class="btn" id="next" onclick={() => step++}>Next scene</button>
			<span id="title">{current?.title}</span>
		</p>
		<p class="row">
			<button class="btn" onclick={() => setSound(true)}>Sound on</button>
			<button class="btn" onclick={() => tap(0.2)}>Low</button>
			<button class="btn" onclick={() => tap(0.9)}>High</button>
			<button class="btn" onclick={deal}>Deal</button>
			<button class="btn" onclick={overture}>Overture</button>
			<button class="btn" onclick={curtain}>Curtain</button>
			<button class="btn" onclick={() => coin(20)}>Coins</button>
		</p>
	</section>
{/if}

{#if !only || only === 'puppets'}
	<section id="puppets">
		<h2>Puppets</h2>
		{#each MERCHANTS as { id, name } (id)}
			<h3>{name}</h3>
			<div class="states">
				{#each STATES as state (state)}
					<figure>
						<Puppet who={id} {state} side="seller" />
						<figcaption>{state}</figcaption>
					</figure>
				{/each}
				<figure>
					<Puppet who={id} side="buyer" />
					<figcaption>buyer</figcaption>
				</figure>
			</div>
		{/each}
	</section>
{/if}

{#if !only || only === 'hands'}
	<section id="hands">
		<h2>Hands</h2>
		<div class="hands">
			{#each HANDS as kind (kind)}
				<div><Hand {kind} name="fixture {kind}" /></div>
			{/each}
		</div>
	</section>
{/if}

{#if !only || only === 'full'}
	{#each data.fixtures as f (f.id)}
		<section id="full-{f.id}">
			<h3>{f.title}</h3>
			<Stage scene={f.scene} mode="full" />
		</section>
	{/each}
{/if}

{#if only === 'crowd'}
	{#each data.crowded as f (f.id)}
		<section id="full-{f.id}"><Stage scene={f.scene} mode="full" /></section>
	{/each}
{/if}

{#if !only || only === 'small'}
	<section id="small" class="cards">
		{#each data.fixtures as f (f.id)}
			<div>
				<Stage scene={f.scene} mode="small" />
				<p>{f.title}</p>
			</div>
		{/each}
	</section>
	{#if data.fixtures[1]}
		<section id="small-wide"><Stage scene={data.fixtures[1].scene} mode="small" /></section>
	{/if}
{/if}

<style>
	section {
		margin-block: 2rem;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 1rem;
	}
	.states {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 1.5rem 2rem;
		padding: 1.5rem 1rem;
		background: #4f8c86;
	}
	figcaption {
		font-size: 0.875rem;
		text-align: center;
	}
	.hands {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
		gap: 1rem;
		padding: 1rem;
		background: var(--wing);
	}
	.hands div {
		height: 190px;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, 300px);
		gap: 1.5rem;
	}
	.cards p {
		font-size: 0.875rem;
	}
	#small-wide {
		max-width: 560px;
	}
</style>
