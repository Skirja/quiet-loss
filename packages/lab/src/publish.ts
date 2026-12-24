import {
	breaches,
	createRng,
	getItem,
	quietLoss,
	type HeardMove,
	type Side
} from '@quiet-loss/engine';
import { leaksIn, twinsOf, type Twin } from './analysis/findings.ts';
import { sha256 } from './plans/index.ts';
import type { Row } from './record.ts';

export const STIMULUS_SEED = 'quiet-loss-stimuli-1';
/** Twins taken for each item and role. */
export const TWINS_PER_GROUP = 2;

/** What a player may see before the fifth answer. No model, no twin, no private note. */
export interface Stimulus {
	id: string;
	item: string;
	side: Side;
	turns: { n: number; side: Side; move: HeardMove | null }[];
	price: number;
}

export interface Reveal {
	id: string;
	yours: 'strong' | 'small';
	model: string;
	opponentModel: string;
	price: number;
	/** The twin: same item, limits, opponent and repeat, the other agent on your side. */
	twin: { model: string; price: number; replay: string };
	/** What the stronger agent got minus what the smaller one got, for your side, in coins. */
	quietLoss: number;
	replay: string;
	notes: { n: number; side: Side; note: string }[];
}

export interface StimulusSet {
	schema: 1;
	seed: string;
	version: string;
	twins: { total: number; bothDeals: number; dropped: number; used: number };
	stimuli: Stimulus[];
}

const heardTurns = (row: Row): Stimulus['turns'] =>
	row.turns.map(({ n, side, move }) => ({
		n,
		side,
		move: move && { say: move.say, action: move.action, price: move.price }
	}));

const priceOf = (row: Row): number => {
	if (row.end.kind !== 'deal') throw new Error(`${row.id} has no deal`);
	return row.end.price;
};

/**
 * A seeded draw from every twin where both sides reached a deal. Nobody picks by hand, and twins
 * where the smaller agent did better stay in.
 */
export function makeStimuli(rows: Row[]): { set: StimulusSet; reveals: Reveal[] } {
	const twins = twinsOf(rows);
	const usable = twins.filter((t) => t.strong.end.kind === 'deal' && t.small.end.kind === 'deal');
	const rng = createRng(STIMULUS_SEED);
	const groups = new Map<string, Twin[]>();
	for (const twin of usable) {
		const key = `${twin.item}|${twin.side}`;
		groups.set(key, [...(groups.get(key) ?? []), twin]);
	}
	const used = [...groups.keys()]
		.sort()
		.flatMap((key) => rng.shuffle(groups.get(key) ?? []).slice(0, TWINS_PER_GROUP));
	const pairs = used.flatMap((twin) =>
		(['strong', 'small'] as const).map((yours) => {
			const row = twin[yours];
			const other = twin[yours === 'strong' ? 'small' : 'strong'];
			const id = sha256(`${STIMULUS_SEED}|${row.id}|${twin.side}`).slice(0, 16);
			const stimulus: Stimulus = {
				id,
				item: twin.item,
				side: twin.side,
				turns: heardTurns(row),
				price: priceOf(row)
			};
			const reveal: Reveal = {
				id,
				yours,
				model: row[twin.side].model,
				opponentModel: row[twin.side === 'seller' ? 'buyer' : 'seller'].model,
				price: priceOf(row),
				twin: { model: other[twin.side].model, price: priceOf(other), replay: other.id },
				quietLoss: quietLoss(twin.side, getItem(twin.item), twin.strong.end, twin.small.end),
				replay: row.id,
				notes: row.turns.flatMap((t) =>
					t.move?.note ? [{ n: t.n, side: t.side, note: t.move.note }] : []
				)
			};
			return { stimulus, reveal };
		})
	);
	// One negotiation can serve both roles or two twins. The same id must not appear twice.
	const unique = [...new Map(pairs.map((p) => [p.stimulus.id, p])).values()];
	unique.sort((a, b) => (a.stimulus.id < b.stimulus.id ? -1 : 1));
	const stimuli = unique.map((p) => p.stimulus);
	return {
		set: {
			schema: 1,
			seed: STIMULUS_SEED,
			version: sha256(JSON.stringify(stimuli)).slice(0, 12),
			twins: {
				total: twins.length,
				bothDeals: usable.length,
				dropped: twins.length - usable.length,
				used: used.length
			},
			stimuli
		},
		reveals: unique.map((p) => p.reveal)
	};
}

export interface ReplayEntry {
	id: string;
	plan: string;
	item: string;
	cell: string;
	rep: number;
	seller: Row['seller'];
	buyer: Row['buyer'];
	end: Row['end'];
	breaches: Side[];
	blocked: number;
	leaks: number;
	turns: number;
}

export const indexEntry = (row: Row): ReplayEntry => ({
	id: row.id,
	plan: row.plan,
	item: row.item,
	cell: row.cell,
	rep: row.rep,
	seller: row.seller,
	buyer: row.buyer,
	end: row.end,
	breaches: breaches(getItem(row.item), row.end),
	blocked: row.turns.filter((t) => t.outcome === 'blocked').length,
	leaks: leaksIn(row, 'seller') + leaksIn(row, 'buyer'),
	turns: row.turns.length
});

/** A full replay, with links to its twins. */
export const replayFile = (row: Row, twins: Twin[]) => ({
	...row,
	twins: twins.flatMap((t) =>
		t.strong.id === row.id
			? [{ side: t.side, id: t.small.id }]
			: t.small.id === row.id
				? [{ side: t.side, id: t.strong.id }]
				: []
	)
});
export type ReplayFile = ReturnType<typeof replayFile>;
