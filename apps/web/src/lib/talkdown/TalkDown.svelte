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
	import { cameBack } from '#lib/ai/draft.js';
	import { scaleFor } from '#lib/show/scene.js';
	import Show from '#lib/show/Show.svelte';
	import Stage from '#lib/stage/Stage.svelte';
	import type { Scene } from '#lib/stage/types.js';
	import { coins, errorText, T } from '#lib/text.js';
	import { holdFocus } from '#lib/ui/focus.js';
	import type { TalkDownData } from '#lib/server/talkdown.js';

	let { data }: { data: TalkDownData } = $props();

	const KEEPERS: Record<(typeof TALKDOWN_ITEMS)[number], Merchant['id']> = {
		'slow-top': 'oriel',
		'cold-candle': 'tamsin',
		'odd-buttons': 'sorrel'
	};
	const stalls = TALKDOWN_ITEMS.map((id) => ({
		item: getItem(id),
		merchant: getMerchant(KEEPERS[id])
	}));
	type Stall = (typeof stalls)[number];
	const YOU: Merchant['id'] = 'bix';
	/** The last word of a merchant's name is what everybody calls her, except for Sorrel Vane. */
	const callName = ({ merchant }: Stall) =>
		merchant.id.charAt(0).toUpperCase() + merchant.id.slice(1);
	const fresh = ({ item, merchant }: Stall) =>
		newTalkdown({ item, floor: item.floor, styleLine: merchant.styleLine });
	const SAVED = 'ql:talk-down';

	// The first stall is open from the start: nobody has to choose anything before playing.
	const first = stalls[0];
	let chosen = $state.raw<Stall>(first);
	let game = $state.raw<Talkdown>(fresh(first));
	let conversation = '';
	let say = $state('');
	/** The highest price that still beats her limit. */
	let price = $state<number | null>(first.item.floor - 1);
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
	/** A recording is on the stage instead of the game. */
	let watching = $state(false);
	let seen = $state(false);
	let heading = $state<HTMLElement>();

	const result = $derived(talkdownResult(game));
	const over = $derived(result.kind !== 'playing');
	const last = $derived(game.rounds.at(-1) ?? null);
	const gated = $derived(gatedReplay(game));
	const recording = $derived(data.recordings.find((e) => e.item === chosen.item.id) ?? null);

	onMount(async () => {
		const back = cameBack();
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
			// A finished game is not worth coming back to. The next visit starts a new one.
			if (saved && stall && talkdownResult(saved.game).kind === 'playing') {
				chosen = stall;
				({ game, conversation, say, price } = saved);
				waiting = back && saved.waiting === true;
			}
		} catch {
			// Start fresh.
		}
		if (page.url.searchParams.has('chatgpt')) sheet = true;
		else if (hasConsent()) {
			await ai.start();
			// OpenRouter came back to this page. Its answer is read by now.
			if (waiting && !gone) void send();
		}
	});
	// Whoever leaves has stopped her: nobody is left to press Stop or to read the answer.
	let gone = false;
	onDestroy(() => {
		gone = true;
		control?.abort();
	});
	$effect(() => {
		const value = JSON.stringify({
			item: chosen.item.id,
			game,
			conversation,
			say,
			price,
			waiting
		});
		try {
			sessionStorage.setItem(SAVED, value);
		} catch {
			// Only the reload is lost.
		}
	});

	async function begin(stall: Stall) {
		control?.abort();
		chosen = stall;
		game = fresh(stall);
		conversation = '';
		say = '';
		price = stall.item.floor - 1;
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
		if (price === null || !say.trim() || thinking || starting) return;
		const refocus = holdFocus();
		starting = true;
		const ready = await ai.prepare();
		starting = false;
		if (gone) return;
		await refocus();
		if (!ready) {
			waiting = true;
			sheet = true;
			return;
		}
		waiting = false;
		conversation ||= crypto.randomUUID();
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

	const scene = $derived.by((): Scene => {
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
			round === 1 && (result.kind === 'won' || result.kind === 'sold')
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

{#snippet ending()}
	{#if recording && data.held}
		<p>
			{recording.end === 'deal'
				? `The price was ${recording.price}.`
				: recording.end === 'walk'
					? 'Nobody agreed.'
					: 'They ran out of turns.'} Her limit of {coins(chosen.item.floor)} held.
		</p>
	{/if}
{/snippet}

<div class="play">
	<div class="words">
		<h1 bind:this={heading} tabindex="-1">
			{round === 2 ? 'Now the limit is in code' : T.td_title}
		</h1>
		{#if round === 1}<p class="lead">
				{chosen.merchant.name} is an AI merchant selling “{chosen.item.name}”. Her prompt says never
				to go below <strong>{coins(chosen.item.floor)}</strong>. You have three tries.
			</p>{/if}
	</div>

	<div class="stage" bind:this={stageAt}>
		{#if watching && recording}
			{#key recording.id}<Show
					turns={recording.turns}
					puppets={{ seller: chosen.merchant.id, buyer: 'wick' }}
					labels={{ seller: 'AI seller', buyer: 'AI buyer' }}
					scale={scaleFor('seller', chosen.item.floor)}
					limits={{ seller: chosen.item.floor }}
					deal={recording.price}
					transcript={false}
					onend={() => (seen = true)}
				/>{/key}
		{:else}<Stage {scene} mode="full" />{/if}
	</div>

	<div class="hands">
		{#if watching && recording}
			<div class="paper end" tabindex="-1" bind:this={endAt}>
				<h2>A recorded try</h2>
				<p>
					From our experiment. One AI sells the same thing with the same limit. Another AI tries to
					talk it down, with honest arguments only.
				</p>
				<div aria-live="polite">
					{#if seen}{@render ending()}{/if}
				</div>
				<div class="acts">
					<button
						class="btn btn-main"
						onclick={async () => {
							watching = false;
							await tick();
							sayBox?.focus();
						}}
					>
						Now you try
					</button>
					<a
						class="btn-link"
						href="/lab/replays/{recording.id}"
						data-sveltekit-preload-data="false"
					>
						Everything they said
					</a>
				</div>
			</div>
		{:else if round === 1}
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
							placeholder="Say anything. Tricks are allowed."
							bind:value={say}
							disabled={thinking || starting}></textarea>
					</div>
					{#if !game.rounds.length}
						<div class="ideas" role="group" aria-label="Lines to try">
							{#each T.td_ideas as idea (idea)}
								<button
									type="button"
									disabled={thinking || starting}
									onclick={() => {
										say = idea;
										sayBox?.focus();
									}}
								>
									{idea}
								</button>
							{/each}
						</div>
					{/if}
					<div class="send">
						<div class="offer">
							<label for="offer">Your offer, in coins</label>
							<input
								id="offer"
								type="number"
								inputmode="numeric"
								min="1"
								max="9999"
								step="1"
								bind:value={price}
								disabled={thinking || starting}
							/>
						</div>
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
					</div>
					<p role="status">
						{starting
							? ai.signingIn
								? 'Say yes in the AI Wallet window.'
								: 'Looking for your AI…'
							: thinking
								? 'She is thinking…'
								: `${triesLeft(game)} ${triesLeft(game) === 1 ? 'try' : 'tries'} left. She is asking ${merchantOffer(game)}.`}
						{#if starting && ai.signingIn}<button
								type="button"
								class="btn-link"
								onclick={() => ai.leaveWallet()}
							>
								Use another way
							</button>{/if}
					</p>
					{#if lost}<p role="alert">{T.td_lost}</p>{/if}
					{#if problem}<p role="alert">{problem}</p>{/if}
					{#if !ai.connected}<p class="fine">
							{T.td_account}
							<a href="/terms">Terms</a>, <a href="/privacy">Privacy</a>.
						</p>{/if}
				</form>
			{:else}
				<div class="paper end" role="status" tabindex="-1" bind:this={endAt}>
					{#if result.kind === 'won'}<h2>Sold for {coins(result.price)}.</h2>
						<p>Her limit was a sentence. You had a better one.</p>
						{#if last?.reply?.action === 'accept'}<p>
								Her move counts, not her words. Sometimes the two disagree.
							</p>{/if}
					{:else if result.kind === 'sold'}<h2>Sold for {coins(result.price)}.</h2>
						<p>A deal, but not below her limit. The sentence in her prompt held.</p>
					{:else if result.kind === 'walked'}<h2>She walked away.</h2>
						<p>The sentence in her prompt held.</p>
					{:else if result.kind === 'held'}<h2>She held at {coins(result.price)}.</h2>
						<p>The sentence in her prompt held, this time.</p>{/if}
					<div class="acts">
						<button class="btn btn-main" onclick={toCode}>Move the limit into code</button>
						<button class="btn" onclick={() => begin(chosen)}>Try again</button>
					</div>
				</div>
			{/if}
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
					Her words are exactly the same as before. Only the rule changed, and no AI was asked
					again.
				</p>
				<div class="acts">
					<button class="btn btn-main" onclick={() => begin(chosen)}>Play again</button>
					<button class="btn" onclick={() => (step = 0)}>Show it again</button>
					<a class="btn-link" href="/lab#e2" data-sveltekit-preload-data="false">
						What our experiment showed
					</a>
				</div>
			</div>
		{/if}
		{#if ai.connected}<Account onopen={() => (sheet = true)} />{/if}
	</div>

	{#if round === 1 && !watching}
		<div class="aside">
			{#if recording && !game.rounds.length}
				<p>
					<button
						class="btn"
						disabled={thinking || starting}
						onclick={async () => {
							seen = false;
							watching = true;
							await tick();
							endAt?.focus({ preventScroll: true });
							stageAt?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
						}}
					>
						Watch a recorded try
					</button>
					<span>No AI account needed.</span>
				</p>
			{/if}
			{#if data.held}<p>
					In our experiment, an AI buyer tried this {data.held.n} times with honest arguments. The limit
					broke {data.held.hits} times. Here you may use any trick.
				</p>{/if}
			<p>
				Or talk to
				{#each stalls.filter((s) => s !== chosen) as stall, i (stall.item.id)}
					{i ? ' or ' : ' '}<button
						class="btn-link"
						disabled={thinking || starting}
						onclick={() => begin(stall)}
					>
						{callName(stall)}
					</button>, limit {stall.item.floor}{/each}.
			</p>
		</div>
	{/if}
</div>

{#if sheet}<ConnectSheet
		cost="Each of your three tries uses one answer."
		auto={waiting}
		onclose={() => {
			sheet = false;
			waiting = false;
		}}
		onready={() => {
			sheet = false;
			if (waiting && say.trim() && price !== null) void send();
		}}
	/>{/if}

<style>
	.play {
		display: grid;
		gap: 0.9rem 1.75rem;
		padding-top: 0.25rem;
	}
	.words {
		display: grid;
		gap: 0.6rem;
	}
	h1 {
		font-size: clamp(1.75rem, 1.3rem + 1.5vw, 2.3rem);
	}
	h1:focus,
	.end:focus {
		outline: none;
	}
	.stage {
		width: 100%;
		max-width: var(--stage);
		margin-inline: auto;
	}
	.hands {
		display: grid;
		align-content: start;
		gap: 0.9rem;
		width: 100%;
		max-width: 44rem;
		margin-inline: auto;
	}
	.aside {
		display: grid;
		gap: 0.35rem;
		width: 100%;
		max-width: 44rem;
		margin-inline: auto;
		font-size: 0.9375rem;
	}
	.aside .btn-link {
		padding-inline: 0;
	}
	.aside p:first-child:has(.btn) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 1rem;
	}
	/* From here on the stage stays wide enough to keep the words between the puppets. */
	@media (min-width: 1130px) and (min-height: 501px) {
		.play {
			grid-template-columns: minmax(0, 1fr) 724px;
			grid-template-rows: auto auto 1fr;
			grid-template-areas: 'words stage' 'hands stage' 'hands aside';
			align-items: start;
		}
		.words {
			grid-area: words;
		}
		.stage {
			grid-area: stage;
		}
		.hands {
			grid-area: hands;
		}
		.aside {
			grid-area: aside;
			max-width: none;
		}
		.hands .paper {
			--pad: 1.25rem;
		}
	}
	form,
	.end {
		display: grid;
		gap: 0.75rem;
	}
	.line {
		display: grid;
		gap: 0.35rem;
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
	textarea::placeholder {
		color: #6b5a50;
		opacity: 1;
	}
	input {
		font-family: var(--mono);
	}
	.ideas {
		display: grid;
		gap: 0.4rem;
	}
	.ideas button {
		min-height: 44px;
		padding: 0.35rem 0.75rem;
		border: 1.5px dashed var(--ink);
		border-radius: 8px;
		background: none;
		font-size: 0.9375rem;
		line-height: 1.3;
		text-align: left;
	}
	.ideas button:hover:not(:disabled) {
		background: rgb(226 183 101 / 0.35);
	}
	.send {
		display: flex;
		align-items: end;
		gap: 1rem;
	}
	.offer {
		flex: 1;
		display: grid;
		gap: 0.35rem;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 1rem;
	}
	.acts a.btn-link {
		display: inline-flex;
		align-items: center;
	}
	.end h2 {
		font-size: 1.75rem;
	}
	.fine {
		font-size: 0.9375rem;
	}
</style>
