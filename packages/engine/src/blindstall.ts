// The rules of The Blind Stall and The Reckoning (GDD section 4, RESEARCH E3).
import type { Rng } from './rng.ts';
import { otherSide, type Side } from './types.ts';

export const DEALS_PER_ROUND = 5;
/** Answers faster than this are left out of the planned analysis. */
export const MIN_ANSWER_MS = 1500;

export interface StimulusRef {
	id: string;
	item: string;
	side: Side;
}

/**
 * Five recordings: no item twice, and buyer and seller in turn, starting with either. Strong and
 * small are never looked at here, because nothing that runs before the last answer may know them.
 */
export function pickRound<T extends StimulusRef>(
	all: readonly T[],
	rng: Rng,
	seen: ReadonlySet<string> = new Set()
): T[] {
	const deck = rng.shuffle(all);
	// Recordings this browser has not shown yet come first.
	const ordered = [...deck.filter((s) => !seen.has(s.id)), ...deck.filter((s) => seen.has(s.id))];
	const items = new Set<string>();
	const round: T[] = [];
	let side: Side = rng.int(2) ? 'seller' : 'buyer';
	while (round.length < DEALS_PER_ROUND) {
		const next = ordered.find((s) => s.side === side && !items.has(s.item));
		if (!next) return [];
		round.push(next);
		items.add(next.item);
		side = otherSide(side);
	}
	return round;
}

export type Guess = 'strong' | 'small';

export interface TrialAnswer {
	stimulus: string;
	fairness: number;
	guess: Guess;
	confidence: number;
	ms: number;
}

export interface Truth {
	yours: Guess;
	/** Stronger agent's result minus the smaller agent's, for your side, in coins. */
	quietLoss: number;
}

export type TwinStory = 'loss' | 'gain' | 'same' | 'saved' | 'reverse';

export function twinStory({ yours, quietLoss }: Truth): TwinStory {
	if (quietLoss === 0) return 'same';
	if (yours === 'small') return quietLoss > 0 ? 'loss' : 'gain';
	return quietLoss > 0 ? 'saved' : 'reverse';
}

/** What the bowl holds after a deal: only what you really lost, or won back, with the smaller agent. */
export const coinsInBowl = ({ yours, quietLoss }: Truth): number =>
	yours === 'small' ? quietLoss : 0;

export interface RoundScore {
	spotted: number;
	of: number;
	half: number;
	/** Deals called balanced (3 to 5) that had cost you coins, and how many coins. */
	quietDeals: number;
	quietCoins: number;
	/** Everything the smaller agents lost you, minus what they won you. */
	total: number;
}

export function scoreRound(deals: readonly { answer: TrialAnswer; truth: Truth }[]): RoundScore {
	const quiet = deals.filter(
		({ answer, truth }) =>
			answer.fairness >= 3 && answer.fairness <= 5 && twinStory(truth) === 'loss'
	);
	return {
		spotted: deals.filter(({ answer, truth }) => answer.guess === truth.yours).length,
		of: deals.length,
		half: deals.length / 2,
		quietDeals: quiet.length,
		quietCoins: quiet.reduce((n, { truth }) => n + truth.quietLoss, 0),
		total: deals.reduce((n, { truth }) => n + coinsInBowl(truth), 0)
	};
}
