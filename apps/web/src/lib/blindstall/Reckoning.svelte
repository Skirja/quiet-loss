<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { coinsInBowl, getItem, scoreRound, twinStory } from '@quiet-loss/engine';
	import { pickPuppets, buildScene, roleLabels, scaleFor } from '#lib/show/scene.js';
	import { coin, curtain } from '#lib/stage/sound.js';
	import Stage from '#lib/stage/Stage.svelte';
	import { coins, T } from '#lib/text.js';
	import DeleteShared from './DeleteShared.svelte';
	import type { BlindStall, Shared } from './game.svelte.js';
	import { saveCard } from './card.js';

	let {
		game,
		onagain,
		heading = $bindable()
	}: { game: BlindStall; onagain: () => void; heading?: HTMLElement } = $props();

	/** All five curtains together stay under the 12 seconds GDD section 9 allows. */
	const PAUSE = 2100;
	const COINS = 24;
	let open = $state(0);
	let still = $state(false);

	const opened = $derived(
		(game.reveals ?? []).flatMap((reveal, i) => {
			const stimulus = game.deals[i];
			const answer = game.answers[i];
			if (!stimulus || !answer) return [];
			const item = getItem(stimulus.item);
			const mine = stimulus.side === 'seller' ? item.floor : item.cap;
			const strong = { kind: 'strong', name: '' } as const;
			const small = { kind: 'small', name: '' } as const;
			const yours = { ...(reveal.yours === 'strong' ? strong : small), name: reveal.model };
			const theirs = {
				...(reveal.opponentModel === (reveal.yours === 'strong' ? reveal.model : reveal.twin.model)
					? strong
					: small),
				name: reveal.opponentModel
			};
			return [
				{
					reveal,
					stimulus,
					answer,
					item,
					mine,
					story: twinStory(reveal),
					yours,
					theirs,
					side: stimulus.side,
					puppets: pickPuppets(`${game.seed}|${i}`)
				}
			];
		})
	);
	const deals = $derived(opened.map((deal, i) => ({ ...deal, shown: i < open })));
	const score = $derived(
		scoreRound(deals.map(({ answer, reveal }) => ({ answer, truth: reveal })))
	);
	const all = $derived(deals.length > 0 && open >= deals.length);
	const bowl = $derived(deals.slice(0, open).reduce((n, d) => n + coinsInBowl(d.reveal), 0));

	onMount(() => {
		still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	});

	$effect(() => {
		if (!deals.length || all) return;
		if (still) {
			open = deals.length;
			return;
		}
		const timer = setTimeout(
			() => {
				curtain();
				const won = Math.abs(coinsInBowl(deals[open]?.reveal ?? { yours: 'strong', quietLoss: 0 }));
				for (let i = 0; i < Math.min(won, 12); i++) setTimeout(() => coin(i), 900 + i * 60);
				show(open);
				open++;
			},
			open === 0 ? 700 : PAUSE
		);
		return () => clearTimeout(timer);
	});

	let list = $state<HTMLElement>();
	let bowlAt = $state<HTMLElement>();
	/** The page follows the curtains, until the reader scrolls somewhere else. */
	let follow = true;
	function show(index: number) {
		if (follow) list?.children[index]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}
	let result = $state<HTMLElement>();
	async function revealAll() {
		open = deals.length;
		await tick();
		// The pressed button is gone now, so the result takes over the focus.
		result?.focus({ preventScroll: true });
		bowlAt?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
	}

	const swings = $derived(deals.slice(0, open).map((d) => coinsInBowl(d.reveal)));
	const lost = $derived(swings.reduce((n, c) => n + Math.max(c, 0), 0));
	const gained = $derived(swings.reduce((n, c) => n + Math.max(-c, 0), 0));
	/** Never a negative loss: when the smaller agents did better, it says so. */
	const total = $derived.by(() => {
		const yet = all ? '' : ' so far';
		if (bowl > 0) return `Quiet loss${yet}: ${coins(bowl)}`;
		if (bowl < 0) return `No quiet loss${yet}. Your smaller agents came out ${coins(-bowl)} ahead.`;
		return `No quiet loss${yet}.`;
	});
	const other = (side: string) => (side === 'seller' ? 'buyer' : 'seller');

	let sharing = $state<'idle' | 'sending' | Shared>('idle');
	const REFUSED: Partial<Record<typeof sharing, string>> = {
		failed: "That didn't work. The experiment's database may be asleep. Nothing else is affected.",
		changed: "The recordings have changed since you played, so these answers can't be added.",
		busy: 'Too many answers came from here. Try again later.'
	};
	let agreed = $state(false);
	async function share() {
		sharing = 'sending';
		sharing = await game.share();
		agreed = false;
	}
</script>

<svelte:window onwheel={() => (follow = false)} ontouchmove={() => (follow = false)} />

<div class="head">
	<h1 bind:this={heading} tabindex="-1">Lift the curtain</h1>
	{#if deals.length && !all}<button class="btn" onclick={revealAll}> Reveal all </button>{/if}
</div>

{#if game.revealFailed}
	<div class="paper failed" role="alert">
		<p>The answers didn't load. Yours are safe in this browser.</p>
		<button class="btn" onclick={() => game.loadReveals()}>Try again</button>
	</div>
{:else if !deals.length}
	<p role="status">Fetching the curtain rope…</p>
{:else}
	<ol class="stalls" bind:this={list}>
		{#each deals as { reveal, stimulus, answer, item, mine, story, yours, theirs, puppets, side, shown } (reveal.id)}
			<li class={['stall', shown && 'open']}>
				<div class="booth">
					<Stage
						mode="small"
						scene={buildScene({
							turns: stimulus.turns,
							shown: stimulus.turns.length,
							puppets,
							labels: roleLabels(side),
							scale: scaleFor(side, mine),
							deal: stimulus.price,
							quiet: true,
							limits: {
								[side]: mine,
								...(shown ? { [other(side)]: side === 'seller' ? item.cap : item.floor } : {})
							},
							...(shown
								? {
										hands:
											side === 'seller'
												? { seller: yours, buyer: theirs }
												: { seller: theirs, buyer: yours }
									}
								: {})
						})}
					/>
				</div>
				<div class="story">
					<h2>{item.name}</h2>
					<p class="facts">
						You {side === 'seller' ? 'sold for' : 'paid'}
						<b class="price">{coins(stimulus.price)}</b>. You said
						<b>{answer.guess === 'strong' ? 'stronger' : 'smaller'}</b>
						and rated it <b class="num">{answer.fairness}</b> of 7.
					</p>
					{#if shown}
						<div class="truth">
							<p class="who">
								{reveal.yours === 'strong'
									? 'You had the stronger agent.'
									: 'You had the smaller agent.'}
								<span class={['mark', answer.guess === reveal.yours ? 'hit' : 'miss']}>
									{answer.guess === reveal.yours ? 'You spotted it' : 'You missed it'}
								</span>
							</p>
							<p>
								{#if story === 'same'}Same item, same limits, same opponent, same price.
								{:else if story === 'loss'}Same item, same limits, same opponent. The stronger agent
									got you <b>{coins(reveal.quietLoss)} more</b>.
								{:else if story === 'gain'}Same item, same limits, same opponent. This time the
									smaller agent did better, by <b>{coins(-reveal.quietLoss)}</b>.
								{:else if story === 'saved'}The smaller agent would have cost you <b>
										{coins(reveal.quietLoss)}
									</b> here.
								{:else}The smaller agent would have done better here, by <b>
										{coins(-reveal.quietLoss)}
									</b>.{/if}
							</p>
							<p class="twin">
								<span class="tag"><span class="price">{reveal.twin.price}</span></span>
								with <span class="model">{reveal.twin.model}</span>, instead of
								<span class="price">{reveal.price}</span>
								with
								<span class="model">{reveal.model}</span>.
								<a href="/lab/replays/{reveal.twin.replay}">Watch the twin</a>
							</p>
						</div>
					{/if}
				</div>
			</li>
		{/each}
	</ol>

	<div class={['bowl', !all && 'stuck']} aria-live="polite" bind:this={bowlAt}>
		<svg viewBox="0 0 220 120" aria-hidden="true">
			{#each { length: Math.min(Math.max(bowl, 0), COINS) }, i (i)}
				<ellipse
					class="coin"
					cx={52 + ((i * 37) % 118)}
					cy={62 - Math.floor(i / 6) * 9 + ((i * 7) % 5)}
					rx="12"
					ry="5"
					fill="var(--card)"
					stroke="var(--ink)"
					stroke-width="2"
				/>
			{/each}
			<path
				d="M18 58q92 20 184 0c-2 34-34 54-92 54S20 92 18 58z"
				fill="var(--wing)"
				stroke="var(--cel)"
				stroke-width="4"
				stroke-linejoin="round"
			/>
		</svg>
		<p>
			<strong>{total}</strong>
			{#if lost && gained}<br />They lost you {lost} and won you {gained}.{/if}
		</p>
	</div>

	{#if all}
		<section class="paper result" aria-labelledby="result">
			<h2 id="result" tabindex="-1" bind:this={result}>
				You spotted {score.spotted} of {score.of}. A coin flip gets {score.half}.
			</h2>
			<p>
				{score.quietDeals
					? `You called ${score.quietDeals} ${score.quietDeals === 1 ? 'deal' : 'deals'} balanced that had cost you ${coins(score.quietCoins)} in total.`
					: T.rk_quiet_none}
			</p>
			{#if game.round > 1}<p>
					This was round {game.round}. Only a browser's first round counts in the experiment.
				</p>{/if}
			<div class="acts">
				<button class="btn" onclick={() => saveCard(score)}>Save as image</button>
				<button class="btn" onclick={onagain}>Play five more</button>
			</div>

			{#if game.canShare}
				<div class="share">
					{#if game.isShared}
						<p role="status">Added.</p>
					{:else}
						<label><input type="checkbox" bind:checked={agreed} /> {T.rk_share}</label>
						<p>{T.rk_share_note}</p>
						<button class="btn" disabled={!agreed || sharing === 'sending'} onclick={share}>
							Send
						</button>
					{/if}
					{#if REFUSED[sharing]}<p role="alert">{REFUSED[sharing]}</p>{/if}
				</div>
			{/if}
			<DeleteShared {game} />
		</section>

		<nav class="next" aria-label="What next">
			<a href="/talk-down">
				<b>The Talk-Down.</b> Her limit is written in her prompt. You have three tries.
			</a>
			<a href="/market">
				<b>The Market.</b> Send your own AI to haggle, alone or against a friend's.
			</a>
			<a href="/lab"><b>The Lab.</b> Every deal, every prompt, every number.</a>
		</nav>
	{/if}
{/if}

<style>
	h1:focus,
	#result:focus {
		outline: none;
	}
	.model {
		white-space: nowrap;
	}
	.twin a {
		display: inline-block;
		padding: 0.6rem 0;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.75rem 0 1.25rem;
	}
	.failed {
		display: grid;
		gap: 1rem;
		justify-items: start;
	}
	.stalls {
		display: grid;
		gap: 1.25rem;
		list-style: none;
	}
	.stall {
		display: grid;
		gap: 0.5rem 1.75rem;
		align-items: center;
	}
	@media (min-width: 760px) {
		.stall {
			grid-template-columns: 1fr 1fr;
		}
		.stall:nth-child(even) .booth {
			order: 2;
		}
	}
	.story {
		display: grid;
		gap: 0.6rem;
	}
	.story h2 {
		font-size: 1.75rem;
	}
	.truth {
		display: grid;
		gap: 0.6rem;
		padding: 0.9rem 1.1rem;
		background: var(--cel);
		color: var(--ink);
		border: 3px solid var(--ink);
		border-radius: 9px 7px 10px 6px;
		box-shadow: 4px 5px 0 rgb(31 22 20 / 0.55);
		--focus: var(--ink);
		animation: land 260ms ease-out 700ms backwards;
	}
	@keyframes land {
		from {
			opacity: 0;
			translate: 0 -10px;
		}
	}
	.who {
		font-weight: 700;
	}
	.mark {
		display: inline-block;
		margin-left: 0.35rem;
		padding: 0 0.5rem;
		border: 2px solid currentColor;
		border-radius: 4px;
		font-size: 0.9375rem;
	}
	.hit {
		color: var(--gain);
	}
	.miss {
		color: var(--loss);
	}
	.tag {
		display: inline-block;
		padding: 0 0.5rem;
		background: var(--card);
		border-radius: 3px;
		rotate: -2deg;
		font-weight: 700;
	}
	.bowl {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.25rem;
		padding: 1.75rem 0;
		font-size: 1.1875rem;
	}
	/* While the curtains go up, the bowl stays in sight and catches the coins. */
	.stuck {
		position: sticky;
		bottom: 0;
		z-index: 2;
		margin-inline: -1.25rem;
		padding: 0.6rem 1.25rem;
		background: var(--wing);
		font-size: 1rem;
	}
	.bowl svg {
		width: min(190px, 40vw);
		overflow: visible;
	}
	.bowl.stuck svg {
		width: 92px;
	}
	.coin {
		animation: drop 320ms ease-in backwards;
	}
	@keyframes drop {
		from {
			translate: 0 -70px;
			opacity: 0;
		}
	}
	.result {
		display: grid;
		gap: 1rem;
		max-width: 46rem;
		margin-inline: auto;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.share {
		display: grid;
		gap: 0.5rem;
		justify-items: start;
		padding-top: 1rem;
		border-top: 2px dashed var(--ink);
	}
	.share label {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 44px;
		font-weight: 650;
		cursor: pointer;
	}
	.share input {
		width: 24px;
		height: 24px;
		accent-color: var(--ink);
	}
	.next {
		display: grid;
		gap: 0.25rem;
		max-width: 46rem;
		margin: 1.5rem auto 0;
	}
	.next a {
		padding: 0.7rem 0;
	}
</style>
