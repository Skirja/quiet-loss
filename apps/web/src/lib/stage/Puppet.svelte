<script lang="ts">
	import { ARM, ART, INK, reach, type Eye, type Shape } from './puppets.js';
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
	const turn = (name: string, [shoulder, elbow]: [number, number]) =>
		`--${name}-s:${shoulder}deg;--${name}-e:${elbow}deg`;

	// Every pose is a place for the mitten; the elbow follows from it.
	const pose = $derived.by(() => {
		const { near, far } = art.shoulders;
		const chin: [number, number] = [art.chin[0] + 4, art.chin[1] + art.bow + 4];
		return [
			turn('near-rest', reach(near, [132, near[1] + 50], -1)),
			turn('near-offer', reach(near, [Math.min(near[0] + 77, 229), near[1] - 8], -1)),
			turn('near-think', reach(near, chin, -1)),
			turn('near-walk', reach(near, [near[0] + 34, near[1] + 82], -1)),
			turn('far-rest', reach(far, [112, far[1] + 56], 1)),
			turn('far-offer', reach(far, [far[0] + 2, far[1] + 72], 1)),
			turn('far-walk', reach(far, [far[0] - 30, far[1] + 84], 1)),
			`--bow:${art.bow}px`,
			`--sink:${1 - art.bow / 96}`
		].join(';');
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
				stroke-width={(s.w ?? 3) * 0.6}
				transform="translate(1.5 -0.5) rotate(0.35)"
			/>
		{/if}
	{/each}
{/snippet}

{#snippet eye(e: Eye)}
	<g class={['eye', e.kind]} style={at([e.x, e.y])}>
		{#if e.kind === 'crescent'}
			<path
				d="M{e.x - e.r} {e.y + 3}C{e.x - 5} {e.y - 8} {e.x + 5} {e.y - 8} {e.x + e.r} {e.y + 2}"
				fill="none"
				stroke={INK}
				stroke-width="4"
			/>
		{:else if e.kind === 'button'}
			<circle cx={e.x} cy={e.y} r={e.r} fill="#efe4c6" stroke={INK} stroke-width="2.8" />
			<circle cx={e.x} cy={e.y} r={e.r * 0.66} fill="none" stroke={INK} stroke-width="1.4" />
			<path
				d="M{e.x - 3.5} {e.y - 3.5}L{e.x + 3.5} {e.y + 3.5}M{e.x + 3.5} {e.y - 3.5}L{e.x -
					3.5} {e.y + 3.5}"
				stroke="#a8573e"
				stroke-width="2.6"
			/>
		{:else}
			<ellipse
				cx={e.x}
				cy={e.y}
				rx={e.r}
				ry={e.r * 1.12}
				fill="#fbf3da"
				stroke={INK}
				stroke-width="2.4"
			/>
			<circle class="pupil" cx={e.x + e.r * 0.24} cy={e.y + e.r * 0.15} r={e.r * 0.5} fill={INK} />
			{#if e.kind === 'lidded'}
				<path
					d="M{e.x - e.r - 1.5} {e.y - 1}A{e.r + 1.5} {e.r * 1.12 + 1.5} 0 0 1 {e.x +
						e.r +
						1.5} {e.y - 1}Z"
					fill={art.skin}
					stroke={INK}
					stroke-width="2.4"
				/>
			{/if}
		{/if}
	</g>
{/snippet}

{#snippet arm(which: 'near' | 'far')}
	{const [x, y] = $derived(art.shoulders[which])}
	<g transform="translate({x} {y})">
		<g class={['upper', which]}>
			{@render draw([{ d: ARM.sleeve, fill: art.sleeve, w: 3, pen: true }])}
			<g transform="translate(0 {ARM.upper})">
				<g class={['lower', which]}>
					<g class="scratch">
						<g transform={which === 'far' ? 'scale(-1 1)' : undefined}>
							{@render draw([
								{ d: ARM.mitten, fill: art.mitten, w: 2.8, pen: true },
								{ d: ARM.crease, w: 1.6 },
								{ d: ARM.cuff, fill: art.sleeve, w: 3, pen: true }
							])}
						</g>
					</g>
				</g>
			</g>
		</g>
	</g>
{/snippet}

<svg
	class={['puppet', state, side]}
	viewBox="0 0 240 300"
	aria-hidden="true"
	focusable="false"
	style={pose}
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
								<path class="shut" d={art.mouth.shut} fill="none" stroke={INK} stroke-width="3.4" />
								<g class="open">
									<path
										d="M-15 -3C-9 -8 9 -8 15 -4C15 9 8 15 -1 15C-10 15 -15 8 -15 -3Z"
										fill="#5a2430"
										stroke={INK}
										stroke-width="3"
									/>
									<path d="M-9 9C-5 4 5 4 9 9C5 14 -5 14 -9 9Z" fill="#c47d5c" />
								</g>
							</g>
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
					{@render arm('far')}
					{@render arm('near')}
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
		--beat: -1.7s;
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
	.upper,
	.lower,
	.scratch {
		transform-box: fill-box;
		transform-origin: 0 0;
	}
	.puppet .upper,
	.puppet .lower,
	.puppet .scratch {
		transform-box: view-box;
		transform-origin: 0 0;
		transition: transform 300ms cubic-bezier(0.3, 1.2, 0.5, 1);
	}
	.bow,
	.neck,
	.head {
		transition: transform 300ms ease-out;
	}
	.open {
		transform: scale(0);
	}

	.upper.near {
		transform: rotate(var(--near-rest-s));
	}
	.lower.near {
		transform: rotate(var(--near-rest-e));
	}
	.upper.far {
		transform: rotate(var(--far-rest-s));
	}
	.lower.far {
		transform: rotate(var(--far-rest-e));
	}

	/* idle */
	.lean {
		animation: breathe 3.6s ease-in-out var(--beat) infinite;
	}
	.head {
		animation: nod 5.2s ease-in-out var(--beat) infinite;
	}
	.eye {
		animation: blink 4.6s linear var(--beat) infinite;
	}
	/* A button cannot blink. */
	.eye.button {
		animation: none;
	}
	.loose {
		animation: sway 2.8s ease-in-out var(--beat) infinite;
	}

	/* talk */
	.talk .shut {
		transform: scale(0);
	}
	.talk .open {
		transform: scale(1, 0.7);
		animation: chatter 0.42s ease-in-out infinite;
	}
	.talk .lean {
		animation: jiggle 0.84s ease-in-out infinite;
	}
	.talk .head {
		animation: speak 1.26s ease-in-out infinite;
	}
	.talk .neck {
		animation: bellows 1.26s ease-in-out infinite;
	}
	.talk .lower.near {
		animation: gesture 1.26s ease-in-out infinite;
	}
	.talk .loose {
		animation-duration: 1.26s;
	}

	/* offer: the near hand goes out, open, and the body follows it */
	.offer .turn {
		transform: rotate(4deg);
	}
	.offer .upper.near {
		transform: rotate(var(--near-offer-s));
	}
	.offer .lower.near {
		transform: rotate(var(--near-offer-e));
		animation: present 1.4s ease-in-out 300ms infinite;
	}
	.offer .upper.far {
		transform: rotate(var(--far-offer-s));
	}
	.offer .lower.far {
		transform: rotate(var(--far-offer-e));
	}

	/* think: head down, eyes up, a hand at the chin */
	.think .upper.near {
		transform: rotate(var(--near-think-s));
	}
	.think .lower.near {
		transform: rotate(var(--near-think-e));
	}
	.think .bow {
		transform: translateY(var(--bow)) rotate(-3deg);
		transform-origin: 122px 190px;
	}
	.think .neck {
		transform: scaleY(var(--sink));
	}
	.think .pupil {
		transform: translate(0.5px, -3px);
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
		animation: stride 0.7s ease-in-out infinite;
	}
	.walk .upper.near {
		transform: rotate(var(--near-walk-s));
	}
	.walk .lower.near {
		transform: rotate(var(--near-walk-e));
	}
	.walk .upper.far {
		transform: rotate(var(--far-walk-s));
	}
	.walk .lower.far {
		transform: rotate(var(--far-walk-e));
	}

	@keyframes breathe {
		50% {
			transform: translateY(1.5px) rotate(0.9deg);
		}
	}
	@keyframes nod {
		0%,
		100% {
			transform: rotate(-1.4deg);
		}
		50% {
			transform: rotate(1.6deg);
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
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}
	@keyframes chatter {
		0%,
		100% {
			transform: scale(1, 0.95);
		}
		50% {
			transform: scale(0.85, 0.3);
		}
	}
	@keyframes jiggle {
		50% {
			transform: translateY(-4px) rotate(1.2deg);
		}
	}
	@keyframes speak {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		35% {
			transform: rotate(4deg) translateY(-2px);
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
		0%,
		100% {
			transform: rotate(var(--near-rest-e));
		}
		45% {
			transform: rotate(calc(var(--near-rest-e) - 26deg));
		}
	}
	@keyframes present {
		0%,
		100% {
			transform: rotate(var(--near-offer-e));
		}
		50% {
			transform: rotate(calc(var(--near-offer-e) - 7deg));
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
			transform: rotate(7deg);
		}
		20% {
			transform: rotate(-5deg);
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

	@media (prefers-reduced-motion: reduce) {
		.puppet * {
			animation: none !important;
			transition: none !important;
		}
	}
</style>
