<script lang="ts">
	import { place, scratches, tagPrice, zone } from './price.js';
	import type { Scene } from './types.js';

	interface Props {
		scene: Scene;
	}
	let { scene }: Props = $props();

	/** A point on the line as a CSS length. The line leaves --end free on both sides. */
	const x = (at: number) => `calc(var(--end) + ${at.toFixed(4)} * (100cqw - 2 * var(--end)))`;

	const price = $derived(tagPrice(scene));
	const marks = $derived(scratches(scene));
	const share = $derived(zone(scene));
	const stopped = $derived(scene.bar !== null && scene.bar.hit !== null);
	const tag = $derived.by(() => {
		if (price === null) return null;
		if (stopped && scene.bar) return { ...place(scene.bar.at, scene.scale), past: null };
		return place(price, scene.scale);
	});
	/** Changes with every new price, so the tag swings again. */
	const swing = $derived(`${scene.offers.length}/${price}/${stopped}`);

	const limits = $derived(
		(['seller', 'buyer'] as const).flatMap((side) => {
			const { limit } = scene[side];
			// The bar already carries this number.
			if (limit === null || (side === 'seller' && scene.bar?.at === limit)) return [];
			const other = scene[side === 'seller' ? 'buyer' : 'seller'].limit;
			const low = other === null ? side === 'seller' : limit < other;
			const spot = place(limit, scene.scale);
			// Next to the tag the number steps aside, or the tag would hang in front of it.
			const crowded = tag !== null && Math.abs(spot.at - tag.at) < 0.11;
			return [{ side, limit, low, crowded, ...spot }];
		})
	);

	/** The stamp goes to the emptier side, so it never covers a limit the viewer is reading. */
	const flip = $derived(
		tag !== null &&
			limits.some((l) => l.at > tag.at && l.at - tag.at < 0.35) &&
			!limits.some((l) => l.at <= tag.at && tag.at - l.at < 0.35)
	);
</script>

{#snippet arrow(past: 'low' | 'high')}
	<svg class="past" viewBox="0 0 16 14" aria-hidden="true" focusable="false">
		<path d={past === 'low' ? 'M14 7L3 7M7 2L2 7L7 12' : 'M2 7L13 7M9 2L14 7L9 12'} />
	</svg>
{/snippet}

<div class="line">
	{#if share}
		<div
			class="zone"
			style="left:{x(share.from)};width:calc({(share.split - share.from).toFixed(
				4
			)} * (100cqw - 2 * var(--end)))"
		></div>
		<div
			class="zone theirs"
			style="left:{x(share.split)};width:calc({(share.to - share.split).toFixed(
				4
			)} * (100cqw - 2 * var(--end)))"
		></div>
	{/if}

	<div class="rope"></div>

	{#each marks as mark, i (i)}
		{const spot = $derived(place(mark.price, scene.scale))}
		<svg
			class={['scratch', mark.side]}
			viewBox="0 0 14 18"
			style="left:{x(spot.at)};rotate:{((i * 37) % 17) - 8}deg"
			aria-hidden="true"
			focusable="false"
		>
			{#if mark.side === 'seller'}
				<path d="M9 1.5C7 6 6 11 4.5 16.5M10.5 4C9 7 8 10 7.5 13" />
			{:else}
				<path d="M2 3.5C4.5 7 6 11 7 15C8.5 10 10 6 12.5 2" />
			{/if}
		</svg>
	{/each}

	{#each limits as l (l.side)}
		<div class={['limit', l.low ? 'low' : 'high', l.crowded && 'crowded']} style="left:{x(l.at)}">
			<svg viewBox="0 0 12 30" aria-hidden="true" focusable="false">
				<path class="peg" d="M2 2L5.5 1L5.8 29L3 28.5Z" />
				<path class="peg" d="M10 1.5L6.6 1L6.2 29L9 28Z" />
				<path class="spring" d="M1.5 12L10.5 13" />
			</svg>
			<span>
				{#if l.past === 'low'}{@render arrow('low')}{/if}<i>
					limit
				</i>{l.limit}{#if l.past === 'high'}{@render arrow('high')}{/if}
			</span>
		</div>
	{/each}

	{#each ['seller', 'buyer'] as const as side (side)}
		{const open = $derived(scene[side].limit !== null)}
		{#if open}
			<span class={['end', side]}>{side === 'seller' ? scene.scale.min : scene.scale.max}</span>
		{/if}
		<!-- One sheet of cardboard, folded over the end of the line and running off the stage. -->
		<svg
			class={['fold', side, open && 'open']}
			viewBox="0 0 150 100"
			preserveAspectRatio="none"
			aria-hidden="true"
			focusable="false"
		>
			<path
				class="sheet"
				d="M-8 -2L139 -2L143 13L138 31L142 52L137 74L141 94L118 97L92 93L58 98L24 94L-8 97Z"
			/>
			<path class="under" d="M66 -2C62 26 70 62 64 97L-8 97L-8 -2Z" />
			<path class="crease" d="M66 -2C62 26 70 62 64 97" />
			<path class="flute" d="M129 1L133 13L128 31L132 52L127 74L131 92" />
			<path class="flute" d="M78 12L118 10M80 34L112 33M78 60L117 58M80 82L108 81" />
			<path class="tape" d="M46 -2L88 -2L85 19L51 16Z" />
		</svg>
	{/each}

	{#if scene.bar}
		<div class="bar" style="left:{x(place(scene.bar.at, scene.scale).at)}">
			<svg viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
				<path class="post" d="M11 0L29 0L30 74L10 74Z" />
				<path class="grain" d="M17 4L17 62M23 10L22 66" />
			</svg>
			<b>{scene.bar.at}</b>
		</div>
	{/if}

	{#if tag && price !== null}
		<div
			class={[
				'tag',
				stopped && 'stopped',
				String(price).length > 3 && 'wide',
				scene.deal !== null && 'sealed'
			]}
			style="--x:{x(tag.at)}"
		>
			{#key swing}
				<div class="swing">
					<div class="card">
						{#if tag.past === 'low'}{@render arrow('low')}{/if}
						<b>{price}</b>
						{#if tag.past === 'high'}{@render arrow('high')}{/if}
					</div>
					{#if scene.deal !== null && !stopped}
						<svg
							class={['stamp', flip && 'flip']}
							viewBox="0 0 64 40"
							aria-hidden="true"
							focusable="false"
						>
							<path d="M5 7L59 4L61 33L4 36Z" />
							<text x="32" y="28" text-anchor="middle">DEAL</text>
						</svg>
					{/if}
				</div>
			{/key}
		</div>
	{/if}
</div>

<style>
	.line {
		position: absolute;
		inset: 0;
		--rope: var(--rope-at, 27%);
		font-family: var(--mono);
		font-variant-numeric: tabular-nums;
	}
	.rope {
		position: absolute;
		inset: var(--rope) -2px auto;
		height: 6px;
		translate: 0 -50%;
		border-block: 1.5px solid var(--ink);
		background: repeating-linear-gradient(115deg, #c9b182 0 5px, #8f754a 5px 7px);
	}
	.zone {
		position: absolute;
		top: var(--rope);
		height: 36%;
		border: 2px solid var(--ink);
		background: repeating-linear-gradient(55deg, transparent 0 6px, rgb(16 26 51 / 0.42) 6px 7.5px)
			var(--card);
		transform-origin: 100% 50%;
		animation: spread 350ms ease-out;
	}
	.theirs {
		margin-left: -2px;
		background: repeating-linear-gradient(
				-55deg,
				transparent 0 6px,
				rgb(255 244 207 / 0.45) 6px 7.5px
			)
			#8f6236;
		transform-origin: 0 50%;
	}

	.scratch {
		position: absolute;
		top: var(--rope);
		width: calc(var(--mark) * 0.78);
		height: var(--mark);
		fill: none;
		stroke: var(--bulb);
		stroke-width: 2.2;
		stroke-linecap: round;
		filter: drop-shadow(0 0 1px var(--ink)) drop-shadow(0 0 1px var(--ink));
	}
	.scratch.seller {
		translate: -50% calc(-100% - 5px);
	}
	.scratch.buyer {
		translate: -50% 5px;
	}

	.limit {
		position: absolute;
		inset-block: 0;
		width: 0;
		animation: appear 200ms ease-out;
	}
	/* The thread the number hangs from. */
	.limit::before {
		content: '';
		position: absolute;
		inset: var(--rope) auto calc(5% + var(--note) * 1.2) -1px;
		border-left: 2px dotted rgb(255 244 207 / 0.6);
	}
	.limit svg:first-child {
		position: absolute;
		top: var(--rope);
		width: calc(var(--mark) * 0.8);
		height: calc(var(--mark) * 2);
		translate: -50% -34%;
		overflow: visible;
	}
	.peg {
		fill: #e0c08c;
		stroke: var(--ink);
		stroke-width: 1.5;
	}
	.spring {
		stroke: var(--ink);
		stroke-width: 2;
	}
	.limit span {
		position: absolute;
		bottom: 5%;
		display: flex;
		align-items: center;
		gap: 0.55em;
		white-space: nowrap;
		font-size: var(--note);
		line-height: 1;
		font-weight: 600;
		color: var(--bulb);
	}
	.low span {
		right: -1.1em;
	}
	.high span {
		left: -1.1em;
	}
	.low.crowded span {
		right: calc(var(--tag) * 1.55);
	}
	.high.crowded span {
		left: calc(var(--tag) * 1.55);
	}
	i {
		font-style: normal;
		font-weight: 400;
		display: var(--words);
	}
	.end {
		position: absolute;
		top: calc(var(--rope) - 0.45em);
		translate: 0 -100%;
		font-size: var(--note);
		line-height: 1;
		color: var(--bulb);
		opacity: 0.85;
	}
	.end.seller {
		right: calc(100% - var(--end) + 0.5em);
	}
	.end.buyer {
		left: calc(100% - var(--end) + 0.5em);
	}

	.fold {
		position: absolute;
		top: 0;
		left: 0;
		width: calc(var(--end) * 1.5);
		height: 100%;
		overflow: visible;
		transform-origin: 0 50%;
		transition: transform 450ms cubic-bezier(0.5, 0, 0.3, 1);
	}
	.fold.buyer {
		left: auto;
		right: 0;
		/* The same sheet turned over, still hinged at the edge of the stage. */
		transform: translateX(-100%) scaleX(-1);
		transform-origin: 100% 50%;
	}
	.fold.open {
		transform: scaleX(0.1);
	}
	.fold.buyer.open {
		transform: translateX(-10%) scaleX(-0.1);
	}
	.fold path {
		vector-effect: non-scaling-stroke;
		fill: none;
		stroke: var(--ink);
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.fold .sheet {
		fill: #c39a63;
		stroke-width: 2.6;
	}
	.fold .under {
		fill: rgb(16 26 51 / 0.14);
		stroke: none;
	}
	.crease {
		stroke-width: 1.8;
		opacity: 0.7;
	}
	.flute {
		stroke-width: 1.3;
		opacity: 0.35;
	}
	.fold .tape {
		fill: rgb(239 228 198 / 0.75);
		stroke-width: 1.2;
	}

	.tag {
		position: absolute;
		top: var(--rope);
		left: 0;
		width: 0;
		--half: calc(var(--tag) * 1.75);
		/* Clamped twice: on the scale by place(), and here to the edges of the stage. */
		transform: translateX(clamp(var(--half), var(--x), 100cqw - var(--half)));
		transition: transform 350ms cubic-bezier(0.2, 0.75, 0.3, 1);
	}
	.tag.wide {
		--half: calc(var(--tag) * 2.95);
	}
	.tag.sealed {
		--half: calc(var(--tag) * 3.1);
	}
	.tag.stopped {
		transform: translateX(
			clamp(var(--half), var(--x) + var(--half) + var(--tag) * 0.35, 100cqw - var(--half))
		);
		transition-timing-function: cubic-bezier(0.5, 0, 0.9, 0.6);
	}
	.swing {
		position: relative;
		width: max-content;
		translate: -50% 0;
		transform-origin: 50% 0;
		animation: swing 500ms ease-out 350ms;
		filter: drop-shadow(1.5px 0 0 var(--ink)) drop-shadow(-1.5px 0 0 var(--ink))
			drop-shadow(0 1.5px 0 var(--ink)) drop-shadow(0 -1.5px 0 var(--ink));
	}
	.stopped .swing {
		animation: bump 500ms ease-out 330ms;
	}
	.card {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.25em;
		min-width: 2.7em;
		margin-top: -0.32em;
		padding: 0.62em 0.6em 0.42em;
		font-size: var(--tag);
		line-height: 1.05;
		color: var(--ink);
		background: radial-gradient(circle at 50% 0.3em, var(--ink) 0 0.13em, transparent 0.15em)
			#ecca95;
		clip-path: polygon(0 34%, 14% 2%, 87% 0, 100% 31%, 98% 97%, 52% 100%, 2% 96%);
	}
	.card b {
		font-weight: 750;
	}
	.past {
		width: 0.8em;
		height: 0.7em;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.stamp {
		display: var(--stamp, block);
		position: absolute;
		left: 74%;
		bottom: calc(var(--tag) * var(--stamp-drop, -0.75));
		width: calc(var(--tag) * 2.4);
		transform: rotate(-11deg);
		animation: press 220ms cubic-bezier(0.6, 0, 0.9, 0.5) 380ms backwards;
	}
	.stamp.flip {
		left: auto;
		right: 74%;
		transform: rotate(9deg);
	}
	.stamp path {
		fill: var(--bulb);
		stroke: var(--tarp);
		stroke-width: 3.5;
		stroke-linejoin: round;
	}
	.stamp text {
		font: 400 20px var(--sign);
		letter-spacing: 1px;
		fill: var(--tarp);
	}

	.bar {
		position: absolute;
		inset-block: 0;
		width: 0;
		animation: drop 420ms cubic-bezier(0.6, 0, 0.8, 0.6);
	}
	.bar svg {
		position: absolute;
		top: 0;
		width: calc(var(--tag) * 2);
		height: 100%;
		translate: -50% 0;
		overflow: visible;
	}
	.bar path {
		vector-effect: non-scaling-stroke;
		stroke: var(--ink);
		stroke-width: 2.6;
		stroke-linejoin: round;
	}
	.post {
		fill: #9a6a40;
	}
	.bar .grain {
		fill: none;
		stroke-width: 1.3;
		opacity: 0.45;
	}
	.bar b {
		position: absolute;
		bottom: 3%;
		translate: -50% 0;
		padding: 0.2em 0.5em;
		font-size: calc(var(--note) * 1.1);
		line-height: 1.1;
		font-weight: 700;
		color: var(--bulb);
		background: #6d4a30;
		border: 2px solid var(--ink);
	}

	@keyframes swing {
		0% {
			transform: rotate(0deg);
		}
		22% {
			transform: rotate(4deg);
		}
		50% {
			transform: rotate(-2.5deg);
		}
		76% {
			transform: rotate(1.2deg);
		}
	}
	@keyframes bump {
		0% {
			transform: rotate(0deg);
		}
		18% {
			transform: translateX(9px) rotate(4deg);
		}
		48% {
			transform: translateX(0) rotate(-2.5deg);
		}
		72% {
			transform: translateX(3px) rotate(1deg);
		}
	}
	@keyframes press {
		from {
			transform: rotate(-3deg) scale(2);
			opacity: 0;
		}
	}
	@keyframes drop {
		from {
			transform: translateY(-130%);
		}
	}
	@keyframes spread {
		from {
			transform: scaleX(0);
		}
	}
	@keyframes appear {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.line * {
			animation: none !important;
			transition: none !important;
		}
	}
</style>
