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
		/** Open with a black iris, the way a short film begins. */
		iris?: boolean;
		/** Shut it again. */
		closing?: boolean;
	}
	let { scene, mode = 'full', iris = mode === 'full', closing = false }: Props = $props();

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
		<div class={['film', iris && 'iris', closing && 'closing']}>
			<div class="show">
				<svg
					class="backdrop"
					viewBox="0 0 880 340"
					preserveAspectRatio="xMidYMax slice"
					focusable="false"
				>
					<!-- A fairground at dusk in thin washes. No outlines: only the players get ink. -->
					<path
						d="M-10 232C90 190 170 214 262 196C372 174 440 206 540 188C650 168 760 198 890 176L890 350L-10 350Z"
						fill="#5f9a8c"
					/>
					<path
						d="M-10 262C110 226 210 250 330 232C470 212 600 250 720 228C800 214 850 222 890 216L890 350L-10 350Z"
						fill="#3f7f78"
					/>
					<g fill="none" stroke="#3f7f78" stroke-width="4">
						<circle cx="440" cy="150" r="74" />
						<circle cx="440" cy="150" r="62" stroke-width="2" />
						<path
							d="M440 76L440 224M366 150L514 150M388 98L492 202M492 98L388 202M440 150L398 262M440 150L482 262"
							stroke-width="3"
						/>
					</g>
					<path
						d="M431 70h18v14h-18zM505 143h18v14h-18zM357 143h18v14h-18zM484 91h18v14h-18zM378 91h18v14h-18zM484 195h18v14h-18zM378 195h18v14h-18z"
						fill="#c9764f"
					/>
					<g>
						<path
							d="M196 350L200 226C240 216 296 176 306 150C318 178 372 216 412 226L414 350Z"
							fill="#e8c78f"
						/>
						<path
							d="M196 350L200 226C222 220 244 208 262 194L246 350ZM290 350L300 168L306 150L313 168L326 350ZM366 350L350 196C370 210 390 220 412 226L414 350Z"
							fill="#c9764f"
						/>
						<path
							d="M196 350L200 226C214 222 228 216 240 210L226 350Z"
							fill="#7a3f35"
							opacity="0.4"
						/>
						<path d="M306 150L306 132L330 138L306 145" fill="#e8c78f" />
					</g>
					<g>
						<path
							d="M506 350L510 252C540 244 574 214 582 194C592 214 626 244 656 252L660 350Z"
							fill="#e8c78f"
						/>
						<path
							d="M506 350L510 252C526 248 542 238 554 228L544 350ZM570 350L578 206L582 194L587 206L598 350ZM628 350L612 230C626 242 640 248 656 252L660 350Z"
							fill="#4d7f8c"
						/>
						<path d="M582 194L582 178L602 183L582 189" fill="#c9764f" />
					</g>
					<path
						d="M-10 312C120 300 260 316 420 306C580 298 720 314 890 302L890 350L-10 350Z"
						fill="#2c5f5b"
					/>
					<!-- Brush marks where a wash dried unevenly. -->
					<path
						d="M20 60C120 44 230 66 330 52C250 78 120 84 20 60ZM560 96C660 78 780 96 868 82C790 112 650 118 560 96ZM60 132C110 122 170 132 214 126C170 146 100 148 60 132ZM700 142C752 134 800 142 850 136C806 156 740 158 700 142Z"
						fill="#fff1cf"
						opacity="0.34"
					/>
					<path
						d="M30 276C130 262 200 282 300 270C210 296 110 298 30 276ZM620 270C700 256 800 276 870 262C800 290 700 292 620 270Z"
						fill="#a9cfae"
						opacity="0.25"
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
							fill="#7a4526"
							stroke="#1f1614"
							stroke-width="3.5"
						/>
						<path d="M0 0L26 0L60 96L34 97ZM880 0L854 0L820 95L846 94Z" fill="#2b5a5a" />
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
			<div class="print"></div>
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
		isolation: isolate;
		overflow: hidden;
		border-radius: 12px 9px 11px 8px;
		border: 4px solid var(--ink);
		background: var(--ink);
		color: var(--cel);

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
	.film {
		position: relative;
		display: flow-root;
		background: var(--wing);
	}
	.iris {
		animation: iris 800ms cubic-bezier(0.6, 0, 0.4, 1);
	}
	/* It ends on black and stays there until a new film begins. */
	.closing {
		animation: iris-out 600ms cubic-bezier(0.6, 0, 0.6, 1) forwards;
	}
	/* The wear of an old print: grain everywhere, now and then a scratch. Too faint to hide a word. */
	.print {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.print::before {
		content: '';
		position: absolute;
		inset: -40px;
		background: url('../assets/grain.svg');
		opacity: 0.45;
	}
	.full .print::before {
		animation: grain 0.8s steps(1) infinite;
	}
	.full .print::after {
		content: '';
		position: absolute;
		inset: 0 auto;
		left: 0;
		width: 1.5px;
		background: var(--cel);
		opacity: 0;
		animation: scratch 9s steps(1) infinite;
	}
	.show {
		position: relative;
		height: var(--show);
		background: linear-gradient(#4f968f, #9cc3a4 42%, #f3cf95 72%, #eab077);
	}
	/* The corners of the frame fall dark, as they did on film. */
	.show::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		background: radial-gradient(ellipse at 50% 45%, transparent 58%, rgb(31 22 20 / 0.34));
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
		z-index: 1;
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
	/* Above the grain: nothing may come between a reader and the words. */
	.talk {
		z-index: 3;
	}
	.pinned {
		display: none;
	}

	.lip {
		position: relative;
		z-index: 2;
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
		background: #143439;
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
		/* No room above the rope here: the numbers would slip behind the board. */
		--end-at: 0.65em;
		--end-by: 0;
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

	@keyframes iris {
		from {
			clip-path: circle(0% at 50% 38%);
		}
		to {
			clip-path: circle(110% at 50% 38%);
		}
	}
	@keyframes iris-out {
		from {
			clip-path: circle(110% at 50% 38%);
		}
		to {
			clip-path: circle(0% at 50% 38%);
		}
	}
	@keyframes grain {
		0% {
			transform: translate(0, 0);
		}
		17% {
			transform: translate(-31px, 18px);
		}
		34% {
			transform: translate(22px, -27px);
		}
		51% {
			transform: translate(-14px, -35px);
		}
		68% {
			transform: translate(36px, 11px);
		}
		85% {
			transform: translate(9px, 33px);
		}
	}
	@keyframes scratch {
		0%,
		62%,
		65%,
		100% {
			opacity: 0;
		}
		1% {
			opacity: 0.28;
			transform: translateX(23cqw);
		}
		2% {
			opacity: 0.16;
			transform: translateX(23.4cqw);
		}
		3% {
			opacity: 0;
		}
		63% {
			opacity: 0.24;
			transform: translateX(71cqw);
		}
		64% {
			opacity: 0.14;
			transform: translateX(70.7cqw);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.film,
		.print::before,
		.print::after {
			animation: none !important;
		}
	}
</style>
