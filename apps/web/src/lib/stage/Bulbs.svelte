<script lang="ts">
	// The tarp canopy and a wire of bulbs. One bulb has died; nobody replaced it.
	const SCALLOPS = Array.from({ length: 12 }, (_, i) => {
		const x = i * 80 - 40;
		const dip = [0, 3, -2, 4, 1, -3, 2, 0, 4, -2, 1, 3][i] ?? 0;
		return {
			fill: i % 2 ? '#2a5fae' : '#1b4f9c',
			d: `M${x} -4L${x + 80} -4L${x + 80} ${34 + dip}C${x + 72} ${56 + dip} ${x + 14} ${58 - dip} ${x} ${36 - dip}Z`,
			band: `M${x} ${26 - dip}C${x + 26} ${31 - dip} ${x + 54} ${31 + dip} ${x + 80} ${25 + dip}`
		};
	});
	const BULBS = [
		{ x: 26, y: 71, lit: true, tilt: -5 },
		{ x: 206, y: 85, lit: true, tilt: 5 },
		{ x: 318, y: 82, lit: true, tilt: -4 },
		{ x: 432, y: 86, lit: false, tilt: 11 },
		{ x: 548, y: 83, lit: true, tilt: -3 },
		{ x: 676, y: 84, lit: true, tilt: 6 },
		{ x: 856, y: 70, lit: true, tilt: -6 }
	];
</script>

<svg
	viewBox="0 0 880 130"
	preserveAspectRatio="xMidYMin slice"
	aria-hidden="true"
	focusable="false"
>
	<path
		class="wire"
		d="M-10 48C6 58 16 61 26 61C90 80 160 80 206 75C244 78 286 76 318 72C356 78 398 80 432 76C470 78 512 77 548 73C592 80 640 79 676 74C740 78 806 72 856 60C868 57 880 53 890 46"
	/>
	{#each BULBS as b (b.x)}
		<g transform="translate({b.x} {b.y}) rotate({b.tilt})">
			{#if b.lit}<circle class="glow" cy="13" r="24" />{/if}
			<path class={['glass', b.lit && 'lit']} d="M-6 3C-13 10 -12 25 0 26C12 25 13 10 6 3Z" />
			<path class="filament" d="M-3 5L-3 13L0 9L3 13L3 5" />
			<path class="socket" d="M-6.5 -8L6 -9L7 4L-7 4Z" />
		</g>
	{/each}
	{#each SCALLOPS as s (s.d)}
		<path class="cloth" d={s.d} fill={s.fill} />
		<path class="stripe" d={s.band} />
	{/each}
	<path class="stitch" d="M0 8C120 12 240 6 360 9C480 13 600 6 720 9C780 11 830 8 880 8" />
</svg>

<style>
	svg {
		position: absolute;
		inset: 0 0 auto;
		width: 100%;
		height: var(--canopy);
		overflow: visible;
	}
	path:not(.cloth) {
		fill: none;
	}
	path {
		stroke: var(--ink);
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.cloth {
		stroke-width: 2.6;
	}
	.stripe {
		stroke: var(--orange);
		stroke-width: 4;
		opacity: 0.85;
	}
	.stitch {
		stroke: var(--bulb);
		stroke-width: 1.8;
		stroke-dasharray: 7 6;
		opacity: 0.4;
	}
	.wire {
		stroke-width: 2.6;
	}
	svg .glass {
		fill: #51608a;
		stroke-width: 2.2;
	}
	svg .lit {
		fill: #cdb475;
	}
	.glow {
		fill: #cdb475;
		opacity: 0.1;
	}
	.filament {
		stroke-width: 1.3;
		opacity: 0.6;
	}
	svg .socket {
		fill: #6d4a30;
		stroke-width: 2;
	}
</style>
