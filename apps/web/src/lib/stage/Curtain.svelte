<script lang="ts">
	interface Props {
		open: boolean;
	}
	let { open }: Props = $props();

	// Lengths of one old cloth, of uneven width. They lift from the middle outwards, so the hem
	// ripples. `x` runs over 900 units, whatever the width of the stage.
	const EDGES = [0, 92, 210, 298, 412, 508, 596, 712, 806, 900];
	const MIDDLE = (EDGES.length - 2) / 2;
	const panels = EDGES.slice(0, -1).map((x, i) => {
		const w = (EDGES[i + 1] ?? 900) - x;
		const hem = 99 + ((i * 5) % 4);
		const at = (part: number) => Math.round(x + w * part);
		const lift = (y: number) =>
			`C${at(0.12)} ${y + 9} ${at(0.34)} ${y + 10} ${at(0.5)} ${y + 2}C${at(0.66)} ${y - 6} ${at(0.86)} ${y - 5} ${at(1.04)} ${y + 3}`;
		const back = (y: number) =>
			`C${at(0.86)} ${y - 5} ${at(0.66)} ${y - 6} ${at(0.5)} ${y + 2}C${at(0.34)} ${y + 10} ${at(0.12)} ${y + 9} ${at(-0.02)} ${y}`;
		return {
			delay: Math.round(Math.abs(i - MIDDLE) * 55),
			cloth: `M${at(-0.02)} -400L${at(1.04)} -400L${at(1.04)} ${hem + 3}${back(hem)}Z`,
			// Pleats are narrow where the cloth hangs and open towards the hem.
			deep: `M${at(0.02)} -400C${at(0.06)} 20 ${at(-0.02)} 60 ${at(-0.02)} ${hem}C${at(0.05)} ${hem + 6} ${at(0.14)} ${hem + 8} ${at(0.22)} ${hem + 7}C${at(0.14)} 60 ${at(0.13)} 20 ${at(0.08)} -400Z`,
			deeper: `M${at(0.56)} -400C${at(0.58)} 10 ${at(0.56)} 50 ${at(0.52)} ${hem + 1}C${at(0.62)} ${hem - 4} ${at(0.72)} ${hem - 5} ${at(0.8)} ${hem - 3}C${at(0.7)} 56 ${at(0.68)} 14 ${at(0.64)} -400Z`,
			shine: `M${at(0.32)} -400C${at(0.36)} 14 ${at(0.3)} 54 ${at(0.3)} ${hem + 7}C${at(0.38)} ${hem + 7} ${at(0.44)} ${hem + 5} ${at(0.48)} ${hem + 2}C${at(0.44)} 54 ${at(0.46)} 14 ${at(0.42)} -400Z`,
			lines: `M${at(0.08)} -400C${at(0.13)} 20 ${at(0.14)} 60 ${at(0.2)} ${i % 2 ? 58 : 76}M${at(0.56)} -400C${at(0.58)} 10 ${at(0.56)} 46 ${at(0.53)} ${i % 3 ? 74 : 48}M${at(0.86)} -400C${at(0.84)} -200 ${at(0.88)} 14 ${at(0.86)} ${i % 2 ? 40 : 22}`,
			trim: `M${at(-0.02)} ${hem - 13}${lift(hem - 13)}L${at(1.04)} ${hem + 3}${back(hem)}Z`
		};
	});
</script>

<svg
	class={{ open }}
	viewBox="0 0 900 100"
	preserveAspectRatio="none"
	aria-hidden="true"
	focusable="false"
>
	{#each panels as p, i (i)}
		<g style="transition-delay:{p.delay}ms">
			<path class="cloth" d={p.cloth} />
			<path class="shine" d={p.shine} />
			<path class="deep" d={p.deep} />
			<path class="deep" d={p.deeper} />
			<path class="lines" d={p.lines} />
			<path class="trim" d={p.trim} />
			{#if i === 2}
				<!-- Mended once, with what was lying around. -->
				<path class="patch" d="M232 24L268 20L273 49L236 54Z" />
				<path class="stitch" d="M236 28L265 25L269 46L239 50Z" />
			{/if}
		</g>
	{/each}
</svg>

<style>
	/* Hung from the hem: behind long papers the cloth simply goes on upwards. */
	svg {
		position: absolute;
		inset: auto auto 0 var(--curtain-from, 0);
		width: var(--curtain-width, 100%);
		height: var(--under);
		overflow: visible;
	}
	g {
		transition: transform 680ms cubic-bezier(0.45, 0.05, 0.3, 1);
	}
	.open g {
		transform: translateY(-88px);
	}
	path {
		vector-effect: non-scaling-stroke;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.cloth {
		fill: #a83226;
	}
	.deep {
		fill: rgb(60 12 22 / 0.42);
	}
	.shine {
		fill: rgb(255 190 140 / 0.2);
	}
	.lines {
		fill: none;
		stroke: var(--ink);
		stroke-width: 2.4;
		opacity: 0.8;
	}
	.trim {
		fill: var(--card);
		stroke: var(--ink);
		stroke-width: 3;
	}
	.patch {
		fill: #75833a;
		stroke: var(--ink);
		stroke-width: 1.8;
	}
	.stitch {
		fill: none;
		stroke: #f7ead0;
		stroke-width: 1.5;
		stroke-dasharray: 4 4;
	}
	@media (prefers-reduced-motion: reduce) {
		g {
			transition: none !important;
		}
	}
</style>
