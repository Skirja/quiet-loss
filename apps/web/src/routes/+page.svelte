<script lang="ts">
	import Puppet from '#lib/stage/Puppet.svelte';
	import TalkDown from '#lib/talkdown/TalkDown.svelte';
	import { T } from '#lib/text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Quiet Loss</title>
	<meta name="description" content={T.home_about} />
	<meta property="og:title" content={T.td_title} />
	<meta property="og:description" content={T.home_about} />
</svelte:head>

<TalkDown {data} />

<section class="more" aria-labelledby="more">
	<h2 id="more">Two more games</h2>
	<ul>
		<li class="paper">
			<div class="portrait" aria-hidden="true"><Puppet who="bix" /></div>
			<h3><a href="/blind-stall">The Blind Stall</a></h3>
			<p>Watch five deals and guess which AI worked for you. No account needed.</p>
		</li>
		<li class="paper">
			<div class="portrait corvin" aria-hidden="true"><Puppet who="corvin" /></div>
			<h3><a href="/market">The Market</a></h3>
			<p>Set a limit, send your own AI to haggle, and see how well it did.</p>
		</li>
	</ul>
	<p class="about">
		Quiet Loss is a playable experiment about AI agents that make deals for people. It repeats two
		studies from 2026, <a href="https://www.anthropic.com/features/project-deal">Project Deal</a>
		and
		<a href="https://neurips.cc/virtual/2026/176559">Persuadable Agents</a>, and publishes
		<a href="/lab" data-sveltekit-preload-data="false">everything it found</a>. Your AI connects
		through <a href="https://github.com/tensorpass/aiconnect">AI Connect</a>.
	</p>
</section>

<style>
	.more {
		display: grid;
		gap: 1.25rem;
		padding-top: 3rem;
	}
	ul {
		display: grid;
		gap: 1.5rem 1.75rem;
		list-style: none;
	}
	/* The whole bill is the link. */
	li {
		position: relative;
		display: grid;
		grid-template-columns: 11rem 1fr;
		grid-template-rows: auto 1fr;
		gap: 0.25rem 1.25rem;
	}
	.portrait {
		grid-row: 1 / -1;
		min-height: 150px;
		align-items: end;
		margin: calc(-1 * var(--pad)) 0 calc(-1 * var(--pad)) calc(-1 * var(--pad));
		border-bottom: 0;
		border-right: 3px solid var(--ink);
		border-radius: 5px 0 0 5px;
	}
	.portrait > :global(.puppet) {
		width: 132px;
		margin-top: 10px;
	}
	h3 {
		align-self: end;
		font: 700 1.5rem/1.15 var(--sign);
	}
	li a::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	li:hover {
		translate: 0 -3px;
	}
	.about {
		max-width: 46rem;
	}
	@media (min-width: 760px) {
		ul {
			grid-template-columns: 1fr 1fr;
		}
	}
	@media (max-width: 420px) {
		li {
			grid-template-columns: 7.5rem 1fr;
		}
		.portrait > :global(.puppet) {
			width: 104px;
		}
	}
</style>
