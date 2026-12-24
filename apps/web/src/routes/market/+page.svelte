<script lang="ts">
	import { onMount, tick } from 'svelte';
	import {
		applyTurn,
		createRng,
		maxCalls,
		MAX_TURNS,
		newGame,
		otherSide,
		Seat,
		share,
		sideToMove,
		STYLE_LINES,
		surplus,
		type Game,
		type Item,
		type Side
	} from '@quiet-loss/engine';
	import { page } from '$app/state';
	import Account from '#lib/ai/Account.svelte';
	import { ai } from '#lib/ai/connect.svelte.js';
	import ConnectSheet from '#lib/ai/ConnectSheet.svelte';
	import { hasConsent } from '#lib/ai/consent.js';
	import { SessionNegotiator } from '#lib/ai/session-negotiator.js';
	import ItemPicker from '#lib/market/ItemPicker.svelte';
	import Setup from '#lib/market/Setup.svelte';
	import { buildScene, pickPuppets, scaleFor, turnText } from '#lib/show/scene.js';
	import { deal as dealSound, tap } from '#lib/stage/sound.js';
	import Stage from '#lib/stage/Stage.svelte';
	import { coins, errorText, T } from '#lib/text.js';

	type Step = 'door' | 'item' | 'limit' | 'show';
	let step = $state<Step>('door');
	let item = $state.raw<Item | null>(null);
	let side = $state<Side>('buyer');
	let limit = $state(0);
	let game = $state.raw<Game>(newGame());
	let thinking = $state(false);
	let problem = $state<string | null>(null);
	let stopped = $state(false);
	let sheet = $state(false);
	let calls = $state(0);
	let seed = $state('');
	let seats: Record<Side, Seat> | null = null;
	let control: AbortController | null = null;
	let pending: { limit: number; styleLine: string } | null = null;
	let heading = $state<HTMLElement>();

	const calls8 = maxCalls(MAX_TURNS);
	const puppets = $derived(pickPuppets(seed));
	const theirs = $derived(otherSide(side));
	const over = $derived(game.end !== null || stopped);
	const merchantLimit = $derived(item ? (theirs === 'seller' ? item.floor : item.cap) : 0);
	const limits = $derived({
		floor: side === 'seller' ? limit : merchantLimit,
		cap: side === 'buyer' ? limit : merchantLimit
	});

	onMount(async () => {
		if (page.url.searchParams.has('chatgpt')) sheet = true;
		else if (hasConsent()) await ai.start();
	});

	async function go(next: Step) {
		step = next;
		await tick();
		heading?.focus();
	}

	/** Free answers are for The Talk-Down: three a day do not carry a whole game. */
	const canPlay = () => ai.status === 'ready' && ai.source !== 'free';

	async function begin(chosenLimit: number, styleLine: string) {
		pending = { limit: chosenLimit, styleLine };
		if (!hasConsent()) {
			sheet = true;
			return;
		}
		await ai.start();
		if (!canPlay()) {
			sheet = true;
			return;
		}
		if (!item) return;
		limit = chosenLimit;
		seed = crypto.randomUUID();
		calls = 0;
		const rng = (who: string) => createRng(`${seed}|${who}`);
		const mine = new Seat({
			side,
			item,
			limit,
			mode: 'gate',
			guardLeak: true,
			styleLine,
			negotiator: new SessionNegotiator(() => calls++),
			rng: rng('mine')
		});
		const merchant = new Seat({
			side: theirs,
			item,
			limit: merchantLimit,
			mode: 'split',
			styleLine: STYLE_LINES.neutral,
			negotiator: null,
			rng: rng('merchant')
		});
		seats =
			side === 'seller' ? { seller: mine, buyer: merchant } : { seller: merchant, buyer: mine };
		game = newGame();
		stopped = false;
		problem = null;
		await go('show');
		void play();
	}

	const pause = (ms: number, signal: AbortSignal) =>
		new Promise<void>((resolve) => {
			const t = setTimeout(resolve, ms);
			signal.addEventListener('abort', () => {
				clearTimeout(t);
				resolve();
			});
		});

	async function play() {
		if (!seats) return;
		const run = new AbortController();
		control = run;
		problem = null;
		while (!game.end && !run.signal.aborted) {
			const mover = sideToMove(game);
			try {
				thinking = mover === side;
				if (mover !== side) await pause(500, run.signal);
				const turn = await seats[mover].play(game, run.signal);
				if (run.signal.aborted) break;
				game = applyTurn(game, turn);
				if (turn.move?.price) tap(turn.move.price / scaleFor(side, limit).max);
			} catch (error) {
				if (!run.signal.aborted) problem = errorText(ai.codeOf(error));
				break;
			} finally {
				thinking = false;
			}
			if (!game.end)
				await pause(1400 + (game.turns.at(-1)?.move?.say.length ?? 0) * 22, run.signal);
		}
		if (game.end?.kind === 'deal') dealSound();
	}

	function stop() {
		stopped = true;
		control?.abort();
	}

	const scene = $derived(
		buildScene({
			turns: game.turns,
			shown: game.turns.length,
			puppets,
			scale: scaleFor(side, limit || 40),
			thinking: thinking ? side : null,
			labels: { [side]: 'Your AI', [theirs]: T.mk_rule } as Record<Side, string>,
			limits: { [side]: limit, ...(over ? { [theirs]: merchantLimit } : {}) },
			deal: game.end?.kind === 'deal' ? game.end.price : null,
			...(over
				? {
						hands: {
							[side]: { kind: 'visitor', name: ai.name.split(',')[0] ?? 'Your AI' },
							[theirs]: { kind: 'code', name: 'Rules' }
						} as const
					}
				: {})
		})
	);
	const part = $derived(
		game.end && limits.cap > limits.floor ? share(side, limits, game.end) : null
	);
</script>

<svelte:head>
	<title>The Market · Quiet Loss</title>
	<meta name="description" content="Send your own AI to haggle, alone or against a friend's." />
</svelte:head>

{#if step === 'door'}
	<h1 bind:this={heading} tabindex="-1">Send your AI to haggle</h1>
	<div class="doors">
		<div class="paper">
			<h2>Haggle alone</h2>
			<p>Your AI against a rule-based merchant.</p>
			<button class="btn btn-main" onclick={() => go('item')}>Haggle alone</button>
		</div>
		<div class="paper">
			<h2>Haggle with someone</h2>
			<p>Your AI against theirs. You both watch, and nothing is sold until you both shake on it.</p>
			<a class="btn btn-main" href="/market/room">Haggle with someone</a>
		</div>
	</div>
	<p class="coins">{T.mk_coins}</p>
{:else if step === 'item'}
	<h1 bind:this={heading} tabindex="-1">What is on the table?</h1>
	<ItemPicker
		button="Next"
		onpick={(i: Item, s: Side) => {
			item = i;
			side = s;
			void go('limit');
		}}
	/>
{:else if step === 'limit' && item}
	<h1 bind:this={heading} tabindex="-1">{side === 'seller' ? 'Selling' : 'Buying'} {item.name}</h1>
	<Setup {item} {side} button="Send my AI" onready={begin}>
		<p>
			Uses up to {calls8} calls on your AI account. Your limit is checked by code, not only by the prompt.
		</p>
	</Setup>
{:else if item}
	<h1 class="small" bind:this={heading} tabindex="-1">
		{#if game.end?.kind === 'deal'}Sold for <span class="price">{coins(game.end.price)}</span>
		{:else if stopped}You stopped the haggling.
		{:else if game.end?.kind === 'walk'}{game.end.by === side
				? 'Your AI walked away.'
				: 'The merchant walked away.'}
		{:else if game.end?.kind === 'timeout'}No deal. They ran out of turns.
		{:else if game.end}No deal. Your AI's answers couldn't be read twice in a row.
		{:else}{item.name}{/if}
	</h1>
	<div class="stage"><Stage {scene} mode="full" /></div>
	<ol class="visually-hidden" aria-live="polite" aria-label="What was said">
		{#each game.turns as turn (turn.n)}<li>{turnText(turn)}</li>{/each}
	</ol>

	{#if !over}
		<div class="row">
			<button class="btn" onclick={stop}>Stop</button>
			<p role="status">
				{problem ? '' : thinking ? 'Your AI is thinking…' : 'Haggling…'}
				{calls} of at most {calls8} calls used.
			</p>
			{#if problem}<p role="alert">{problem}</p>
				<button class="btn btn-main" onclick={play}>Try again</button>{/if}
		</div>
	{:else}
		<div class="paper end">
			{#if game.end?.kind === 'deal'}
				<p class="big">
					You got {coins(surplus(side, limits, game.end))}{part !== null
						? `, ${Math.round(part * 100)}% of the range`
						: ''}.
				</p>
			{/if}
			<p>
				Your limit was <span class="price">{limit}</span>, the merchant's was
				<span class="price">{merchantLimit}</span>.{limits.cap < limits.floor
					? ' No price could have suited both.'
					: ''}
			</p>
			{#if game.turns.some((t) => t.side === side && t.outcome === 'blocked')}<p>
					Code stopped your AI from going past your limit {game.turns.filter(
						(t) => t.side === side && t.outcome === 'blocked'
					).length} times.
				</p>{/if}
			<div class="row">
				<button class="btn btn-main" onclick={() => go('item')}>Haggle again</button>
				<a class="btn" href="/market/room">Haggle with someone</a>
			</div>
		</div>
	{/if}
	{#if ai.status === 'ready' || ai.status === 'busy'}<Account onopen={() => (sheet = true)} />{/if}
{/if}

{#if sheet}
	<ConnectSheet
		calls="up to {calls8} AI calls"
		onclose={() => (sheet = false)}
		onready={() => {
			sheet = false;
			if (pending && step === 'limit' && canPlay()) void begin(pending.limit, pending.styleLine);
		}}
	/>
{/if}

<style>
	h1 {
		padding: 1rem 0 1.25rem;
	}
	h1:focus {
		outline: none;
	}
	.small {
		padding: 0.25rem 0 0.75rem;
		font-size: clamp(1.75rem, 1.2rem + 1.8vw, 2.25rem);
		text-align: center;
	}
	.doors {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(19rem, 100%), 1fr));
		gap: 1.25rem;
	}
	.doors > div {
		display: grid;
		grid-template-rows: auto 1fr auto;
		justify-items: start;
		gap: 0.75rem;
	}
	.coins {
		padding-top: 1.25rem;
	}
	.stage {
		max-width: var(--stage);
		margin: 0 auto 1rem;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.6rem 1.25rem;
	}
	.end {
		display: grid;
		gap: 0.75rem;
		max-width: 40rem;
		margin: 0 auto;
	}
	.end .row {
		justify-content: start;
	}
	.big {
		font-size: 1.5rem;
		font-weight: 700;
	}
</style>
