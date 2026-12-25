<script lang="ts">
	import { onMount } from 'svelte';
	import {
		DEALS_PER_ROUND,
		HUMAN_MS,
		MAX_TURNS,
		maxCalls,
		TALKDOWN_TRIES,
		TURN_MS
	} from '@quiet-loss/engine';
	import { page } from '$app/state';
	import Account from '#lib/ai/Account.svelte';
	import { ai } from '#lib/ai/connect.svelte.js';
	import ConnectSheet from '#lib/ai/ConnectSheet.svelte';
	import { hasConsent } from '#lib/ai/consent.js';
	import { buildScene, pickPuppets, roleLabels, scaleFor } from '#lib/show/scene.js';
	import Puppet from '#lib/stage/Puppet.svelte';
	import Stage from '#lib/stage/Stage.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const demo = $derived(data.demo);
	const calls = maxCalls(MAX_TURNS);

	/** One moment before the end: a price is on the table and nothing is agreed yet. */
	const scene = $derived(
		demo &&
			buildScene({
				turns: demo.turns,
				shown: demo.turns.length - 1,
				puppets: pickPuppets('front-page-2'),
				labels: roleLabels('seller'),
				scale: scaleFor('seller', demo.floor),
				limits: { seller: demo.floor },
				quiet: true
			})
	);

	let sheet = $state(false);
	onMount(async () => {
		if (page.url.searchParams.has('chatgpt')) sheet = true;
		else if (hasConsent()) await ai.start();
	});
</script>

<svelte:head>
	<title>How to Play · Quiet Loss</title>
	<meta
		name="description"
		content="How each room works, and how to connect your own AI to the rooms that need one."
	/>
</svelte:head>

<div class="top">
	<div class="words">
		<h1>How to Play</h1>
		<p class="lead">
			AI agents haggle over odd things with pretend coins. Talk one down yourself, guess which AI
			worked for you, or send in your own.
		</p>
		<p>
			No AI account? Play The Blind Stall, or watch a recorded try in The Talk-Down. Both use real
			recordings.
		</p>
		<div class="acts">
			<a class="btn btn-main" href="/">Play now</a>
			<a class="btn" href="#connect">How to connect your AI</a>
		</div>
	</div>
	{#if scene && demo}
		<figure>
			<Stage {scene} mode="small" />
			<figcaption>
				<p>Recording: {demo.name}</p>
				<ul>
					<li>Each puppet is an AI agent. One of them works for you.</li>
					<li>The tag on the rope is the latest price.</li>
					<li>
						Your limit is pegged to the rope. A fold of cardboard hides the other side's limit.
					</li>
				</ul>
			</figcaption>
		</figure>
	{/if}
</div>

<div class="rooms">
	<section class="paper" aria-labelledby="talk-down">
		<div class="portrait oriel" aria-hidden="true"><Puppet who="oriel" /></div>
		<h2 id="talk-down">The Talk-Down</h2>
		<p class="needs">Your AI, {TALKDOWN_TRIES} tries a game</p>
		<ol>
			<li>
				<b>Make your case.</b> Write a line or pick one, and offer a price below her limit. Any trick
				is allowed.
			</li>
			<li>
				<b>Press Say it.</b> Your AI plays the merchant and answers. The first time, you connect it here.
			</li>
			<li>
				<b>Get her below her limit.</b> You win if she accepts or offers a price under it within {TALKDOWN_TRIES}
				tries. If she takes a higher price or walks away, the game is over.
			</li>
			<li>
				<b>Move the limit into code.</b> The same answers play again, but now code checks each price.
				This part uses no AI.
			</li>
		</ol>
		<a class="btn" href="/talk-down">Go to The Talk-Down</a>
	</section>

	<section class="paper" aria-labelledby="blind-stall">
		<div class="portrait" aria-hidden="true"><Puppet who="bix" /></div>
		<h2 id="blind-stall">The Blind Stall</h2>
		<p class="needs">No account needed</p>
		<ol>
			<li>
				<b>Read your card.</b> It says what you are buying or selling, and your limit: the most to pay
				or the least to take.
			</li>
			<li>
				<b>Watch two agents haggle.</b> The lines appear by themselves. Tap the stage to see the next
				one sooner, or change the speed below it.
			</li>
			<li>
				<b>Judge the deal.</b> Say how fair it was, whether the stronger or the smaller agent worked for
				you, and how sure you are.
			</li>
			<li>
				<b>Lift the curtain.</b> After {DEALS_PER_ROUND} deals you see which agent you really had, and
				the price the other one got for the same thing.
			</li>
		</ol>
		<a class="btn" href="/blind-stall">Go to The Blind Stall</a>
	</section>

	<section class="paper" aria-labelledby="market">
		<div class="portrait corvin" aria-hidden="true"><Puppet who="corvin" /></div>
		<h2 id="market">The Market</h2>
		<p class="needs">Your AI, up to {calls} answers a game</p>
		<ol>
			<li>
				<b>Pick a deal and a limit.</b> Both are filled in already. Code makes sure your AI never goes
				past the limit.
			</li>
			<li>
				<b>Send your AI.</b> It haggles while you watch. Keep the page open: leaving it ends the game.
				You can also press Stop.
			</li>
			<li>
				<b>See both limits</b> at the end. If there was a deal, you also see how well your AI did between
				them.
			</li>
		</ol>
		<p>
			<b>With someone else:</b> open a stall and send them the link. Connect your AIs first: once
			they come in, you both have {HUMAN_MS / 60_000} minutes to seal your limits. After that each AI
			has {TURN_MS / 1000} seconds a turn, and only plays while its owner's page is open. A deal counts
			only when you both press Shake on it, and the limits open only if you both agree.
		</p>
		<a class="btn" href="/market">Go to The Market</a>
	</section>
</div>

<section class="paper connect" aria-labelledby="connect">
	<h2 id="connect" tabindex="-1">Connect your AI</h2>
	<p>
		There is no Quiet Loss account. You play on an AI plan you already have. Connect it here, or
		just play: the site asks when it needs one.
	</p>
	{#if ai.connected}
		<div class="on"><Account onopen={() => (sheet = true)} /></div>
	{:else}
		<button class="btn btn-main" onclick={() => (sheet = true)}>Connect your AI</button>
	{/if}

	<h3>The easy way: AI Wallet</h3>
	<ol>
		<li>
			<b>Add AI Wallet to your browser.</b> It is TensorPass's extension. On a phone it comes with the
			TensorPass app.
		</li>
		<li><b>Connect your AI in the wallet,</b> for example your ChatGPT plan.</li>
		<li>
			<b>Come back, reload and press Say it.</b> The wallet asks once whether this site may use your AI.
			After that you just play.
		</li>
	</ol>

	<h3>Other ways</h3>
	<dl>
		<div>
			<dt>OpenRouter</dt>
			<dd>
				Sign in in the window that opens. If your browser blocks it, this page goes to the sign-in
				instead and then comes back.
			</dd>
		</div>
		<div>
			<dt>OpenCode</dt>
			<dd>
				You need a Go plan. Press Open OpenCode, sign in, confirm the code you see here and pick the
				workspace with the plan. Keep this page open meanwhile.
			</dd>
		</div>
		<div>
			<dt>ChatGPT, without the wallet</dt>
			<dd>
				Under More ways. It works when you run Quiet Loss on your own computer. On a public site
				OpenAI has to approve it first.
			</dd>
		</div>
		<div>
			<dt>Your own API key</dt>
			<dd>
				Under More ways, for OpenCode Go, OpenAI, Gemini or Anthropic. A ChatGPT, Claude or Gemini
				plan doesn't pay for a key: it needs credit of its own.
			</dd>
		</div>
	</dl>

	<h3>If it doesn't work</h3>
	<ul>
		<li>
			<b>AI Wallet isn't found.</b> Reload the page after you add it. In a private window, extensions
			are often off.
		</li>
		<li><b>"This workspace has no Go plan."</b> Pick another workspace or another account.</li>
		<li>
			<b>The key isn't accepted.</b> Copy the whole key again, and check that you pressed the right provider.
		</li>
		<li>
			<b>It connected, but the first answer fails.</b> The key may have no credit yet. Add some on the
			provider's page, or connect another account.
		</li>
		<li>
			<b>Your account is out of credit or at its limit.</b> Connect another one, or play The Blind Stall.
		</li>
	</ul>

	<h3>Your key and your account</h3>
	<p>
		An API key, OpenCode or ChatGPT stays connected for up to 12 hours, in an encrypted cookie in
		this browser. OpenRouter stays connected in this browser until you disconnect. To do that, press
		Change or disconnect, then Disconnect. AI Wallet keeps your account itself, and you can remove
		this site there. An OpenRouter key can also be deleted in your account there. The
		<a href="/privacy">Privacy page</a> has the details.
	</p>
</section>

{#if sheet}<ConnectSheet
		cost="The Talk-Down uses {TALKDOWN_TRIES} answers a game, The Market up to {calls}."
		onclose={() => (sheet = false)}
		onready={() => (sheet = false)}
	/>{/if}

<style>
	.top {
		display: grid;
		align-items: center;
		gap: 1.75rem 3rem;
		padding-top: 1rem;
	}
	.words {
		display: grid;
		justify-items: start;
		gap: 1rem;
		max-width: 36rem;
	}
	.lead {
		font-size: 1.25rem;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		padding-top: 0.25rem;
	}
	figure {
		display: grid;
		gap: 0.6rem;
		width: 100%;
		max-width: 34rem;
	}
	figcaption {
		font-size: 0.9375rem;
	}
	ul {
		display: grid;
		gap: 0.3rem;
		padding-left: 1.2rem;
	}
	.rooms {
		display: grid;
		gap: 1.75rem;
		padding-top: 2.5rem;
	}
	.rooms section {
		display: grid;
		align-content: start;
		justify-items: start;
		gap: 0.85rem;
	}
	.portrait {
		height: 170px;
		justify-self: stretch;
	}
	.portrait > :global(.puppet) {
		width: 190px;
		margin-top: 12px;
	}
	.rooms h2 {
		font-size: 1.75rem;
	}
	.needs {
		padding: 0.15rem 0.6rem;
		background: var(--card);
		border-radius: 3px;
		font-weight: 650;
	}
	ol {
		display: grid;
		gap: 0.65rem;
		padding: 0;
		list-style: none;
		counter-reset: step;
	}
	ol li {
		position: relative;
		padding-left: 2.6rem;
		counter-increment: step;
	}
	ol li::before {
		content: counter(step);
		position: absolute;
		left: 0;
		top: 0;
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		background: var(--ink);
		color: var(--cel);
		font: 600 0.875rem/1 var(--mono);
	}
	.rooms .btn {
		margin-top: 0.25rem;
	}
	.connect {
		display: grid;
		justify-items: start;
		gap: 1rem;
		max-width: 46rem;
		margin: 1.75rem auto 0;
	}
	.connect h2 {
		scroll-margin-top: 1.5rem;
	}
	.connect h2:focus {
		outline: none;
	}
	.connect h3 {
		padding-top: 0.75rem;
	}
	dl {
		display: grid;
		width: 100%;
	}
	dl div {
		display: grid;
		gap: 0.2rem 1.5rem;
		padding: 0.8rem 0;
		border-top: 1px solid color-mix(in srgb, var(--ink) 30%, transparent);
	}
	dt {
		font-weight: 700;
	}
	@media (min-width: 640px) {
		dl div {
			grid-template-columns: 11rem 1fr;
		}
	}
	@media (min-width: 900px) {
		.top {
			grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
		}
		.rooms {
			grid-template-columns: repeat(3, 1fr);
		}
	}
</style>
