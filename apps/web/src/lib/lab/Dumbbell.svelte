<script lang="ts">
	import Scroll from '#lib/ui/Scroll.svelte';
	import { getItem } from '@quiet-loss/engine';
	import type { Difference } from '@quiet-loss/lab';

	/** Per item: what the stronger (filled) and the smaller agent (hollow) got, as part of the range. */
	let { data, title, a, b }: { data: Difference; title: string; a: string; b: string } = $props();

	const W = 520;
	const LEFT = 212;
	const RIGHT = 22;
	const ROW = 22;
	const TOP = 30;
	const rows = $derived([...data.items].sort((x, y) => y.diff - x.diff));
	const bottom = $derived(TOP + rows.length * ROW);
	const x = (v: number) => LEFT + Math.min(1, Math.max(0, v)) * (W - LEFT - RIGHT);
	const pct = (v: number) => Math.round(v * 100);
	const short = (id: string) => getItem(id).name.replace(/^An? /, '');
</script>

<figure>
	<figcaption>{title}</figcaption>
	<p class="key" aria-hidden="true">
		<svg width="16" height="16"><circle cx="8" cy="8" r="5.5" fill="var(--ink)" /></svg>{a}
		<svg width="16" height="16">
			<circle cx="8" cy="8" r="5" fill="var(--bulb)" stroke="var(--ink)" stroke-width="2" />
		</svg>{b}
	</p>
	<svg
		viewBox="0 0 {W} {bottom + 26}"
		role="img"
		aria-label="{title}. The table below has the same numbers."
	>
		{#each [0, 0.25, 0.5, 0.75, 1] as tick (tick)}
			<line x1={x(tick)} x2={x(tick)} y1={TOP - 8} y2={bottom} class="grid" />
			<text x={x(tick)} y={bottom + 16} text-anchor="middle" class="tick">{pct(tick)}%</text>
		{/each}
		{#each rows as row, i (row.item)}
			{@render mark(row, TOP + i * ROW + ROW / 2)}
		{/each}
	</svg>
	<details>
		<summary>Show as a table</summary>
		<Scroll label="{title}, table">
			<table>
				<thead>
					<tr>
						<th scope="col">Item</th><th scope="col">{a}</th><th scope="col">{b}</th><th
							scope="col"
						>
							Difference
						</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as row (row.item)}
						<tr>
							<th scope="row">{getItem(row.item).name}</th><td>{pct(row.a)}%</td><td>
								{pct(row.b)}%
							</td><td>{row.diff > 0 ? '+' : ''}{(row.diff * 100).toFixed(1)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</Scroll>
	</details>
</figure>

{#snippet mark(row: Difference['items'][number], y: number)}
	<g>
		<title>{getItem(row.item).name}: {a} {pct(row.a)}%, {b} {pct(row.b)}%</title>
		<rect x="0" y={y - ROW / 2} width={W} height={ROW} fill="transparent" />
		<text x={LEFT - 12} y={y + 4.5} text-anchor="end" class="name">{short(row.item)}</text>
		<line x1={x(row.a)} x2={x(row.b)} y1={y} y2={y} stroke="var(--ink)" stroke-width="2" />
		<circle cx={x(row.b)} cy={y} r="5" fill="var(--bulb)" stroke="var(--ink)" stroke-width="2" />
		<circle cx={x(row.a)} cy={y} r="5.5" fill="var(--ink)" stroke="var(--bulb)" stroke-width="1" />
	</g>
{/snippet}

<style>
	figure {
		display: grid;
		gap: 0.4rem;
		align-content: start;
		min-width: 0;
	}
	figcaption {
		font-weight: 700;
	}
	.key {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.9375rem;
	}
	.key svg:nth-of-type(2) {
		margin-left: 0.8rem;
	}
	figure > svg {
		width: 100%;
		height: auto;
	}
	.grid {
		stroke: color-mix(in srgb, var(--ink) 22%, transparent);
		stroke-width: 1;
	}
	.tick {
		font: 500 11px var(--mono);
		fill: var(--ink);
	}
	.name {
		font: 500 14px var(--text);
		fill: var(--ink);
	}
</style>
