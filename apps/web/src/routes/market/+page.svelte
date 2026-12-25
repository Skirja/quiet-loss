<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import {
		applyTurn,
		createRng,
		getItem,
		maxCalls,
		MAX_TURNS,
		newGame,
		otherSide,
		Seat,
		sideToMove,
		STYLE_LINES,
		studyItems,
		type Game,
		type Item,
		type Side
	} from '@quiet-loss/engine';
	import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
	import { page } from '$app/state';
	import Account from '#lib/ai/Account.svelte';
	import { ai } from '#lib/ai/connect.svelte.js';
	import ConnectSheet from '#lib/ai/ConnectSheet.svelte';
	import { hasConsent } from '#lib/ai/consent.js';
	import { cameBack, readDraft, saveDraft } from '#lib/ai/draft.js';
	import { SessionNegotiator } from '#lib/ai/session-negotiator.js';
	import Gain from '#lib/market/Gain.svelte';
	import ItemFields from '#lib/market/ItemFields.svelte';
	import Setup from '#lib/market/Setup.svelte';
	import { buildScene, pickPuppets, scaleFor, turnText } from '#lib/show/scene.js';
	import { deal as dealSound, tap } from '#lib/stage/sound.js';
	import Puppet from '#lib/stage/Puppet.svelte';
	import Stage from '#lib/stage/Stage.svelte';
	import { coins, errorText, T } from '#lib/text.js';
	import { holdFocus } from '#lib/ui/focus.js';

	/** Two-player rooms live in the database. A copy of the site without one doesn't offer them. */
	const withSomeone = Boolean(PUBLIC_SUPABASE_URL && PUBLIC_SUPABASE_PUBLISHABLE_KEY);

	type Step = 'setup' | 'show';
	let step = $state<Step>('setup');
	let item = $state.raw<Item>(studyItems('wide')[0]);
	let side = $state<Side>('buyer');
	let limit = $state(0);
	let game = $state.raw<Game>(newGame());
	let thinking = $state(false);
	let problem = $state<string | null>(null);
	let stopped = $state(false);
	let sheet = $state(false);
	let calls = $state(0);
	let starting = $state(false);
	let seed = $state('');
	let seats: Record<Side, Seat> | null = null;
	let control: AbortController | null = null;
	interface Wish {
		item: string;
		side: Side;
		limit: number;
		styleLine: string;
	}
	/** What "Send my AI" asked for, while the sheet it opened is still there. Nothing else starts a game. */
	let pending = $state.raw<Wish | null>(null);
	function want(wish: Wish | null) {
		pending = wish;
		saveDraft('market', wish);
	}
	let heading = $state<HTMLElement>();
	/** What was chosen before a sign-in left the page is back. The form then starts again from it. */
	let restored = $state(false);
	/** The page was left. Whatever was still waiting must not start anything. */
	let gone = false;
	let style = $state('');

	const calls8 = maxCalls(MAX_TURNS);
	const puppets = $derived(pickPuppets(seed));
	const theirs = $derived(otherSide(side));
	const over = $derived(game.end !== null || stopped);
	const merchantLimit = $derived(theirs === 'seller' ? item.floor : item.cap);
	const limits = $derived({
		floor: side === 'seller' ? limit : merchantLimit,
		cap: side === 'buyer' ? limit : merchantLimit
	});

	onMount(async () => {
		const back = cameBack();
		const wish = readDraft<Wish>('market');
		if (wish) {
			// The page was left for a sign-in, or loaded again. Put back what was chosen.
			({ side, limit } = wish);
			item = getItem(wish.item);
			style = wish.styleLine;
			restored = true;
			if (back) pending = wish;
		}
		if (page.url.searchParams.has('chatgpt')) sheet = true;
		else if (hasConsent()) {
			await ai.start();
			// OpenRouter came back to this page. Its answer is read by now.
			if (pending && !gone) void begin(pending.limit, pending.styleLine);
		}
	});
	// Whoever leaves has stopped the game: nobody is left to press Stop.
	onDestroy(() => {
		gone = true;
		control?.abort();
	});

	async function go(next: Step) {
		step = next;
		await tick();
		heading?.focus();
	}

	async function begin(chosenLimit: number, styleLine: string) {
		const refocus = holdFocus();
		starting = true;
		const ready = await ai.prepare();
		starting = false;
		if (gone) return;
		await refocus();
		if (!ready) {
			want({ item: item.id, side, limit: chosenLimit, styleLine });
			sheet = true;
			return;
		}
		want(null);
		limit = chosenLimit;
		style = styleLine;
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
		if (!gone) void play();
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

	/** A ChatGPT sign-in leaves the page and ends this game. What was chosen for it comes back. */
	function reconnect() {
		want({ item: item.id, side, limit, styleLine: style });
		sheet = true;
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
</script>

<svelte:head>
	<title>The Market · Quiet Loss</title>
	<meta name="description" content="Send your own AI to haggle, alone or against a friend's." />
</svelte:head>

{#if step === 'setup'}
	<div class="setup">
		<div class="words">
			<h1 bind:this={heading} tabindex="-1">Send your AI to haggle</h1>
			<p>
				Your AI against a merchant that follows fixed rules. Pick a deal and a limit, then watch.
				Code makes sure your AI never goes past the limit.
			</p>
			{#if withSomeone}<p>
					Or <a href="/market/room">haggle with someone</a>: your AI against theirs.
				</p>{/if}
			<div class="duo" aria-hidden="true">
				<Puppet who="tamsin" /><Puppet who="wick" side="buyer" />
			</div>
		</div>
		{#key restored}<Setup
				{item}
				{side}
				button="Send my AI"
				busy={starting}
				chosen={limit || null}
				chosenStyle={style}
				onready={begin}
			>
				{#snippet before()}<ItemFields bind:item bind:side />{/snippet}
				<p class="fine" role="status">
					{starting
						? ai.signingIn
							? 'Say yes in the AI Wallet window.'
							: 'Looking for your AI…'
						: `Uses up to ${calls8} answers on your own AI plan. ${T.mk_coins}`}
					{#if starting && ai.signingIn}<button
							type="button"
							class="btn-link"
							onclick={() => ai.leaveWallet()}
						>
							Use another way
						</button>{/if}
				</p>
			</Setup>{/key}
	</div>
{:else}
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
				{#if ai.connected}
					<button class="btn btn-main" onclick={play}>Try again</button>
				{:else}
					<button class="btn btn-main" onclick={reconnect}>Connect your AI</button>
				{/if}{/if}
		</div>
	{:else}
		<div class="paper end">
			{#if game.end?.kind === 'deal'}
				<Gain {side} {limits} end={game.end} />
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
				<button class="btn btn-main" onclick={() => go('setup')}>Haggle again</button>
				{#if withSomeone}<a class="btn" href="/market/room">Haggle with someone</a>{/if}
			</div>
		</div>
	{/if}
	{#if ai.connected}<Account onopen={() => (sheet = true)} />{/if}
{/if}

{#if sheet}
	<ConnectSheet
		cost="One game uses up to {calls8} answers."
		auto={pending !== null}
		onclose={() => {
			sheet = false;
			want(null);
		}}
		onready={() => {
			sheet = false;
			if (!ai.connected) return;
			if (pending && step === 'setup') void begin(pending.limit, pending.styleLine);
			else if (pending && problem && !over) {
				want(null);
				void play();
			}
		}}
	/>
{/if}

<style>
	.setup {
		display: grid;
		gap: 1.25rem 2.5rem;
		padding-top: 1rem;
	}
	.words {
		display: grid;
		align-content: start;
		gap: 0.9rem;
	}
	.fine {
		font-size: 0.9375rem;
	}
	h1:focus {
		outline: none;
	}
	.small {
		padding: 0.25rem 0 0.75rem;
		font-size: clamp(1.75rem, 1.2rem + 1.8vw, 2.25rem);
		text-align: center;
	}
	.duo {
		display: none;
	}
	@media (min-width: 900px) {
		.setup {
			grid-template-columns: minmax(0, 1fr) minmax(0, 36rem);
		}
		.duo {
			display: flex;
			justify-content: space-around;
			padding-top: 1.5rem;
		}
		.duo > :global(.puppet) {
			width: 190px;
		}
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
</style>
