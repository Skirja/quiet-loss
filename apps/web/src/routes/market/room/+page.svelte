<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { getItem, MAX_TURNS, maxCalls, type Item, type Side } from '@quiet-loss/engine';
	import { renderSVG } from 'uqr';
	import { page } from '$app/state';
	import Account from '#lib/ai/Account.svelte';
	import { ai } from '#lib/ai/connect.svelte.js';
	import ConnectSheet from '#lib/ai/ConnectSheet.svelte';
	import { hasConsent } from '#lib/ai/consent.js';
	import { cameBack, readDraft, saveDraft } from '#lib/ai/draft.js';
	import Gain from '#lib/market/Gain.svelte';
	import ItemPicker from '#lib/market/ItemPicker.svelte';
	import Setup from '#lib/market/Setup.svelte';
	import { Room } from '#lib/room/client.svelte.js';
	import { buildScene, pickPuppets, scaleFor, turnText } from '#lib/show/scene.js';
	import Stage from '#lib/stage/Stage.svelte';
	import { coins, errorText, T } from '#lib/text.js';
	import { holdFocus } from '#lib/ui/focus.js';

	const room = new Room();
	let ready = $state(false);
	let code = $state<string | null>(null);
	let invited = $state(false);
	/** A link that lost part of its code on the way here. */
	let broken = $state(false);
	let starting = $state(false);
	let busy = $state(false);
	let sheet = $state(false);
	let copied = $state(false);
	let hideWords = $state(false);
	interface Wish {
		/** The room it was meant for. */
		code: string | null;
		limit: number;
		styleLine: string;
	}
	/** What "Seal my limit" asked for, while the sheet it opened is still there. A seal can't be undone. */
	let pending = $state.raw<Wish | null>(null);
	/** What the form starts from when this page is loaded again. */
	let chosen = $state.raw<Wish | null>(null);
	/** "Connect your AI" was pressed in the middle of a game, so a new account goes on with it. */
	let resume = $state(false);
	function want(wish: Wish | null) {
		pending = wish;
		saveDraft('room', wish);
	}
	let now = $state(Date.now());
	let heading = $state<HTMLElement>();
	/** The page was left. Whatever was still waiting must not start anything. */
	let gone = false;

	const calls = maxCalls(MAX_TURNS);
	const view = $derived(room.view);
	const item = $derived(view && getItem(view.item));
	const side = $derived(view?.you ?? 'seller');
	const theirs = $derived<Side>(side === 'seller' ? 'buyer' : 'seller');
	const link = $derived(
		room.mine?.code ? `${page.url.origin}/market/room#${room.mine.code}` : null
	);
	const seconds = $derived(
		room.deadline === null ? null : Math.max(0, Math.ceil((room.deadline - now) / 1000))
	);

	onMount(() => {
		void enter();
		const clock = setInterval(() => (now = Date.now()), 1000);
		// Another invite pasted into this tab changes only the part after the #, which loads nothing.
		const follow = () => {
			if (location.hash.slice(1) !== (room.mine?.code ?? code ?? '')) location.reload();
		};
		window.addEventListener('hashchange', follow);
		return () => {
			gone = true;
			clearInterval(clock);
			window.removeEventListener('hashchange', follow);
			room.leave();
		};
	});

	async function enter() {
		const back = cameBack();
		const hash = location.hash.slice(1);
		code = /^[a-f0-9]{32}$/.test(hash) ? hash : null;
		broken = hash !== '' && code === null;
		const wish = readDraft<Wish>('room');
		if (wish && code && wish.code === code) {
			chosen = wish;
			if (back) pending = wish;
		}
		if (code) invited = !(await room.resume(code));
		ready = true;
		if (page.url.searchParams.has('chatgpt')) sheet = true;
		else if (hasConsent()) {
			await ai.start();
			// OpenRouter came back to this page. Its answer is read by now.
			if (pending && !gone && view?.phase === 'sealing' && !view.sealed[side])
				void seal(pending.limit, pending.styleLine);
		}
	}

	async function create(chosen: Item, chosenSide: Side) {
		busy = true;
		if ((await room.create(chosen.id, chosenSide)) && room.mine?.code)
			history.replaceState(history.state, '', `#${room.mine.code}`);
		busy = false;
		await focus();
	}
	async function join() {
		if (!code) return;
		busy = true;
		if (await room.join(code)) invited = false;
		busy = false;
		await focus();
	}
	async function focus() {
		await tick();
		heading?.focus();
	}
	async function seal(limit: number, styleLine: string) {
		const refocus = holdFocus();
		starting = true;
		const canStart = await ai.prepare();
		starting = false;
		if (gone) return;
		await refocus();
		if (!canStart) {
			want({ code: room.mine?.code ?? code, limit, styleLine });
			sheet = true;
			return;
		}
		want(null);
		busy = true;
		await room.seal(limit, styleLine);
		busy = false;
	}
	async function copy() {
		if (!link) return;
		copied = await navigator.clipboard.writeText(link).then(
			() => true,
			() => false
		);
	}

	const over = $derived(
		view?.phase === 'ended' || view?.phase === 'revealed' || view?.phase === 'kept_secret'
	);
	const limits = $derived(
		view?.limits ? { floor: view.limits.seller, cap: view.limits.buyer } : null
	);
	const scene = $derived.by(() => {
		if (!view || !item) return null;
		const turns = hideWords
			? view.turns.map((t) =>
					t.side === theirs && t.move ? { ...t, move: { ...t.move, say: '…' } } : t
				)
			: view.turns;
		const mine = room.myLimit;
		return buildScene({
			turns,
			shown: turns.length,
			puppets: pickPuppets(room.mine?.id ?? ''),
			scale: scaleFor(side, mine ?? (side === 'seller' ? item.floor : item.cap)),
			labels: { [side]: 'Your AI', [theirs]: 'Their AI' } as Record<Side, string>,
			limits: { [side]: mine, ...(view.limits ? { [theirs]: view.limits[theirs] } : {}) },
			thinking: view.phase === 'haggling' ? view.toMove : null,
			// Only a deal once two people have shaken on it.
			deal:
				view.phase === 'shaken' || view.phase === 'revealed' || view.phase === 'kept_secret'
					? view.price
					: null,
			...(view.phase === 'revealed'
				? {
						hands: {
							[side]: { kind: 'visitor', name: view.agents[side]?.split(',')[0] ?? '' },
							[theirs]: { kind: 'visitor', name: view.agents[theirs]?.split(',')[0] ?? '' }
						} as const
					}
				: {})
		});
	});
	const ending = $derived(
		!view?.reason
			? ''
			: view.reason === 'left'
				? view.endedBy === side
					? 'Your AI took too long. No deal was made.'
					: T.mk_left
				: view.reason === 'stop'
					? view.endedBy === side
						? 'You stopped the haggling.'
						: T.mk_left
					: view.reason === 'walk'
						? view.endedBy === side
							? 'Your AI walked away.'
							: 'Their AI walked away.'
						: view.reason === 'declined'
							? view.endedBy === side
								? 'You turned the deal down.'
								: 'They turned the deal down.'
							: view.reason === 'timeout'
								? 'No deal. They ran out of turns.'
								: "No deal. An AI's answers couldn't be read."
	);
	const closed = $derived(
		room.problem === 'closed' ||
			room.problem === 'full' ||
			room.problem === 'missing' ||
			room.problem === 'wrong_code'
	);
	const title = $derived(
		!view
			? 'Haggle with someone'
			: view.phase === 'waiting'
				? 'Invite someone'
				: view.phase === 'sealing'
					? view.sealed[side]
						? 'Your limit is sealed'
						: `${side === 'seller' ? 'Selling' : 'Buying'} ${item?.name ?? ''}`
					: view.phase === 'haggling'
						? (item?.name ?? '')
						: view.phase === 'tentative'
							? `Shake on ${coins(view.price ?? 0)}?`
							: view.phase === 'shaken'
								? `Sold for ${coins(view.price ?? 0)}`
								: view.phase === 'revealed'
									? 'Both limits are open'
									: view.phase === 'kept_secret'
										? `Sold for ${coins(view.price ?? 0)}`
										: 'No deal'
	);
</script>

<svelte:head>
	<title>Haggle with someone · Quiet Loss</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if broken}
	<div class="paper note">
		<h1>This link is incomplete</h1>
		<p>Part of it got lost on the way. Ask for it again, and copy all of it.</p>
		<a class="btn btn-main" href="/market/room" data-sveltekit-reload>Open your own</a>
	</div>
{:else if view?.phase === 'ended' && !view.sealed.seller && !view.sealed.buyer && !view.turns.length}
	<div class="paper note" role="status">
		<h1>The stall is closed</h1>
		<p>
			{view.reason === 'left'
				? 'Nobody came in time.'
				: view.endedBy === side
					? 'You closed it before the haggling began.'
					: 'The other side left before the haggling began.'}
		</p>
		<a class="btn btn-main" href="/market/room" data-sveltekit-reload>Open another stall</a>
	</div>
{:else if closed}
	<div class="paper note">
		<h1>{T.mk_closed}</h1>
		<p>
			{room.problem === 'full' ? 'Two people are already inside.' : 'Rooms close after two hours.'}
		</p>
		<a class="btn btn-main" href="/market/room" data-sveltekit-reload>Open your own</a>
	</div>
{:else if room.problem === 'off' && !view}
	<div class="paper note">
		<h1>Rooms are asleep</h1>
		<p>Two-player rooms need our database, and it isn't answering. You can still haggle alone.</p>
		<div class="row">
			<button class="btn btn-main" onclick={() => location.reload()}>Try again</button>
			<a class="btn" href="/market">Haggle alone</a>
		</div>
	</div>
{:else}
	<h1 bind:this={heading} tabindex="-1" class={[view && 'small']}>{title}</h1>
	{#if room.problem === 'lost'}<p class="lost" role="status">
			The connection dropped. Trying again…
		</p>
	{:else if room.problem === 'off'}<p class="lost" role="status">
			Our database isn't answering. Trying again…
		</p>
	{:else if room.problem === 'busy' && !view}<p class="lost" role="status">
			Too many stalls were opened from here. Try again in an hour.
		</p>{/if}
	{#if room.missed}<p class="lost" role="alert">That didn't get through. Try again.</p>{/if}

	{#if !ready}
		<p role="status">Opening the stall…</p>
	{:else if invited}
		<div class="paper note">
			<p>Someone invites you to haggle, AI against AI.</p>
			<ul>
				<li>Your own AI account does your half, up to {calls} calls.</li>
				<li>The other person sees everything your AI says out loud. You see what theirs says.</li>
				<li>You also see which provider and model the other one uses.</li>
				<li>Nobody else can come in. The room is deleted within a day after it closes.</li>
			</ul>
			<button class="btn btn-main" disabled={busy} onclick={join}>Come in</button>
		</div>
	{:else if !view && code}
		<p role="status">Opening the stall…</p>
	{:else if !view}
		<ItemPicker button="Open a stall" {busy} onpick={create} />
		<p class="coins">
			You get a link for one other person. Each of you uses your own AI, up to {calls} calls.
		</p>
	{:else if view.phase === 'waiting' && link}
		<div class="paper invite">
			<!-- Drawn from our own link, not from anything a stranger wrote. -->
			<img
				src="data:image/svg+xml,{encodeURIComponent(renderSVG(link, { border: 2 }))}"
				alt="QR code of the invite link"
				width="220"
				height="220"
			/>
			<div>
				<label for="link">Send this link to one person</label>
				<input id="link" readonly value={link} onfocus={(e) => e.currentTarget.select()} />
				<button class="btn btn-main" onclick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
				<p role="status">Waiting for them to come in. You are the {side} of {item?.name}.</p>
				<button class="btn-link" disabled={room.stopping} onclick={() => room.stop()}>
					Close the stall
				</button>
			</div>
		</div>
	{:else if view.phase === 'sealing' && item}
		{#if view.sealed[side]}
			<div class="paper note">
				<p role="status">Waiting for the other side to seal theirs.</p>
				{#if room.myLimit !== null}<p>
						You sealed <span class="price">{coins(room.myLimit)}</span>.
					</p>{/if}
				<button class="btn" disabled={room.stopping} onclick={() => room.stop()}>Leave</button>
			</div>
		{:else}
			<Setup
				{item}
				{side}
				button="Seal my limit"
				busy={busy || starting}
				chosen={chosen?.limit ?? null}
				chosenStyle={chosen?.styleLine ?? ''}
				onready={seal}
			>
				<p>{T.mk_seal_note}</p>
				<p role="status">
					{starting
						? ai.signingIn
							? 'Say yes in the AI Wallet window.'
							: 'Looking for your AI…'
						: `Uses up to ${calls} answers on your own AI plan.`}
					{#if starting && ai.signingIn}<button
							type="button"
							class="btn-link"
							onclick={() => ai.leaveWallet()}
						>
							Use another way
						</button>{/if}
				</p>
			</Setup>
		{/if}
	{:else if scene}
		<div class="stage"><Stage {scene} mode="full" /></div>
		<ol class="visually-hidden" aria-live="polite" aria-label="What was said">
			{#each view.turns as turn (turn.n)}<li>
					{hideWords && turn.side === theirs
						? `${turn.side} ${turn.move?.action ?? 'lost the turn'} ${turn.move?.price ?? ''}`
						: turnText(turn)}
				</li>{/each}
		</ol>

		{#if view.phase === 'haggling'}
			<div class="row">
				<button class="btn" disabled={room.stopping} onclick={() => room.stop()}>Stop</button>
				<label class="check">
					<input type="checkbox" bind:checked={hideWords} />Hide their words
				</label>
				<p role="status">
					{room.stopping
						? 'Stopping…'
						: `${view.toMove === side ? 'Your AI is thinking' : 'Their AI is thinking'}${
								seconds !== null ? `, ${seconds} seconds left` : ''
							}.`}
				</p>
			</div>
			{#if room.aiProblem && !room.stopping}
				<div class="row">
					<p role="alert">
						{room.aiProblem === 'not_sent'
							? "Your AI's move didn't arrive."
							: errorText(room.aiProblem)}
					</p>
					{#if room.aiProblem === 'not_sent' || ai.connected}
						<button class="btn btn-main" onclick={() => room.retry()}>Try again</button>
					{:else}
						<button
							class="btn btn-main"
							onclick={() => {
								resume = true;
								sheet = true;
							}}
						>
							Connect your AI
						</button>
					{/if}
				</div>
			{/if}
		{:else}
			<div class="paper end">
				{#if view.phase === 'tentative'}
					<p class="big">{coins(view.price ?? 0)}</p>
					{#if room.myLimit !== null}<p>
							Your limit was <span class="price">{room.myLimit}</span>.
						</p>{/if}
					{#if view.shaken[side]}<p role="status">You shook on it. Waiting for them.</p>
					{:else}
						{#if view.shaken[theirs]}<p role="status">They have already shaken on it.</p>{/if}
						<div class="row">
							<button
								class="btn btn-main"
								disabled={room.sending}
								onclick={() => room.act({ type: 'shake' })}
							>
								Shake on it
							</button><button
								class="btn"
								disabled={room.sending}
								onclick={() => room.act({ type: 'decline' })}
							>
								No deal
							</button>
						</div>
					{/if}
				{:else if view.phase === 'shaken'}
					<p>Do you want to know how the range was shared? Both of you have to open your limit.</p>
					{#if view.opening[side]}<p role="status">
							Yours is ready. It stays hidden until they open theirs.
						</p>
						<button
							class="btn-link"
							disabled={room.sending}
							onclick={() => room.act({ type: 'keep' })}
						>
							Keep it secret after all
						</button>
					{:else}<div class="row">
							<button class="btn btn-main" disabled={room.sending} onclick={() => room.open()}>
								Open my limit
							</button><button
								class="btn"
								disabled={room.sending}
								onclick={() => room.act({ type: 'keep' })}
							>
								Keep it secret
							</button>
						</div>{/if}
				{:else if view.phase === 'revealed' && limits && view.price !== null}
					{const end = $derived({ kind: 'deal', price: view.price ?? 0, by: side } as const)}
					<Gain {side} {limits} {end} />
					<p>
						Your limit was <span class="price">
							{side === 'seller' ? limits.floor : limits.cap}
						</span>, theirs was
						<span class="price">{side === 'seller' ? limits.cap : limits.floor}</span>. Both match
						the seals from before the haggling.
					</p>
				{:else if view.phase === 'kept_secret'}<p>{T.mk_kept} The deal stands.</p>
				{:else}<p class="big">{ending}</p>{/if}
				{#if over}<a class="btn btn-main" href="/market/room" data-sveltekit-reload>
						Open another stall
					</a>{/if}
			</div>
		{/if}
		{#if view.agents[theirs]}<p class="agents">
				Against {view.agents[theirs]}, as reported by their account
			</p>{/if}
	{/if}
	{#if view && !over && ai.connected}<Account onopen={() => (sheet = true)} />{/if}
{/if}

{#if sheet}
	<ConnectSheet
		cost="One game uses up to {calls} answers."
		auto={pending !== null || resume}
		onclose={() => {
			sheet = false;
			resume = false;
			want(null);
		}}
		onready={() => {
			sheet = false;
			if (pending && view?.phase === 'sealing' && !view.sealed[side])
				void seal(pending.limit, pending.styleLine);
			else if (resume && room.aiProblem) room.retry();
			resume = false;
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
	.note,
	.end {
		display: grid;
		gap: 0.9rem;
		justify-items: start;
		max-width: 40rem;
		margin: 0 auto;
	}
	.note h1 {
		padding: 0;
	}
	.note ul {
		display: grid;
		gap: 0.4rem;
		padding-left: 1.2rem;
	}
	.coins,
	.lost,
	.agents {
		padding: 1rem 0;
		text-align: center;
	}
	.agents {
		font-size: 0.9375rem;
		padding-bottom: 0;
	}
	.invite {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem;
		justify-content: center;
		max-width: 46rem;
		margin: 0 auto;
	}
	.invite > div {
		flex: 1 1 16rem;
		display: grid;
		gap: 0.7rem;
		justify-items: start;
		align-content: start;
	}
	.invite label {
		font-weight: 700;
	}
	.invite input {
		width: 100%;
		min-height: 48px;
		padding: 0 0.7rem;
		border: 2px solid var(--ink);
		border-radius: 6px;
		background: #fff;
		font: 0.875rem var(--mono);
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
	.end .row {
		justify-content: start;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 44px;
		cursor: pointer;
	}
	.check input {
		width: 24px;
		height: 24px;
		accent-color: var(--tomato);
	}
	.big {
		font-size: 1.5rem;
		font-weight: 700;
	}
</style>
