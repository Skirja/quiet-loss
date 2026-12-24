<script lang="ts">
	import { CLOTH, INK } from './puppets.js';
	import type { HandKind } from './types.js';

	interface Props {
		kind: HandKind;
		name: string;
	}
	let { kind, name }: Props = $props();

	// Fingers are fat lines: ink first, cloth on top. Each one bends on its own.
	const SUPPLE = [
		{ d: 'M46 92C40 62 33 44 24 30', at: '42px 78px', w: 13 },
		{ d: 'M56 90C53 52 50 32 46 13', at: '54px 73px', w: 13 },
		{ d: 'M67 90C69 52 73 32 79 15', at: '67px 73px', w: 13 },
		{ d: 'M76 92C84 64 93 49 103 38', at: '79px 79px', w: 12 },
		{ d: 'M54 104C34 96 19 86 9 75', at: '42px 98px', w: 13 }
	];
	const KNITTED = [
		{ d: 'M50 94C45 68 41 56 36 47', at: '46px 80px', w: 25 },
		{ d: 'M64 92C66 69 68 60 70 54', at: '65px 76px', w: 13 },
		{ d: 'M74 94C82 75 87 69 92 65', at: '79px 81px', w: 12 },
		{ d: 'M54 106C33 99 24 93 18 86', at: '40px 100px', w: 13 }
	];
	const fingers = $derived(kind === 'small' ? KNITTED : SUPPLE);
</script>

<div class={['hand', kind]}>
	<svg viewBox="0 0 120 164" aria-hidden="true" focusable="false">
		{#if kind === 'code'}
			<g class="jaw left">
				<path
					d="M54 180L58 104C46 88 28 70 28 44C28 30 36 18 47 14L50 25L44 31L51 37L45 44L52 50C50 66 62 82 70 98L68 180L54 180Z"
					fill={CLOTH.wood}
					stroke={INK}
					stroke-width="3"
				/>
				<path
					d="M37 48C39 66 52 82 62 100M61 112L60 148"
					fill="none"
					stroke={INK}
					stroke-width="1.4"
					opacity="0.5"
				/>
			</g>
			<g class="jaw right">
				<path
					d="M67 180L63 104C75 88 92 70 92 44C92 30 85 18 74 14L70 25L77 31L69 37L76 44L68 50C70 66 58 82 51 98L53 180Z"
					fill="#b98350"
					stroke={INK}
					stroke-width="3"
				/>
				<path
					d="M83 48C81 66 68 82 58 100M59 114L58 148"
					fill="none"
					stroke={INK}
					stroke-width="1.4"
					opacity="0.5"
				/>
			</g>
			<circle cx="60" cy="101" r="6.5" fill={CLOTH.yellow} stroke={INK} stroke-width="2.6" />
			<path d="M56.5 103L63.5 99" stroke={INK} stroke-width="2" />
		{:else}
			<path class="line arm" d="M46 118L41 180L81 180L76 118Z" />
			{#each fingers as f (f.d)}
				<g class="finger" style="transform-origin:{f.at}">
					<path class="rim" d={f.d} stroke-width={f.w + 7} />
					<path class="cloth" d={f.d} stroke-width={f.w} />
				</g>
			{/each}
			<path
				class="palm"
				d="M36 84C38 70 84 70 86 86C88 102 82 116 77 124L45 124C39 114 34 102 36 84Z"
			/>
			{#each fingers as f (f.d)}
				<g class="finger" style="transform-origin:{f.at}">
					<path
						class="cloth"
						d={f.d}
						stroke-width={f.w}
						pathLength="10"
						stroke-dasharray="4 20"
						stroke-linecap="butt"
					/>
				</g>
			{/each}
			{#if kind === 'strong'}
				<!-- Velvet, with a sheen along every finger and a brass cuff. -->
				<path
					class="sheen"
					d="M26 34C34 46 39 56 42 68M46 20C49 38 51 52 53 68M77 22C72 38 70 52 68 68M99 43C91 53 85 64 80 76M41 90C39 98 41 106 45 113"
				/>
				<path class="line cuff" d="M39 119C53 125 69 125 83 119L86 136C70 143 52 143 36 136Z" />
				<path class="detail" d="M39 125C53 131 69 131 84 125" />
				<circle cx="61" cy="135" r="2.8" fill={INK} />
			{:else if kind === 'small'}
				<path
					class="knit"
					d="M42 90l4 4l4 -4M53 88l4 4l4 -4M64 88l4 4l4 -4M74 91l4 4l4 -4M44 101l4 4l4 -4M55 100l4 4l4 -4M66 100l4 4l4 -4M48 112l4 4l4 -4M59 112l4 4l4 -4M69 111l4 4l4 -4M31 60l5 3l3 -5M34 70l5 4l5 -5M30 48l5 3l4 -5"
				/>
				<path class="line cuff" d="M40 119C54 124 68 124 81 119L83 139C70 145 52 145 38 139Z" />
				<path
					class="detail"
					d="M46 123L45 141M53 124L53 142M61 125L61 143M69 124L69 142M76 122L77 140"
				/>
				<path class="darn" d="M30 41L41 37L46 49L35 53Z" />
				<path
					class="yarn"
					d="M83 136C94 134 96 144 88 145C82 146 84 138 92 141C98 143 100 149 106 146"
				/>
			{/if}
		{/if}
	</svg>
	<span class="name">{name}</span>
</div>

<style>
	.hand {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		--cloth: #a14a73;
		--rim: var(--ink);
	}
	.small {
		--cloth: #dc9a4f;
	}
	.visitor {
		--cloth: #24504f;
		--rim: var(--cel);
	}
	svg {
		display: block;
		height: 100%;
		width: auto;
		max-width: 100%;
		overflow: visible;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.small svg {
		transform: scale(0.95);
		transform-origin: 50% 100%;
	}
	.rim,
	.cloth,
	.detail,
	.knit,
	.yarn {
		fill: none;
	}
	.rim {
		stroke: var(--rim);
	}
	.cloth {
		stroke: var(--cloth);
	}
	.palm,
	.line {
		fill: var(--cloth);
		stroke: var(--rim);
		stroke-width: 3.6;
	}
	.strong .cuff {
		fill: var(--card);
	}
	.sheen {
		fill: none;
		stroke: rgb(255 214 226 / 0.5);
		stroke-width: 2.6;
	}
	.small .cuff {
		fill: #75833a;
	}
	.strong .arm,
	.small .arm {
		fill: #4a6f73;
	}
	.detail {
		stroke: var(--rim);
		stroke-width: 1.8;
	}
	.knit {
		stroke: rgb(31 22 20 / 0.6);
		stroke-width: 1.7;
	}
	.darn {
		fill: #75833a;
		stroke: #f7ead0;
		stroke-width: 1.6;
		stroke-dasharray: 3.5 3;
	}
	.yarn {
		stroke: #75833a;
		stroke-width: 3;
	}

	/* The label tied around the wrist. */
	.name {
		position: absolute;
		bottom: 3%;
		/* The stage pulls the label towards its middle, where there is room for it. */
		left: var(--name-left, auto);
		right: var(--name-right, auto);
		max-width: var(--name-width, 100%);
		padding: 0.1em 0.6em 0.15em;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font: 600 var(--hand-name, 0.8125rem) / 1.35 var(--text);
		color: var(--ink);
		background: var(--card);
		clip-path: polygon(0 12%, 3% 0, 98% 6%, 100% 88%, 96% 100%, 2% 94%);
	}

	.finger,
	.jaw {
		transform-box: view-box;
	}
	.finger {
		animation: ripple 2.4s ease-in-out infinite;
	}
	.finger:nth-of-type(2n) {
		animation-delay: -0.5s;
	}
	.finger:nth-of-type(3n) {
		animation-delay: -1.1s;
	}
	.jaw {
		transform-origin: 60px 101px;
	}
	.left {
		animation: snip 2.4s ease-in-out infinite;
	}
	.right {
		animation: snip 2.4s ease-in-out infinite reverse;
	}
	@keyframes ripple {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}
	@keyframes snip {
		0%,
		60%,
		100% {
			transform: rotate(0deg);
		}
		30% {
			transform: rotate(-3deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.finger,
		.jaw {
			animation: none !important;
		}
	}
</style>
