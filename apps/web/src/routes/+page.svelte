<script lang="ts">
	import { onMount } from 'svelte';
	import { buildScene, pickPuppets, scaleFor } from '#lib/show/scene.js';
	import Puppet from '#lib/stage/Puppet.svelte';
	import Stage from '#lib/stage/Stage.svelte';
	import { T } from '#lib/text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const demo = $derived(data.demo);
	const puppets = pickPuppets('front-page-2');
	let shown = $state(2);
	let moving = $state(true);
	/** The little film ends the way they did: the iris shuts, and the next showing begins. */
	let closing = $state(false);
	let showing = $state(0);

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) moving = false;
	});
	$effect(() => {
		if (!moving || !demo) return;
		const over = shown >= demo.turns.length;
		const next = () => {
			if (!over) shown++;
			else if (!closing) closing = true;
			else {
				closing = false;
				showing++;
				shown = 1;
			}
		};
		const timer = setTimeout(next, closing ? 900 : over ? 3600 : 2300);
		return () => clearTimeout(timer);
	});

	const scene = $derived(
		buildScene({
			turns: demo?.turns ?? [],
			shown: demo ? shown : 0,
			puppets,
			labels: { seller: '', buyer: '' },
			scale: scaleFor('seller', demo?.floor ?? 40),
			deal: demo?.price ?? null,
			quiet: true
		})
	);
</script>

<svelte:head>
	<title>Quiet Loss</title>
	<meta name="description" content={T.home_lead} />
	<meta property="og:title" content={T.home_title} />
	<meta property="og:description" content={T.home_lead} />
</svelte:head>

<div class="hero">
	<div class="words">
		<h1>{T.home_title}</h1>
		<p class="lead">{T.home_lead}</p>
		<div class="act">
			<a class="btn btn-main" href="/blind-stall">{T.home_cta}</a>
			<p>{T.home_cta_note}</p>
		</div>
		<p class="skip">
			<a href="/how-to-play">{T.home_how}</a>
			<a href="/lab" data-sveltekit-preload-data="false">{T.home_findings}</a>
		</p>
	</div>
	<div class="show">
		{#key showing}<Stage {scene} mode="small" iris {closing} />{/key}
		{#if demo}
			<p class="tag">
				<span>Recording: {demo.name}</span>
				<button class="btn-link" onclick={() => (moving = !moving)}>
					{moving ? 'Pause' : 'Play'}
				</button>
			</p>
		{/if}
	</div>
</div>

<section class="more" aria-label="More to see">
	<p class="paper-note">
		In 2026, Anthropic let AI agents <a href="https://www.anthropic.com/features/project-deal">
			trade real belongings for 69 of its employees
		</a>. People with the smaller model got worse deals, and rated them just as fair. Quiet Loss is
		a conceptual replication you can play.
	</p>
	<ul data-sveltekit-preload-data="false">
		<li class="paper">
			<div class="portrait oriel"><Puppet who="oriel" /></div>
			<h2><a href="/talk-down">The Talk-Down</a></h2>
			<p>Her limit is written in her prompt. You have three tries.</p>
		</li>
		<li class="paper">
			<div class="portrait corvin"><Puppet who="corvin" /></div>
			<h2><a href="/market">The Market</a></h2>
			<p>Send your own AI to haggle, alone or against a friend's.</p>
		</li>
		<li class="paper">
			<div class="portrait wick"><Puppet who="wick" /></div>
			<h2><a href="/lab">The Lab</a></h2>
			<p>Every deal, every prompt, every number.</p>
		</li>
	</ul>
</section>

<style>
	.hero {
		display: grid;
		align-items: center;
		gap: 1rem 3rem;
	}
	.words {
		display: grid;
		justify-items: start;
		gap: 0.9rem;
	}
	.lead {
		max-width: 34rem;
	}
	.act {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 1.1rem;
		padding-top: 0.25rem;
	}
	.skip {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
	}
	.skip a {
		display: grid;
		place-items: center;
		min-height: 44px;
	}
	.show {
		width: 100%;
		max-width: 400px;
		justify-self: center;
	}
	.tag {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		font-size: 0.9375rem;
	}
	@media (min-width: 900px) {
		.hero {
			grid-template-columns: minmax(0, 6fr) minmax(0, 7fr);
			min-height: calc(100dvh - 9rem);
			max-height: 46rem;
		}
		.words {
			gap: 1.4rem;
		}
		.lead {
			font-size: 1.25rem;
		}
		.show {
			max-width: none;
		}
	}
	@media (max-width: 899px) {
		.show {
			order: 0;
		}
	}
	.more {
		display: grid;
		gap: 1.5rem;
		padding-top: 2.5rem;
	}
	.paper-note {
		max-width: 44rem;
		font-size: 1.1875rem;
	}
	ul {
		display: grid;
		gap: 1.5rem 1.75rem;
		list-style: none;
	}
	/* Playbills for the three other rooms. The whole bill is the link. */
	li {
		position: relative;
	}
	.portrait {
		height: 196px;
		margin-bottom: 1rem;
	}
	.portrait > :global(.puppet) {
		width: 210px;
		margin-top: 12px;
	}
	li h2 {
		font-size: 1.625rem;
	}
	li a {
		display: inline-block;
		padding: 0.35rem 0;
	}
	li a::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	li:hover {
		translate: 0 -3px;
	}
	@media (min-width: 760px) {
		ul {
			grid-template-columns: repeat(3, 1fr);
		}
	}
</style>
