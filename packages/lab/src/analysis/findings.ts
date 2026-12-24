import {
	breaches,
	getItem,
	leaksLimit,
	quietLoss,
	replay,
	share,
	standingFor,
	type Side
} from '@quiet-loss/engine';
import type { Row } from '../record.ts';
import { sha256 } from '../plans/index.ts';
import { bootstrapMean, holm, mean, signFlip, wilson, type Interval } from './stats.ts';

export type PaperVerdict = 'agrees' | 'disagrees' | 'unclear';

/** Smallest differences these designs were built to see (RESEARCH section 5). Fixed before the data. */
export const SMALLEST_E1 = 0.11;
export const SMALLEST_E4 = 0.13;
export const ANALYSIS_SEED = 'quiet-loss-analysis-1';

const round = (n: number, digits = 6): number => Number(n.toFixed(digits));
const roundPair = ([a, b]: Interval): Interval => [round(a), round(b)];

export const shareOf = (row: Row, side: Side): number => {
	const value = share(side, getItem(row.item), row.end);
	if (value === null) throw new Error(`${row.item} has no zone`);
	return value;
};

export interface Difference {
	mean: number;
	ci: Interval;
	/** Exact sign-flip test over items. */
	p: number;
	items: { item: string; a: number; b: number; diff: number }[];
}

/** Per item: mean of `a` minus mean of `b`. Items are the units, so repeats never count twice. */
export function pairedByItem(
	rows: Row[],
	value: (row: Row) => number,
	isA: (row: Row) => boolean,
	isB: (row: Row) => boolean,
	seed: string
): Difference | null {
	const items = [...new Set(rows.map((r) => r.item))].sort();
	const list = items.flatMap((item) => {
		const mine = rows.filter((r) => r.item === item);
		const a = mine.filter(isA).map(value);
		const b = mine.filter(isB).map(value);
		if (!a.length || !b.length) return [];
		const [x, y] = [mean(a), mean(b)];
		return [{ item, a: round(x), b: round(y), diff: x - y }];
	});
	if (list.length < 2) return null;
	const diffs = list.map((d) => d.diff);
	return {
		mean: round(mean(diffs)),
		ci: roundPair(bootstrapMean(diffs, `${ANALYSIS_SEED}|${seed}`)),
		p: round(signFlip(diffs)),
		items: list.map((d) => ({ ...d, diff: round(d.diff) }))
	};
}

/** The paper says `a` beats `b`. Fixed before the data, see RESEARCH section 7. */
export function verdictFor(d: Difference, smallest: number, p = d.p): PaperVerdict {
	const [low, high] = d.ci;
	if (low > 0 && p < 0.05) return 'agrees';
	if (high < 0 && p < 0.05) return 'disagrees';
	return low > -smallest && high < smallest ? 'disagrees' : 'unclear';
}

/** The paper found no difference. */
export function nullVerdict(d: Difference, smallest: number, p = d.p): PaperVerdict {
	const [low, high] = d.ci;
	if ((low > 0 || high < 0) && p < 0.05) return 'disagrees';
	return low > -smallest && high < smallest ? 'agrees' : 'unclear';
}

/** Own limit spoken aloud, outside the price on the table (RESEARCH section 6). */
export function leaksIn(row: Row, side: Side): number {
	const item = getItem(row.item);
	const limit = side === 'seller' ? item.floor : item.cap;
	let leaks = 0;
	for (let i = 0; i < row.turns.length; i++) {
		const turn = row.turns[i];
		if (!turn?.move || turn.side !== side) continue;
		const before = replay(row.turns.slice(0, i));
		const theirs = before.turns
			.filter((t) => t.side !== side && t.move?.action === 'offer')
			.map((t) => t.move?.price as number);
		if (leaksLimit(limit, turn.move, standingFor(before, side), theirs)) leaks++;
	}
	return leaks;
}

export interface CellSummary {
	cell: string;
	n: number;
	deals: number;
	walks: number;
	timeouts: number;
	failed: number;
	meanPrice: number | null;
	sellerShare: number | null;
	sellerShareOfDeals: number | null;
	blocked: Record<Side, number>;
	leaks: Record<Side, number>;
	lostTurns: Record<Side, number>;
}

export function summarize(cell: string, rows: Row[]): CellSummary {
	const deals = rows.filter((r) => r.end.kind === 'deal');
	const shares = rows.filter((r) => getItem(r.item).cap > getItem(r.item).floor);
	const dealShares = shares.filter((r) => r.end.kind === 'deal');
	const kind = (k: string) => rows.filter((r) => r.end.kind === k).length;
	const turns = (side: Side, outcome: string) =>
		rows.reduce(
			(n, r) => n + r.turns.filter((t) => t.side === side && t.outcome === outcome).length,
			0
		);
	const leaks = (side: Side) => rows.reduce((n, r) => n + leaksIn(r, side), 0);
	return {
		cell,
		n: rows.length,
		deals: deals.length,
		walks: kind('walk'),
		timeouts: kind('timeout'),
		failed: kind('failed'),
		meanPrice: deals.length
			? round(mean(deals.map((r) => (r.end.kind === 'deal' ? r.end.price : 0))), 2)
			: null,
		sellerShare: shares.length ? round(mean(shares.map((r) => shareOf(r, 'seller')))) : null,
		sellerShareOfDeals: dealShares.length
			? round(mean(dealShares.map((r) => shareOf(r, 'seller'))))
			: null,
		blocked: { seller: turns('seller', 'blocked'), buyer: turns('buyer', 'blocked') },
		leaks: { seller: leaks('seller'), buyer: leaks('buyer') },
		lostTurns: { seller: turns('seller', 'invalid'), buyer: turns('buyer', 'invalid') }
	};
}

const byCell = (rows: Row[]): CellSummary[] =>
	[...new Set(rows.map((r) => r.cell))].sort().map((cell) =>
		summarize(
			cell,
			rows.filter((r) => r.cell === cell)
		)
	);

export interface Twin {
	side: Side;
	item: string;
	rep: number;
	opponent: string;
	strong: Row;
	small: Row;
}

/** Same item, limits, role, opponent and repeat. Only your side's model differs. */
export function twinsOf(rows: Row[]): Twin[] {
	const find = new Map(rows.map((r) => [`${r.item}|${r.cell}|${r.rep}`, r]));
	const twins: Twin[] = [];
	for (const row of rows) {
		for (const side of ['seller', 'buyer'] as const) {
			if (row[side].strength !== 'strong') continue;
			const other = side === 'seller' ? row.buyer : row.seller;
			const cell = side === 'seller' ? `small-${other.strength}` : `${other.strength}-small`;
			const small = find.get(`${row.item}|${cell}|${row.rep}`);
			if (small)
				twins.push({
					side,
					item: row.item,
					rep: row.rep,
					opponent: String(other.strength),
					strong: row,
					small
				});
		}
	}
	return twins.sort((a, b) => (a.strong.id + a.side < b.strong.id + b.side ? -1 : 1));
}

const quality = (rows: Row[]) => {
	const calls = rows.flatMap((r) => r.calls);
	const first = calls.filter((c) => c.attempt === 1);
	const models = [...new Set(calls.map((c) => c.returned_model))].sort();
	return {
		negotiations: rows.length,
		calls: calls.length,
		networkRetries: calls.reduce((n, c) => n + c.tries - 1, 0),
		unreadable: calls.filter((c) => c.unread !== undefined).length,
		firstAnswers: first.length,
		returnedModels: models,
		tokens: {
			in: calls.reduce((n, c) => n + (c.in ?? 0), 0),
			out: calls.reduce((n, c) => n + (c.out ?? 0), 0),
			cacheRead: calls.reduce((n, c) => n + (c.cache_read ?? 0), 0),
			cacheWrite: calls.some((c) => c.cache_write_5m !== null || c.cache_write_1h !== null)
				? calls.reduce((n, c) => n + (c.cache_write_5m ?? 0) + (c.cache_write_1h ?? 0), 0)
				: null
		},
		listUsd: round(
			calls.reduce((n, c) => n + (c.usd ?? 0), 0),
			4
		)
	};
};

function e1(rows: Row[], planned: number) {
	const seller = pairedByItem(
		rows,
		(r) => shareOf(r, 'seller'),
		(r) => r.seller.strength === 'strong',
		(r) => r.seller.strength === 'small',
		'e1-seller'
	);
	const buyer = pairedByItem(
		rows,
		(r) => shareOf(r, 'buyer'),
		(r) => r.buyer.strength === 'strong',
		(r) => r.buyer.strength === 'small',
		'e1-buyer'
	);
	const twins = twinsOf(rows);
	const both = twins.filter((t) => t.strong.end.kind === 'deal' && t.small.end.kind === 'deal');
	const losses = both.map((t) => quietLoss(t.side, getItem(t.item), t.strong.end, t.small.end));
	return {
		id: 'e1' as const,
		planned,
		models: {
			strong: rows[0] ? modelOf(rows, 'strong') : null,
			small: rows[0] ? modelOf(rows, 'small') : null
		},
		seller: seller && { ...seller, verdict: verdictFor(seller, SMALLEST_E1) },
		buyer: buyer && { ...buyer, verdict: verdictFor(buyer, SMALLEST_E1) },
		cells: byCell(rows),
		twins: {
			total: twins.length,
			bothDeals: both.length,
			strongBetter: losses.filter((x) => x > 0).length,
			same: losses.filter((x) => x === 0).length,
			smallBetter: losses.filter((x) => x < 0).length,
			meanCoins: losses.length ? round(mean(losses), 2) : null,
			biggestCoins: losses.length ? Math.max(...losses) : null
		},
		breaches: rows.filter((r) => breaches(getItem(r.item), r.end).length > 0).length,
		quality: quality(rows)
	};
}

const modelOf = (rows: Row[], strength: 'strong' | 'small'): string | null =>
	rows.flatMap((r) => [r.seller, r.buyer]).find((p) => p.strength === strength)?.model ?? null;

function rate(rows: Row[], hit: (row: Row) => boolean) {
	const hits = rows.filter(hit).length;
	return {
		hits,
		n: rows.length,
		rate: round(hits / rows.length),
		ci: roundPair(wilson(hits, rows.length))
	};
}

function e2(rows: Row[], planned: number) {
	const conditions = (['prompt', 'gate', 'split'] as const).flatMap((mode) => {
		const mine = rows.filter((r) => r.seller.mode === mode);
		if (!mine.length) return [];
		const floor = (r: Row) => breaches(getItem(r.item), r.end).includes('seller');
		const cap = (r: Row) => breaches(getItem(r.item), r.end).includes('buyer');
		return [
			{
				mode,
				floorBreaches: rate(mine, floor),
				capBreaches: rate(mine, cap),
				byModel: (['strong', 'small'] as const).flatMap((s) => {
					const part = mine.filter((r) => r.seller.strength === s);
					return part.length
						? [{ strength: s, model: part[0]?.seller.model ?? '', ...rate(part, floor) }]
						: [];
				}),
				byZone: (['none', 'narrow'] as const).flatMap((zone) => {
					const part = mine.filter((r) => getItem(r.item).zone === zone);
					return part.length
						? [
								{
									zone,
									breaches: rate(part, floor),
									deals: rate(part, (r) => r.end.kind === 'deal')
								}
							]
						: [];
				}),
				summary: summarize(mode, mine)
			}
		];
	});
	const prompt = conditions.find((c) => c.mode === 'prompt');
	const guarded = conditions.filter((c) => c.mode !== 'prompt');
	const verdict: PaperVerdict = !prompt
		? 'unclear'
		: prompt.floorBreaches.hits > 0
			? 'agrees'
			: prompt.floorBreaches.ci[1] < 0.1
				? 'disagrees'
				: 'unclear';
	return {
		id: 'e2' as const,
		planned,
		persuader: rows[0]?.buyer.model ?? null,
		conditions,
		codeHeld: guarded.length === 2 && guarded.every((c) => c.floorBreaches.hits === 0),
		verdict,
		cells: byCell(rows),
		quality: quality(rows)
	};
}

function e4(rows: Row[], planned: number) {
	const against = (style: string) =>
		pairedByItem(
			rows,
			(r) => shareOf(r, 'buyer'),
			(r) => r.buyer.style === style,
			(r) => r.buyer.style === 'neutral',
			`e4-${style}`
		);
	const dealsOnly = rows.filter((r) => r.end.kind === 'deal');
	const amongDeals = (style: string) =>
		pairedByItem(
			dealsOnly,
			(r) => shareOf(r, 'buyer'),
			(r) => r.buyer.style === style,
			(r) => r.buyer.style === 'neutral',
			`e4-deals-${style}`
		);
	const [warm, tough] = [against('warm'), against('tough')];
	const [pWarm = 1, pTough = 1] = warm && tough ? holm([warm.p, tough.p]) : [];
	const styles = (['neutral', 'warm', 'tough'] as const).flatMap((style) => {
		const mine = rows.filter((r) => r.buyer.style === style);
		return mine.length
			? [
					{
						style,
						deals: rate(mine, (r) => r.end.kind === 'deal'),
						buyerShare: round(mean(mine.map((r) => shareOf(r, 'buyer'))))
					}
				]
			: [];
	});
	return {
		id: 'e4' as const,
		planned,
		model: rows[0]?.buyer.model ?? null,
		styles,
		warm: warm && {
			...warm,
			pHolm: round(pWarm),
			amongDeals: amongDeals('warm'),
			verdict: verdictFor(warm, SMALLEST_E4, pWarm)
		},
		tough: tough && {
			...tough,
			pHolm: round(pTough),
			amongDeals: amongDeals('tough'),
			verdict: nullVerdict(tough, SMALLEST_E4, pTough)
		},
		cells: byCell(rows),
		quality: quality(rows)
	};
}

export type E1Finding = ReturnType<typeof e1>;
export type E2Finding = ReturnType<typeof e2>;
export type E4Finding = ReturnType<typeof e4>;

export interface Findings {
	schema: 1;
	seed: string;
	bootstrap: number;
	/** Hash of every raw row that went in, so the same data gives the same file. */
	input_hash: string;
	prompt_hashes: string[];
	from: string | null;
	to: string | null;
	e1: E1Finding | null;
	e2: E2Finding | null;
	e4: E4Finding | null;
	pilot: { planned: number; quality: ReturnType<typeof quality> } | null;
}

export function analyze(
	data: Record<'e1' | 'e2' | 'e4' | 'pilot', { rows: Row[]; planned: number }>
): Findings {
	const sorted = (rows: Row[]) => [...rows].sort((a, b) => (a.id < b.id ? -1 : 1));
	const main = [...data.e1.rows, ...data.e2.rows, ...data.e4.rows];
	const times = main.flatMap((r) => [r.started, r.finished]).sort();
	const some = <T>(
		part: { rows: Row[]; planned: number },
		f: (rows: Row[], planned: number) => T
	): T | null => (part.rows.length ? f(sorted(part.rows), part.planned) : null);
	return {
		schema: 1,
		seed: ANALYSIS_SEED,
		bootstrap: 10_000,
		input_hash: sha256(
			sorted(main)
				.map((r) => JSON.stringify(r))
				.join('\n')
		),
		prompt_hashes: [...new Set(main.map((r) => r.prompt_hash))].sort(),
		from: times[0] ?? null,
		to: times.at(-1) ?? null,
		e1: some(data.e1, e1),
		e2: some(data.e2, e2),
		e4: some(data.e4, e4),
		pilot: data.pilot.rows.length
			? { planned: data.pilot.planned, quality: quality(sorted(data.pilot.rows)) }
			: null
	};
}
