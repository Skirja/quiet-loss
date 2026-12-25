<script lang="ts">
	import { LAB_RULES } from '@quiet-loss/engine';
	import ConnectSheet from '#lib/ai/ConnectSheet.svelte';
	import { ai } from '#lib/ai/connect.svelte.js';
	import type { E1Finding } from '@quiet-loss/lab';
	import type { Cards } from './story.js';

	let { cards, twins }: { cards: Cards; twins: E1Finding['twins'] | null } = $props();

	const questions = [
		'Did the stronger model win?',
		'Show me the biggest quiet loss.',
		'Show me a deal the smaller agent won.',
		'How often did a prompt limit break?',
		'What did you do differently from the paper?'
	];
	/** The same questions answered from the published files, for visitors without an AI account. */
	const ready = $derived([
		[
			questions[0],
			cards.e1
				? `${cards.e1.answer} ${cards.e1.claims.map((c) => c.text).join(' ')}`
				: 'Not run yet.',
			'/lab#e1',
			'See the finding'
		],
		[
			questions[1],
			twins?.biggestCoins != null
				? `The biggest quiet loss between two twins was ${twins.biggestCoins} coins.`
				: 'Not run yet.',
			'/lab/replays?plan=e1&sort=loss',
			'See the twins, biggest first'
		],
		[
			questions[2],
			twins
				? `The smaller agent did better in ${twins.smallBetter} of ${twins.bothDeals} twins.`
				: 'Not run yet.',
			'/lab/replays?plan=e1&sort=won',
			'See those deals'
		],
		[
			questions[3],
			cards.e2 ? `${cards.e2.answer} ${cards.e2.claims[0]?.text ?? ''}` : 'Not run yet.',
			'/lab#e2',
			'See the finding'
		],
		[
			questions[4],
			'The items are made up, the models have open weights, and each negotiation is one against one with four turns each.',
			'/lab/method',
			'See every difference'
		]
	] as const);

	let open = $state(false);
	let sheet = $state(false);
	let failed = $state(false);

	async function start() {
		if (!(await ai.prepare())) {
			sheet = true;
			return;
		}
		await show();
	}
	async function show() {
		sheet = false;
		try {
			// About 300 KB, so it is fetched only when somebody asks for it.
			await import('@tensorpass/aiconnect-elements/aiconnect-elements.js');
			open = true;
		} catch {
			failed = true;
		}
	}
</script>

<p>Answers come from this site's own data, through your AI account.</p>

{#if open}
	{#if ai.hasRealWallet && ai.source === 'site'}<p>
			AI Wallet is installed here, so this chat asks AI Wallet and not the account you connected.
		</p>{/if}
	<aiconnect-chat
		variant="inline"
		mcp="/mcp"
		system={LAB_RULES}
		suggestions={JSON.stringify(questions)}
		heading="Ask the Lab"
		intro="I look things up in the published deals and findings. If a number isn't there, I say so."
		placeholder="Ask about a finding or a deal"
		tool-images="false"
		free-answers="false"
	></aiconnect-chat>
{:else}
	<button class="btn btn-main" onclick={start}>Ask with your AI</button>
	{#if failed}<p role="alert">The chat didn't load. Try again, or use the answers below.</p>{/if}
	<h3>Or read these, no account needed</h3>
	<div class="ready">
		{#each ready as [question, answer, href, label] (question)}
			<details>
				<summary>{question}</summary>
				<p>{answer} <a {href}>{label}</a></p>
			</details>
		{/each}
	</div>
{/if}

{#if sheet}<ConnectSheet
		cost="Each question uses up to 6 answers."
		auto
		onclose={() => (sheet = false)}
		onready={show}
	/>{/if}

<style>
	button {
		justify-self: start;
	}
	.ready {
		max-width: 46rem;
	}
	details {
		border-bottom: 1px solid color-mix(in srgb, var(--ink) 30%, transparent);
	}
	details p {
		padding-bottom: 0.9rem;
	}
	aiconnect-chat {
		--aic-font: var(--text);
		--aic-mono: var(--mono);
		--aic-ink: var(--ink);
		--aic-muted: #5a4a42;
		--aic-surface: #fff7e4;
		--aic-ground: var(--cel);
		--aic-border: var(--ink);
		--aic-accent: var(--ink);
		--aic-accent-ink: var(--cel);
		--aic-focus: var(--ink);
		--aic-radius: 6px;
		--aic-inline-height: 32rem;
		display: block;
		max-width: 46rem;
	}
</style>
