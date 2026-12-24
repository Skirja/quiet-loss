<script lang="ts">
	interface Props {
		side: 'seller' | 'buyer';
		text: string;
		/** In a preview: cut long lines, and scribble when the card is too small to read. */
		small?: boolean;
	}
	let { side, text, small = false }: Props = $props();

	/** Short lines are spoken louder. */
	const size = $derived.by(() => {
		const width = [...text].reduce(
			(sum, c) => sum + (c > '\u02ff' ? 2 : /[A-Z@%]/.test(c) ? 1.4 : 1),
			0
		);
		return width > 320 ? 'packed' : width > 180 ? 'long' : width > 85 ? 'middle' : 'short';
	});
	/** In a very small card nobody can read it, so the paper carries pen scribbles instead. */
	const scribbles = $derived(Math.min(4, Math.max(1, Math.ceil(text.length / 45))));
	const WAVES = [
		'M2 7C8 1 12 12 19 6C25 2 29 11 36 6C43 1 47 11 54 6C61 2 66 10 74 6C81 3 86 9 97 5',
		'M2 6C10 10 14 1 22 6C29 11 33 2 41 6C49 10 54 2 62 7C70 10 76 3 90 6',
		'M2 6C9 1 15 11 23 6C30 2 36 10 45 6C52 2 58 10 66 6C74 3 82 9 95 6',
		'M2 7C10 2 15 10 24 6C31 3 36 9 47 6C53 3 57 8 62 6'
	];
</script>

{#key text}
	<div class={['balloon', side, size, small ? 'small' : 'full']}>
		<div class="sheet">
			<p>{text}</p>
			<div class="scribble">
				{#each WAVES.slice(0, scribbles) as d, i (i)}
					<svg
						viewBox="0 0 100 12"
						preserveAspectRatio="none"
						aria-hidden="true"
						focusable="false"
						style="width:{i === scribbles - 1 && i > 0 ? 62 : 100}%"
					>
						<path {d} />
					</svg>
				{/each}
			</div>
		</div>
		<!-- Over the edge of the bubble, so the outline runs on into the tail. -->
		<svg class="tail" viewBox="0 0 38 28" aria-hidden="true" focusable="false">
			<path class="fill" d="M37 3C25 9 14 15 2 25C16 25 28 22 37 20Z" />
			<path class="edge" d="M33 4.5C23 10 13 16 2 25C15 25 25 23 33 21" />
		</svg>
	</div>
{/key}

<style>
	.balloon {
		position: relative;
		width: fit-content;
		max-width: 100%;
		max-height: 100%;
		display: flex;
		animation: appear 160ms ease-out;
	}
	.seller {
		transform-origin: 0 100%;
	}
	.buyer {
		transform-origin: 100% 0;
	}
	.sheet {
		padding: 0.6em 1em 0.65em;
		overflow: hidden;
		background: var(--cel);
		color: var(--ink);
		border: 3px solid var(--ink);
		border-radius: 1.5em 1.8em 1.4em 1.9em / 1.6em 1.4em 1.8em 1.5em;
		box-shadow: 2px 4px 0 rgb(31 22 20 / 0.35);
	}
	p {
		margin: 0;
		font-family: var(--text);
		font-weight: 500;
		line-height: 1.3;
		text-wrap: pretty;
		overflow-wrap: anywhere;
	}
	.balloon {
		font-size: var(--say, 1rem);
	}
	.middle {
		font-size: var(--say-middle, 0.95rem);
	}
	.long {
		font-size: var(--say-long, 0.9rem);
	}
	.packed {
		font-size: var(--say-packed, 0.8rem);
	}
	.tail {
		position: absolute;
		width: 2.1em;
		height: auto;
		overflow: visible;
		fill: none;
	}
	.tail .fill {
		fill: var(--cel);
	}
	.tail .edge {
		stroke: var(--ink);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.seller .tail {
		left: calc(4.5px - 2.1em);
		bottom: 0.9em;
	}
	.buyer .tail {
		right: calc(4.5px - 2.1em);
		top: 0.7em;
		transform: scale(-1, -1);
	}
	.scribble {
		display: none;
	}

	/* Phones: the papers are pinned to the curtain, below the price line, pointing up. */
	@container stage (max-width: 719.98px) {
		.full .tail {
			top: calc(5px - 1.475em);
			bottom: auto;
			width: 1.7em;
		}
		.full.seller .tail {
			left: 1.6em;
			transform: rotate(90deg);
		}
		.full.buyer .tail {
			right: 1.6em;
			transform: scaleX(-1) rotate(90deg);
		}
	}

	.small p {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		overflow: hidden;
	}
	@container stage (max-width: 439.98px) {
		.small p {
			display: none;
		}
		.small .tail {
			width: 6cqw;
		}
		.small.seller .tail {
			left: -4cqw;
			bottom: 0.6cqw;
		}
		.small.buyer .tail {
			right: -4cqw;
			top: -1cqw;
		}
		.small .sheet {
			width: 27cqw;
			padding: 2cqw 2.4cqw;
		}
		.small .scribble {
			display: grid;
			gap: 1cqw;
		}
		.scribble svg {
			display: block;
			height: 2.2cqw;
			fill: none;
			stroke: var(--ink);
			stroke-width: 1.6;
			stroke-linecap: round;
		}
		.scribble path {
			vector-effect: non-scaling-stroke;
		}
	}

	@keyframes appear {
		from {
			transform: scale(0.96);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.balloon {
			animation: none !important;
		}
	}
</style>
