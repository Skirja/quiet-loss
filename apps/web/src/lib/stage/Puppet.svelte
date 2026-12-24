<script lang="ts">
	import {
		ART,
		GLOVE,
		GLOVES,
		INK,
		hose,
		type Eye,
		type GloveKind,
		type Shape
	} from './puppets.js';
	import type { PuppetId, PuppetState } from './types.js';

	interface Props {
		who: PuppetId;
		state?: PuppetState;
		side?: 'seller' | 'buyer';
	}
	let { who, state = 'idle', side = 'seller' }: Props = $props();

	const art = $derived(ART[who]);
	/** Buyers face left, and whoever walks away turns around once more. */
	const mirrored = $derived((side === 'buyer') !== (state === 'walk'));
	const at = ([x, y]: [number, number]) => `transform-origin:${x}px ${y}px`;

	type Point = [number, number];
	interface Reach {
		wrist: Point;
		/** Which way the hose bulges. */
		side: 1 | -1;
		glove: GloveKind;
		/** Turn of the hand in degrees, where it should not simply follow the arm. */
		turn?: number;
	}
	// Every pose is a place for the wrist. Drawn pose to pose, the way a cel is swapped for the next.
	const near = $derived.by((): Reach => {
		const [x, y] = art.shoulders.near;
		if (state === 'talk') return { wrist: [x + 42, y + 14], side: -1, glove: 'open', turn: -152 };
		if (state === 'offer')
			return { wrist: [Math.min(x + 50, 204), y + 2], side: -1, glove: 'open', turn: -100 };
		if (state === 'think')
			return {
				wrist: [art.chin[0] + 16, art.chin[1] + art.bow + 32],
				side: -1,
				glove: 'point',
				turn: 164
			};
		if (state === 'walk') return { wrist: [x + 36, y + 58], side: -1, glove: 'rest', turn: -30 };
		return { wrist: [x + 17, y + 58], side: -1, glove: 'rest', turn: 34 };
	});
	const far = $derived.by((): Reach => {
		const [x, y] = art.shoulders.far;
		if (state === 'walk') return { wrist: [x - 38, y + 48], side: 1, glove: 'rest', turn: 38 };
		return { wrist: [x - 17, y + 58], side: 1, glove: 'rest', turn: -34 };
	});
</script>

{#snippet draw(shapes: Shape[])}
	{#each shapes as s, i (i)}
		<path
			d={s.d}
			fill={s.fill ?? 'none'}
			stroke={s.w ? (s.stroke ?? INK) : 'none'}
			stroke-width={s.w}
			stroke-dasharray={s.dash}
		/>
		{#if s.pen}
			<path
				d={s.d}
				fill="none"
				stroke={INK}
				stroke-width={(s.w ?? 4) * 0.7}
				transform="translate(1.9 0.9) rotate(0.35)"
			/>
		{/if}
	{/each}
{/snippet}

{#snippet eye(e: Eye)}
	<g class={['eye', e.kind]} style={at([e.x, e.y])}>
		{#if e.kind === 'crescent'}
			<path
				d="M{e.x - e.r} {e.y + 6}C{e.x - e.r + 3} {e.y - e.h} {e.x + e.r - 3} {e.y - e.h} {e.x +
					e.r} {e.y + 5}"
				fill="none"
				stroke={INK}
				stroke-width="6"
			/>
		{:else if e.kind === 'button'}
			<circle cx={e.x} cy={e.y} r={e.r} fill={GLOVE} stroke={INK} stroke-width="3.6" />
			<circle cx={e.x} cy={e.y} r={e.r * 0.68} fill="none" stroke={INK} stroke-width="1.6" />
			<path
				d="M{e.x - 4} {e.y - 4}L{e.x + 4} {e.y + 4}M{e.x + 4} {e.y - 4}L{e.x - 4} {e.y + 4}"
				stroke="#c64a2f"
				stroke-width="3"
			/>
		{:else}
			{const [px, py, rx, ry] = $derived([
				e.x + e.r * 0.26,
				e.y + e.h * 0.2,
				e.r * 0.56,
				e.h * 0.56
			])}
			<ellipse cx={e.x} cy={e.y} rx={e.r} ry={e.h} fill={GLOVE} stroke={INK} stroke-width="3.2" />
			<!-- A pie-cut pupil: a black oval with one slice taken out, towards the light. -->
			<g class="pupil">
				<ellipse cx={px} cy={py} {rx} {ry} fill={INK} />
				<path
					d="M{px - rx * 0.05} {py + ry * 0.05}L{px + rx * 1.12} {py - ry * 0.95}L{px +
						rx * 1.12} {py - ry * 0.05}Z"
					fill={GLOVE}
				/>
			</g>
			{#if e.kind === 'lidded'}
				<path
					d="M{e.x - e.r - 1} {e.y - e.h * 0.18}A{e.r + 1} {e.h + 1} 0 0 1 {e.x + e.r + 1} {e.y -
						e.h * 0.18}Z"
					fill={art.skin}
					stroke={INK}
					stroke-width="3.2"
				/>
			{/if}
		{/if}
	</g>
{/snippet}

{#snippet arm(which: 'near' | 'far', reach: Reach)}
	{const [x, y] = $derived(art.shoulders[which])}
	{const tube = $derived(hose(art.shoulders[which], reach.wrist, reach.side))}
	{const glove = $derived(GLOVES[reach.glove])}
	<g class={['arm', which]} style="transform-origin:{x}px {y}px">
		<path class="hose" d={tube.d} style="d:path('{tube.d}')" stroke={INK} stroke-width="21" />
		<path
			class="hose"
			d={tube.d}
			style="d:path('{tube.d}')"
			stroke={art.sleeve}
			stroke-width="13.5"
		/>
		<g
			class="hand"
			style="transform:translate({reach.wrist[0]}px,{reach.wrist[1]}px) rotate({reach.turn ??
				tube.turn}deg) scale({which === 'far' ? -1.12 : 1.12},1.12)"
		>
			<g class="scratch">
				{#each [...glove.fingers, glove.thumb] as d, i (i)}
					<path {d} fill="none" stroke={INK} stroke-width="17" />
				{/each}
				<path d={glove.palm} fill={GLOVE} stroke={INK} stroke-width="6.6" />
				{#each [...glove.fingers, glove.thumb] as d, i (i)}
					<path {d} fill="none" stroke={GLOVE} stroke-width="10.6" />
				{/each}
				<path d={glove.palm} fill={GLOVE} />
				<path d="M-5 15L-6 23M1 15L1 24M7 15L8 23" fill="none" stroke={INK} stroke-width="2.4" />
				<path
					d="M-14 -3C-19 0 -19 9 -13 11C-5 14 7 14 14 11C20 9 19 0 14 -3C6 -6 -7 -6 -14 -3Z"
					fill={GLOVE}
					stroke={INK}
					stroke-width="3.4"
				/>
			</g>
		</g>
	</g>
{/snippet}

<svg
	class={['puppet', state, side]}
	viewBox="0 0 240 300"
	aria-hidden="true"
	focusable="false"
	style="--bow:{art.bow}px;--sink:{1 - art.bow / 96}"
>
	<g transform={side === 'buyer' ? 'matrix(-1 0 0 1 240 0)' : undefined}>
		<g class="travel">
			<g class="turn">
				<g class="lean">
					{@render draw(art.body)}
					<g class="neck" style={at([122, 196])}>{@render draw(art.neck)}</g>
					<g class="bow">
						<g class="head" style={at(art.nape)}>
							{@render draw(art.back)}
							{@render draw(art.head)}
							<g class="gaze">
								{#each art.eyes as e (e.x)}{@render eye(e)}{/each}
							</g>
							<g transform="translate({art.mouth.x} {art.mouth.y}) scale({art.mouth.size})">
								<path class="shut" d={art.mouth.shut} fill="none" stroke={INK} stroke-width="5" />
								<g class="open">
									<path
										d="M-24 -9C-13 -4 13 -4 24 -10C27 8 14 21 0 21C-14 21 -27 9 -24 -9Z"
										fill="#4a1520"
										stroke={INK}
										stroke-width="4.6"
									/>
									<path d="M-14 13C-8 4 8 4 14 13C8 19 -8 19 -14 13Z" fill="#e8623a" />
								</g>
							</g>
							{@render draw(art.nose)}
							{@render draw(art.feature)}
							{#if art.upright}
								<!-- A clock must not run mirrored, whichever way its owner looks. -->
								<g transform={mirrored ? `matrix(-1 0 0 1 ${art.upright.x * 2} 0)` : undefined}>
									{@render draw(art.upright.shapes)}
								</g>
							{/if}
							<g class="loose" style={at(art.pivot)}>{@render draw(art.loose)}</g>
						</g>
					</g>
					{@render arm('far', far)}
					{@render arm('near', near)}
				</g>
			</g>
		</g>
	</g>
</svg>

<style>
	/* Base styles are always the resting pose of a state, so nothing is lost without motion. */
	.puppet {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
		stroke-linecap: round;
		stroke-linejoin: round;
		--beat: 0s;
	}
	.buyer {
		--beat: -0.55s;
	}
	.puppet g {
		transform-box: view-box;
	}
	.travel,
	.turn,
	.lean {
		transform-origin: 122px 300px;
		transition: transform 420ms cubic-bezier(0.3, 0.9, 0.4, 1);
	}
	.hand,
	.scratch {
		transform-origin: 0 0;
	}
	/* Browsers that cannot bend a path in CSS swap the whole pose at once, hand included. */
	@supports (d: path('M0 0')) {
		.hose {
			transition: d 260ms cubic-bezier(0.3, 1.5, 0.5, 1);
		}
		.hand {
			transition: transform 260ms cubic-bezier(0.3, 1.5, 0.5, 1);
		}
	}
	.hose {
		fill: none;
	}
	.bow,
	.neck,
	.head {
		transition: transform 300ms ease-out;
	}
	.open {
		transform: scale(0);
	}

	/* idle: everybody in this world bounces to a beat nobody else can hear */
	.lean {
		animation: bounce 1.1s ease-in-out var(--beat) infinite;
	}
	.head {
		animation: nod 2.2s ease-in-out var(--beat) infinite;
	}
	.eye {
		animation: blink 4.6s linear var(--beat) infinite;
	}
	/* A button cannot blink. */
	.eye.button {
		animation: none;
	}
	.loose {
		animation: sway 1.1s ease-in-out var(--beat) infinite;
	}

	/* talk */
	.talk .shut {
		transform: scale(0);
	}
	.talk .open {
		transform: scale(1, 0.7);
		animation: chatter 0.36s ease-in-out infinite;
	}
	.talk .lean {
		animation: jiggle 0.72s ease-in-out infinite;
	}
	.talk .head {
		animation: speak 1.44s ease-in-out infinite;
	}
	.talk .neck {
		animation: bellows 1.44s ease-in-out infinite;
	}
	.talk .arm.near {
		animation: gesture 0.72s ease-in-out infinite;
	}

	/* offer: the near hand goes out, open, and the body follows it */
	.offer .turn {
		transform: rotate(4deg);
	}
	.offer .arm.near {
		animation: present 1.1s ease-in-out 260ms infinite;
	}

	/* think: head down, eyes up, a finger at the chin */
	.think .bow {
		transform: translateY(var(--bow)) rotate(-3deg);
		transform-origin: 122px 190px;
	}
	.think .neck {
		transform: scaleY(var(--sink));
	}
	.think .pupil {
		transform: translate(0.5px, -5px);
	}
	.think .scratch {
		animation: scratch 1.8s ease-in-out infinite;
	}

	/* walk: turns its back on the deal and leaves */
	.walk .travel {
		transform: translate(-46px, 10px);
	}
	.walk .turn {
		transform: scaleX(-1) rotate(5deg);
	}
	.walk .lean {
		animation: stride 0.6s ease-in-out infinite;
	}
	.walk .arm {
		animation: swing 0.6s ease-in-out infinite;
	}
	.walk .arm.far {
		animation-direction: reverse;
	}

	@keyframes bounce {
		0%,
		100% {
			transform: scale(1.012, 0.985);
		}
		50% {
			transform: scale(0.992, 1.012) rotate(0.8deg);
		}
	}
	@keyframes nod {
		0%,
		100% {
			transform: rotate(-2deg);
		}
		50% {
			transform: rotate(2.2deg);
		}
	}
	@keyframes blink {
		0%,
		95%,
		100% {
			transform: scaleY(1);
		}
		97.5% {
			transform: scaleY(0.08);
		}
	}
	@keyframes sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}
	@keyframes chatter {
		0%,
		100% {
			transform: scale(1, 1);
		}
		50% {
			transform: scale(0.8, 0.35);
		}
	}
	@keyframes jiggle {
		0%,
		100% {
			transform: scale(1.02, 0.975);
		}
		50% {
			transform: translateY(-3px) scale(0.985, 1.02) rotate(1.4deg);
		}
	}
	@keyframes speak {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		35% {
			transform: rotate(5deg) translateY(-2px);
		}
		70% {
			transform: rotate(0deg) translateY(1px);
		}
	}
	@keyframes bellows {
		0%,
		100% {
			transform: scaleY(1);
		}
		35% {
			transform: scaleY(1.03);
		}
		70% {
			transform: scaleY(0.98);
		}
	}
	@keyframes gesture {
		50% {
			transform: rotate(-13deg);
		}
	}
	@keyframes present {
		50% {
			transform: rotate(-6deg);
		}
	}
	@keyframes scratch {
		0%,
		40%,
		100% {
			transform: rotate(0deg);
		}
		10%,
		30% {
			transform: rotate(8deg);
		}
		20% {
			transform: rotate(-6deg);
		}
	}
	@keyframes stride {
		0%,
		100% {
			transform: rotate(-3.5deg);
		}
		50% {
			transform: translateY(-6px) rotate(3.5deg);
		}
	}
	@keyframes swing {
		0%,
		100% {
			transform: rotate(-16deg);
		}
		50% {
			transform: rotate(16deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.puppet * {
			animation: none !important;
			transition: none !important;
		}
	}
</style>
