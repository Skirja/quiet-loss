<script lang="ts">
	import Balloon from './Balloon.svelte';
	import Bulbs from './Bulbs.svelte';
	import Curtain from './Curtain.svelte';
	import Hand from './Hand.svelte';
	import PriceLine from './PriceLine.svelte';
	import Puppet from './Puppet.svelte';
	import type { Scene, StageMode } from './types.js';

	interface Props {
		scene: Scene;
		mode?: StageMode;
	}
	let { scene, mode = 'full' }: Props = $props();

	const SIDES = ['seller', 'buyer'] as const;
	const small = $derived(mode === 'small');
	/** Older words above, newer below, so they read in the order they were said. */
	const order = $derived(
		scene.last === 'seller' ? (['buyer', 'seller'] as const) : (['seller', 'buyer'] as const)
	);
</script>

{#snippet talk()}
	{#each order as side, i (side)}
		{const say = $derived(scene[side].say)}
		<div class={['slot', side, i ? 'below' : 'above']}>
			{#if say}<Balloon {side} text={say} {small} />{/if}
		</div>
	{/each}
{/snippet}

<!-- A picture of the negotiation. Every room also says it in words, so readers skip this. -->
<div class={['stage', small ? 'small' : 'full']} aria-hidden="true">
	<div class="booth">
		<div class="show">
			<svg
				class="backdrop"
				viewBox="0 0 880 340"
				preserveAspectRatio="xMidYMax slice"
				focusable="false"
			>
				<ellipse cx="150" cy="300" rx="210" ry="230" fill="#1c437f" />
				<ellipse cx="730" cy="300" rx="210" ry="230" fill="#1c437f" />
				<path
					d="M250 340L250 236L238 236L262 190L352 186L378 234L366 235L366 340ZM398 340L398 262L386 262L404 226L486 224L506 260L494 261L494 340ZM520 340L520 240L508 241L534 182L618 186L640 238L628 239L628 340Z"
					fill="#133166"
				/>
				<path
					d="M238 236C246 246 258 246 266 236C276 246 288 246 296 236C306 246 318 246 326 235C336 246 348 246 356 235C364 243 372 242 378 234M386 262C394 271 404 271 412 262C422 271 434 271 442 261C452 271 464 271 472 261C482 269 496 269 506 260M508 241C518 251 530 251 540 240C550 251 564 251 574 239C584 250 598 250 608 239C618 248 632 248 640 238"
					fill="none"
					stroke="#0e2a5c"
					stroke-width="4"
				/>
			</svg>
			<Bulbs />
			{#each SIDES as side (side)}
				<div class={['actor', side]}>
					<Puppet who={scene[side].puppet} state={scene[side].state} {side} />
				</div>
			{/each}
			<div class="talk aside">{@render talk()}</div>
		</div>

		<div class="lip">
			<svg viewBox="0 0 880 30" preserveAspectRatio="none" focusable="false">
				<path
					class="plank"
					d="M-6 3L210 1L216 4L470 2L668 3L886 1L886 29L640 27L634 30L300 28L-6 30Z"
				/>
				<path
					class="grain"
					d="M12 9C120 6 190 12 300 9M360 20C460 17 560 23 660 20M700 10C760 8 820 12 868 9M60 22C110 20 150 23 210 21"
				/>
			</svg>
			{#each SIDES as side (side)}<span class={side}>{scene[side].label}</span>{/each}
		</div>

		<div class="price"><PriceLine {scene} /></div>

		<div class="below">
			<div class="under">
				<svg viewBox="0 0 880 110" preserveAspectRatio="none" focusable="false">
					<path
						d="M-5 96L885 92L885 115L-5 115Z"
						fill="#6d4a30"
						stroke="#101a33"
						stroke-width="3"
					/>
					<path d="M0 0L26 0L60 96L34 97ZM880 0L854 0L820 95L846 94Z" fill="#17356c" />
				</svg>
				{#each SIDES as side (side)}
					{const hand = $derived(scene[side].hand)}
					<!-- Not in the page while it is a secret, and unseen until the cloth moves. -->
					{#if hand}<div class={['hand', side, scene.curtain]}>
							<Hand kind={hand.kind} name={hand.name} />
						</div>{/if}
				{/each}
				<Curtain open={scene.curtain === 'open'} />
			</div>
			{#if !small}
				<div class={['talk pinned', scene.curtain]}>{@render talk()}</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.stage {
		container: stage / inline-size;
		width: 100%;
		max-width: var(--stage);
		margin-inline: auto;
		user-select: none;
		pointer-events: none;
	}
	/* A phone on its side: just wide enough to keep the words beside the puppets, and no taller. */
	@media (max-height: 500px) and (min-width: 600px) {
		.stage {
			max-width: 726px;
		}
	}
	/* Heights in cqw add up to the ratio: 62.5 is 16:10, 125 is 4:5, 80 is 5:4. */
	.booth {
		position: relative;
		display: flow-root;
		overflow: hidden;
		border-radius: 10px 7px 9px 6px;
		border: 3px solid var(--ink);
		background: var(--deep);
		color: var(--bulb);

		--show: 36.5cqw;
		--lip: 3.6cqw;
		--price: 9.2cqw;
		--under: 13.2cqw;
		--puppet: 28.75cqw;
		--inset: 0.2cqw;
		--canopy: 12cqw;
		--end: 10cqw;
		--tag: clamp(1.05rem, 2.6cqw, 1.45rem);
		--note: clamp(0.7rem, 1.5cqw, 0.8125rem);
		--mark: clamp(12px, 1.9cqw, 16px);
		--words: inline;
		--say: clamp(1rem, 2.35cqw, 1.3rem);
		--say-middle: clamp(0.9rem, 2cqw, 1.1rem);
		--say-long: clamp(0.8rem, 1.72cqw, 0.9375rem);
		--say-packed: clamp(0.72rem, 1.5cqw, 0.8125rem);
		--hand-name: clamp(0.8125rem, 1.8cqw, 1rem);
	}
	.show {
		position: relative;
		height: var(--show);
	}
	.backdrop,
	.lip svg,
	.under > svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.actor {
		position: absolute;
		bottom: -0.6cqw;
		width: calc(var(--puppet) * 0.8);
	}
	.actor.seller {
		left: var(--inset);
	}
	.actor.buyer {
		right: var(--inset);
	}

	.aside {
		position: absolute;
		inset: 1.6cqw calc(var(--inset) + var(--puppet) * 0.8 + 1.8cqw) 1.2cqw;
		display: grid;
		grid-template-rows: repeat(2, minmax(0, 1fr));
		gap: 1.3cqw;
	}
	.slot {
		display: flex;
		min-width: 0;
		min-height: 0;
	}
	.slot.buyer {
		justify-content: flex-end;
	}
	/* Both papers sit near the middle, level with the mouths they come from. */
	.aside .above {
		align-items: flex-end;
	}
	.aside .below {
		align-items: flex-start;
	}
	.pinned {
		display: none;
	}

	.lip {
		position: relative;
		height: var(--lip);
	}
	.lip path {
		vector-effect: non-scaling-stroke;
	}
	.plank {
		fill: var(--card);
		stroke: var(--ink);
		stroke-width: 2.6;
	}
	.grain {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1.2;
		opacity: 0.3;
	}
	.lip span {
		position: absolute;
		inset-block: 0;
		display: flex;
		align-items: center;
		max-width: 46cqw;
		font: 650 var(--label, clamp(0.75rem, 1.7cqw, 0.9375rem)) / 1 var(--text);
		color: var(--ink);
		white-space: nowrap;
	}
	.lip .seller {
		left: calc(var(--inset) + var(--puppet) * 0.4);
		translate: -50% 0;
	}
	.lip .buyer {
		right: calc(var(--inset) + var(--puppet) * 0.4);
		translate: 50% 0;
	}

	.price {
		position: relative;
		height: var(--price);
	}
	.below {
		display: grid;
	}
	.under {
		grid-area: 1 / 1;
		position: relative;
		min-height: var(--under);
		overflow: hidden;
		/* Painted on its own, so a closed curtain is the same picture whatever happens above it. */
		will-change: transform;
		border-top: 2px solid var(--ink);
		background: #0a1f47;
	}
	.hand {
		position: absolute;
		inset-block: 14% -3%;
		width: calc(var(--puppet) * 0.8);
	}
	.hand.seller {
		left: var(--inset);
		--name-left: 50%;
	}
	.hand.buyer {
		right: var(--inset);
		--name-right: 50%;
	}
	.hand {
		--name-width: 36cqw;
	}
	.hand.closed {
		visibility: hidden;
	}

	/* A preview is looked at, not read: smaller print, long lines cut. */
	.small .booth {
		--stamp: none;
		--say: clamp(0.75rem, 2.35cqw, 1.3rem);
		--say-middle: clamp(0.75rem, 2.1cqw, 1.1rem);
		--say-long: clamp(0.72rem, 1.95cqw, 1rem);
		--say-packed: var(--say-long);
	}

	/* A card about 300px wide: 5:4, so the price stays readable. */
	@container stage (max-width: 439.98px) {
		.small .booth {
			--show: 40.5cqw;
			--lip: 6.2cqw;
			--price: 13.3cqw;
			--under: 20cqw;
			--puppet: 36.8cqw;
			--inset: 1cqw;
			--canopy: 11cqw;
			--end: 14cqw;
			--rope-at: 37%;
			--stamp-drop: -0.4;
			--tag: 0.875rem;
			--note: 0.625rem;
			--mark: 9px;
			--words: none;
			--label: 0.6875rem;
			--hand-name: 0.625rem;
			--curtain-from: -14%;
			--curtain-width: 150%;
		}
		.small .aside {
			grid-template-rows: minmax(0, 0.85fr) minmax(0, 1fr);
		}
	}

	/* Too narrow to read between the puppets: the words move below the price line. */
	@container stage (max-width: 719.98px) {
		.full .aside {
			display: none;
		}
		.full .pinned {
			grid-area: 1 / 1;
			position: relative;
			display: flex;
			flex-direction: column;
			gap: 0.6rem;
			padding: 1.2rem 0.7rem 2rem;
		}
		/* Papers never hide the hands. */
		.full .pinned.open {
			grid-area: 2 / 1;
			padding-bottom: 0.9rem;
		}
		.full .pinned.open:not(:has(.balloon)) {
			display: none;
		}
	}

	/* Phones: a 4:5 stage. */
	@container stage (max-width: 519.98px) {
		.full .booth {
			--show: 65cqw;
			--lip: 7cqw;
			--price: 19cqw;
			--under: 34cqw;
			--puppet: 57.5cqw;
			--inset: 0.5cqw;
			--canopy: 17cqw;
			--end: 13cqw;
			--tag: clamp(0.95rem, 4.6cqw, 1.25rem);
			--note: 0.7rem;
			--mark: 13px;
			--words: none;
			--label: 0.8125rem;
			--hand-name: 0.75rem;
			--curtain-from: -24%;
			--curtain-width: 190%;
		}
		.hand {
			inset-block: 10% -2%;
			--name-width: 100%;
		}
		.hand.seller {
			--name-left: auto;
		}
		.hand.buyer {
			--name-right: auto;
		}
	}
</style>
