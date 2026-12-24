<script lang="ts">
	export interface Row {
		label: string;
		value: number;
		ci: [number, number];
		/** Printed next to the bar. */
		text: string;
	}
	interface Props {
		title: string;
		rows: Row[];
		min: number;
		max: number;
		ticks: number[];
		unit?: string;
		/** Differences too small for the design to see, as a shaded band around zero. */
		band?: number;
	}
	let { title, rows, min, max, ticks, unit = '%', band }: Props = $props();

	const W = 520;
	const LEFT = 128;
	const RIGHT = 22;
	const ROW = 48;
	const TOP = 8;
	const x = (v: number) =>
		LEFT + ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (W - LEFT - RIGHT);
	const height = $derived(rows.length * ROW + 14 + TOP);
	const show = (v: number) => `${v > 0 && min < 0 ? '+' : ''}${Math.round(v * 100)}${unit}`;
</script>

<figure>
	<figcaption>{title}</figcaption>
	<svg
		viewBox="0 0 {W} {height + 22}"
		role="img"
		aria-label="{title}. {rows.map((r) => `${r.label}: ${r.text}`).join('. ')}"
	>
		<defs>
			<pattern
				id="too-small"
				width="7"
				height="7"
				patternUnits="userSpaceOnUse"
				patternTransform="rotate(45)"
			>
				<rect width="7" height="7" fill="color-mix(in srgb, var(--card) 45%, var(--bulb))" />
				<line x1="0" x2="0" y1="0" y2="7" stroke="var(--card)" stroke-width="3" />
			</pattern>
		</defs>
		{#if band}<rect
				x={x(-band)}
				width={x(band) - x(-band)}
				y="0"
				{height}
				fill="url(#too-small)"
			/>{/if}
		{#each ticks as tick (tick)}
			<line x1={x(tick)} x2={x(tick)} y1="0" y2={height} class={['grid', tick === 0 && 'zero']} />
			<text x={x(tick)} y={height + 16} text-anchor="middle" class="tick">{show(tick)}</text>
		{/each}
		{#each rows as row, i (row.label)}
			<g>
				<title>{row.label}: {row.text}</title>
				<text x={LEFT - 12} y={TOP + i * ROW + 34} text-anchor="end" class="name">{row.label}</text>
				<line
					x1={x(row.ci[0])}
					x2={x(row.ci[1])}
					y1={TOP + i * ROW + 29}
					y2={TOP + i * ROW + 29}
					stroke="var(--ink)"
					stroke-width="7"
					stroke-linecap="round"
				/>
				<circle
					cx={x(row.value)}
					cy={TOP + i * ROW + 29}
					r="8"
					fill="var(--card)"
					stroke="var(--ink)"
					stroke-width="3"
				/>
				<text
					x={Math.min(W - RIGHT - 4, Math.max(LEFT + 90, x(row.value)))}
					y={TOP + i * ROW + 13}
					text-anchor={x(row.value) > W - 110 ? 'end' : 'middle'}
					class="value"
				>
					{row.text}
				</text>
			</g>
		{/each}
	</svg>
	{#if band}<p class="note">
			Hatched: differences too small for this design to see. Thick bar: 95% interval.
		</p>{:else}<p class="note">Thick bar: 95% interval.</p>{/if}
</figure>

<style>
	figure {
		display: grid;
		gap: 0.4rem;
		min-width: 0;
	}
	figcaption {
		font-weight: 700;
	}
	svg {
		width: 100%;
		height: auto;
	}
	.grid {
		stroke: color-mix(in srgb, var(--ink) 22%, transparent);
	}
	.zero {
		stroke: var(--ink);
		stroke-width: 1.5;
	}
	.tick {
		font: 500 11px var(--mono);
		fill: var(--ink);
	}
	.name {
		font: 600 14px var(--text);
		fill: var(--ink);
	}
	.value {
		font: 500 12px var(--mono);
		fill: var(--ink);
		paint-order: stroke;
		stroke: var(--bulb);
		stroke-width: 4px;
	}
	.note {
		font-size: 0.9375rem;
	}
</style>
