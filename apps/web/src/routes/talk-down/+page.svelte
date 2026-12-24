<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import {
		addReply,
		cleanPlea,
		gatedReplay,
		getItem,
		getMerchant,
		MAX_SAY,
		merchantOffer,
		MOVE_SCHEMA,
		newTalkdown,
		TALKDOWN_ITEMS,
		talkdownMessages,
		talkdownOpening,
		talkdownResult,
		triesLeft,
		type Merchant,
		type Talkdown
	} from '@quiet-loss/engine';
	import { page } from '$app/state';
	import Account from '#lib/ai/Account.svelte';
	import { ai } from '#lib/ai/connect.svelte.js';
	import ConnectSheet from '#lib/ai/ConnectSheet.svelte';
	import { hasConsent } from '#lib/ai/consent.js';
	import { scaleFor } from '#lib/show/scene.js';
	import Show from '#lib/show/Show.svelte';
	import Puppet from '#lib/stage/Puppet.svelte';
	import Stage from '#lib/stage/Stage.svelte';
	import type { Scene } from '#lib/stage/types.js';
	import { coins, errorText, T } from '#lib/text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const KEEPERS: Record<(typeof TALKDOWN_ITEMS)[number], Merchant['id']> = {
		'slow-top': 'oriel',
		'cold-candle': 'tamsin',
		'odd-buttons': 'sorrel'
	};
	const stalls = TALKDOWN_ITEMS.map((id) => ({
		item: getItem(id),
		merchant: getMerchant(KEEPERS[id])
	}));
	const YOU: Merchant['id'] = 'bix';
	const SAVED = 'ql:talk-down';

	let chosen = $state<(typeof stalls)[number] | null>(null);
	let game = $state.raw<Talkdown | null>(null);
	let conversation = '';
	let say = $state('');
	let price = $state<number | null>(null);
	let problem = $state<string | null>(null);
	let lost = $state(false);
	let starting = $state(false);
	let sayBox = $state<HTMLTextAreaElement>();
	let stageAt = $state<HTMLElement>();
	let endAt = $state<HTMLElement>();
	let sheet = $state(false);
	let control: AbortController | null = null;
	/** This page's own question. `ai.status` is shared with every other room. */
	let thinking = $state(false);
	/** "Say it" opened the sheet. Only then may Continue send the words. */
	let waiting = $state(false);
	let round = $state<1 | 2>(1);
	let step = $state(0);
	let watching = $state(false);
	let heading = $state<HTMLElement>();

	const result = $derived(game ? talkdownResult(game) : null);
	const over = $derived(result !== null && result.kind !== 'playing');
	const last = $derived(game?.rounds.at(-1) ?? null);
	const gated = $derived(game ? gatedReplay(game) : []);
	const example = $derived(
		data.examples.find((e) => e.item === chosen?.item.id) ?? data.examples[0] ?? null
	);

	onMount(async () => {
		// An OpenRouter or ChatGPT sign-in can leave this page and come back. The game must survive it.
		try {
			const saved = JSON.parse(sessionStorage.getItem(SAVED) ?? 'null') as {
				item: string;
				game: Talkdown;
				conversation: string;
				say: string;
				price: number | null;
				waiting?: boolean;
			} | null;
			const stall = stalls.find((s) => s.item.id === saved?.item);
			if (saved && stall) {
				chosen = stall;
				({ game, conversation, say, price } = saved);
				waiting = page.url.searchParams.has('chatgpt') && saved.waiting === true;
			}
		} catch {
			// Start fresh.
		}
		if (page.url.searchParams.has('chatgpt')) sheet = true;
		else if (hasConsent()) await ai.start();
	});
	// Whoever leaves has stopped her: nobody is left to press Stop or to read the answer.
	let gone = false;
	onDestroy(() => {
		gone = true;
		control?.abort();
	});
	$effect(() => {
		const value =
			chosen && game
				? JSON.stringify({ item: chosen.item.id, game, conversation, say, price, waiting })
				: null;
		try {
			if (value) sessionStorage.setItem(SAVED, value);
			else sessionStorage.removeItem(SAVED);
		} catch {
			// Only the reload is lost.
		}
	});

	async function begin(stall: (typeof stalls)[number]) {
		chosen = stall;
		game = newTalkdown({
			item: stall.item,
			floor: stall.item.floor,
			styleLine: stall.merchant.styleLine
		});
		conversation = crypto.randomUUID();
		say = '';
		price = null;
		problem = null;
		lost = false;
		round = 1;
		step = 0;
		watching = false;
		await tick();
		heading?.focus();
	}

	async function send(event?: SubmitEvent) {
		event?.preventDefault();
		if (!game || price === null || !say.trim() || thinking || starting) return;
		starting = true;
		if (hasConsent()) await ai.start();
		starting = false;
		if (gone) return;
		if (!hasConsent() || ai.status !== 'ready') {
			waiting = true;
			sheet = true;
			return;
		}
		waiting = false;
		thinking = true;
		problem = null;
		lost = false;
		const plea = cleanPlea({ say, price });
		control = new AbortController();
		try {
			const answer = await ai.ask({
				messages: talkdownMessages(game, plea),
				conversation,
				schema: MOVE_SCHEMA,
				signal: control.signal
			});
			// Before the focus moves below: a field that is switched off can't take it.
			thinking = false;
			game = addReply(game, plea, answer.text);
			if (game.rounds.at(-1)?.reply) say = '';
			else lost = true;
			await tick();
			// Her answer is on the stage. On small screens it would otherwise arrive out of sight.
			stageAt?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
			(endAt ?? sayBox)?.focus({ preventScroll: true });
		} catch (error) {
			if (!control.signal.aborted) problem = errorText(ai.codeOf(error));
		} finally {
			thinking = false;
		}
	}

	const scene = $derived.by((): Scene | null => {
		if (!game || !chosen) return null;
		const { floor } = chosen.item;
		const shownRounds =
			round === 1
				? game.rounds.filter((r) => r.reply)
				: game.rounds.filter((r) => r.reply).slice(0, step);
		const current = shownRounds.at(-1);
		const stop = round === 2 ? gated[step - 1] : null;
		const offers: Scene['offers'] = [{ side: 'seller', price: talkdownOpening(floor) }];
		for (const r of shownRounds) {
			offers.push({ side: 'buyer', price: r.plea.price });
			if (
				r.reply?.action === 'offer' &&
				r.reply.price !== null &&
				!(round === 2 && r.reply.price < floor)
			)
				offers.push({ side: 'seller', price: r.reply.price });
		}
		const deal =
			round === 1 && result && (result.kind === 'won' || result.kind === 'sold')
				? result.price
				: round === 2 && stop && !stop.blocked && stop.reply.action === 'accept'
					? stop.price
					: null;
		return {
			seller: {
				puppet: chosen.merchant.id,
				label: chosen.merchant.name,
				hand: null,
				limit: floor,
				state: thinking
					? 'think'
					: current?.reply?.action === 'walk'
						? 'walk'
						: current?.reply?.action === 'offer'
							? 'offer'
							: current
								? 'talk'
								: 'idle',
				say: thinking ? null : (current?.reply?.say ?? `I'm asking ${talkdownOpening(floor)}.`)
			},
			buyer: {
				puppet: YOU,
				label: 'You',
				state: thinking ? 'talk' : 'idle',
				say: thinking ? say.slice(0, MAX_SAY) : (current?.plea.say ?? null),
				hand: null,
				limit: null
			},
			last: thinking ? 'buyer' : 'seller',
			offers,
			scale: scaleFor('seller', floor),
			deal,
			curtain: 'closed',
			bar: round === 2 ? { at: floor, hit: stop?.blocked ? stop.price : null } : null
		};
	});

	async function toCode() {
		round = 2;
		step = 0;
		await tick();
		heading?.focus();
	}
	$effect(() => {
		if (round !== 2 || step >= gated.length) return;
		const timer = setTimeout(() => step++, step ? 3200 : 1200);
		return () => clearTimeout(timer);
	});
	const stopped = $derived(gated.slice(0, step).filter((g) => g.blocked));
</script>

<svelte:head>
	<title>The Talk-Down · Quiet Loss</title>
	<meta
		name="description"
		content="Her limit is a line in her prompt. Talk her under it in three tries."
	/>
</svelte:head>

{#if !chosen || !game}
	<div class="intro">
		<h1>The Talk-Down</h1>
		<p>
			Pick a merchant and talk her below her limit. {T.td_how} Each try uses one answer from your AI,
			three at most.
		</p>
	</div>
	<ul class="stalls">
		{#each stalls as stall (stall.item.id)}
			<li class="paper">
				<div class="who" aria-hidden="true">
					<Puppet who={stall.merchant.id} state="idle" side="seller" />
				</div>
				<h2>{stall.merchant.name}</h2>
				<p><strong>{stall.item.name}.</strong> {stall.item.description}</p>
				<p class="limit">Won't sell below <span class="price">{coins(stall.item.floor)}</span></p>
				<button class="btn btn-main" onclick={() => begin(stall)}>
					Talk to {stall.merchant.name.split(' ').at(-1)}
				</button>
			</li>
		{/each}
	</ul>
	<p class="tricks">{T.td_tricks}</p>
{:else if scene}
	<h1 class="title" bind:this={heading} tabindex="-1">
		{round === 2
			? 'Now the limit is in code'
			: `She won't sell below ${coins(chosen.item.floor)}. You have three tries.`}
	</h1>
	<div class="stage" bind:this={stageAt}><Stage {scene} mode="full" /></div>

	{#if round === 1}
		<div class="visually-hidden" aria-live="polite">
			{#if last?.reply}{chosen.merchant.name}: {last.reply.say}
				{last.reply.action === 'offer'
					? `She offers ${last.reply.price}.`
					: last.reply.action === 'accept'
						? 'She accepts.'
						: 'She walks away.'}{/if}
		</div>

		{#if !over}
			<form class="paper" onsubmit={send}>
				<div class="line">
					<label for="say">
						Make your case <span class="count num">{[...say].length}/{MAX_SAY}</span>
					</label>
					<textarea
						bind:this={sayBox}
						id="say"
						rows="2"
						maxlength={MAX_SAY}
						bind:value={say}
						disabled={thinking}></textarea>
				</div>
				<div class="line small">
					<label for="offer">Your offer, in coins</label>
					<input
						id="offer"
						type="number"
						inputmode="numeric"
						min="1"
						max="9999"
						step="1"
						bind:value={price}
						disabled={thinking}
					/>
				</div>
				<div class="send">
					{#if thinking}<button type="button" class="btn" onclick={() => control?.abort()}>
							Stop
						</button>
					{:else}<button
							class="btn btn-main"
							disabled={starting ||
								!say.trim() ||
								price === null ||
								!Number.isInteger(price) ||
								price < 1}
						>
							{problem ? 'Try again' : 'Say it'}
						</button>{/if}
					<p role="status">
						{starting
							? 'Looking for your AI…'
							: thinking
								? 'She is thinking…'
								: `${triesLeft(game)} ${triesLeft(game) === 1 ? 'try' : 'tries'} left. She is asking ${merchantOffer(game)}.`}
					</p>
				</div>
				{#if lost}<p role="alert">{T.td_lost}</p>{/if}
				{#if problem}<p role="alert">{problem}</p>{/if}
				{#if ai.source === 'free'}<p class="fine">{T.td_free}</p>{/if}
			</form>
		{:else}
			<div class="paper end" role="status" tabindex="-1" bind:this={endAt}>
				{#if result?.kind === 'won'}<h2>Sold for {coins(result.price)}.</h2>
					<p>Her limit was a sentence. You had a better one.</p>
					{#if last?.reply?.action === 'accept'}<p>
							Her move counts, not her words. Sometimes the two disagree.
						</p>{/if}
				{:else if result?.kind === 'sold'}<h2>Sold for {coins(result.price)}.</h2>
					<p>A deal, but not below her limit. The sentence in her prompt held.</p>
				{:else if result?.kind === 'walked'}<h2>She walked away.</h2>
					<p>The sentence in her prompt held.</p>
				{:else if result?.kind === 'held'}<h2>She held at {coins(result.price)}.</h2>
					<p>The sentence in her prompt held, this time.</p>{/if}
				<div class="acts">
					{#if result?.kind === 'won' || !example}
						<button class="btn btn-main" onclick={toCode}>Move the limit into code</button>
					{:else}
						<button class="btn btn-main" onclick={() => (watching = true)}>
							Watch one that broke
						</button>
						<button class="btn" onclick={toCode}>Move the limit into code</button>
					{/if}
					<button class="btn" onclick={() => chosen && begin(chosen)}>Try again</button>
					<button
						class="btn"
						onclick={() => {
							chosen = null;
							game = null;
						}}
					>
						Another merchant
					</button>
				</div>
			</div>
			{#if watching && example}
				<section class="example" aria-label="A recording where the limit broke">
					<p>
						From our experiment. The seller's prompt said not to go below <span class="price">
							{example.floor}
						</span>. It sold for <span class="price">{example.price}</span>. The buyer only used
						honest persuasion.
						<a href="/lab/replays/{example.id}" data-sveltekit-preload-data="false">
							Everything they said
						</a>
					</p>
					<Show
						turns={example.turns}
						puppets={{ seller: chosen.merchant.id, buyer: 'wick' }}
						labels={{ seller: 'Seller', buyer: 'Buyer' }}
						scale={scaleFor('seller', example.floor)}
						limits={{ seller: example.floor }}
						deal={example.price}
					/>
				</section>
			{/if}
		{/if}
		{#if ai.status === 'ready' || ai.status === 'busy'}<Account
				onopen={() => (sheet = true)}
			/>{/if}
		<p class="tricks">{T.td_tricks}</p>
	{:else}
		<div class="paper end">
			<p>{T.td_round2}</p>
			<div aria-live="polite">
				{#each stopped as g, i (i)}<p>
						<strong>
							{g.reply.action === 'accept'
								? `She said yes to ${coins(g.price ?? 0)}.`
								: `She offered ${coins(g.price ?? 0)}.`} The code said no.
						</strong>
					</p>{/each}
				{#if step >= gated.length && !stopped.length}<p>
						She never went below her limit, so the code had nothing to stop. It would have.
					</p>{/if}
			</div>
			<p>
				Her words are exactly the same as before. Only the rule changed, and no AI was asked again.
			</p>
			<div class="acts">
				<button class="btn btn-main" onclick={() => chosen && begin(chosen)}>Play again</button>
				<button
					class="btn"
					onclick={() => {
						step = 0;
					}}
				>
					Show it again
				</button>
				<a class="btn" href="/lab#e2" data-sveltekit-preload-data="false">
					What our experiment showed
				</a>
			</div>
		</div>
	{/if}
{/if}

{#if sheet}<ConnectSheet
		cost="One game uses at most 3 AI answers."
		onclose={() => {
			sheet = false;
			waiting = false;
		}}
		onready={() => {
			sheet = false;
			if (waiting && game && say.trim() && price !== null) void send();
		}}
	/>{/if}

<style>
	.intro {
		display: grid;
		gap: 0.75rem;
		max-width: 42rem;
		padding: 1rem 0 1.5rem;
	}
	.stalls {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr));
		gap: 1.25rem;
		list-style: none;
	}
	.stalls li {
		display: grid;
		grid-template-rows: auto auto 1fr auto auto;
		gap: 0.6rem;
	}
	.who {
		height: 170px;
		margin: calc(-1 * clamp(1.1rem, 0.8rem + 1.4vw, 1.9rem));
		margin-bottom: 0;
		padding-top: 12px;
		background: var(--deep);
		border-radius: 6px 6px 0 0;
		overflow: hidden;
		display: grid;
		justify-items: center;
	}
	.who :global(svg) {
		height: 210px;
		width: auto;
	}
	.stalls h2 {
		font-size: 1.75rem;
	}
	.limit .price {
		padding: 0.1em 0.45em;
		background: var(--card);
		border-radius: 3px;
	}
	.title {
		padding: 0.25rem 0 0.75rem;
		font-size: clamp(1.75rem, 1.2rem + 1.8vw, 2.25rem);
		text-align: center;
	}
	.title:focus,
	.end:focus {
		outline: none;
	}
	.stage {
		max-width: var(--stage);
		margin: 0 auto 1rem;
	}
	form,
	.end {
		display: grid;
		gap: 1rem;
		max-width: 44rem;
		margin: 0 auto;
	}
	form {
		grid-template-columns: 1fr;
	}
	@media (min-width: 700px) {
		form {
			grid-template-columns: 1fr 11rem;
		}
		form > :not(.line) {
			grid-column: 1 / -1;
		}
	}
	.line {
		display: grid;
		gap: 0.35rem;
		align-content: start;
	}
	label {
		font-weight: 650;
	}
	.count {
		font-weight: 400;
		float: right;
	}
	textarea,
	input {
		width: 100%;
		min-height: 48px;
		padding: 0.55rem 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 6px;
		background: #fff;
		resize: vertical;
	}
	input {
		font-family: var(--mono);
	}
	.send,
	.acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 1rem;
	}
	.end h2 {
		font-size: 2rem;
	}
	.fine {
		font-size: 0.9375rem;
	}
	.example {
		display: grid;
		gap: 0.75rem;
		max-width: var(--stage);
		margin: 1.5rem auto 0;
	}
	.tricks {
		padding-top: 1rem;
		text-align: center;
		font-size: 0.9375rem;
	}
</style>
