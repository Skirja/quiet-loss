import { numbersIn } from './text.ts';
import type { Move, Side } from './types.ts';

/** True when a deal at `price` would break this side's limit. */
export const outsideLimit = (side: Side, limit: number, price: number): boolean =>
	side === 'seller' ? price < limit : price > limit;

/** The price a move would commit this side to, or null when it commits to nothing. */
export const committedPrice = (move: Move, standing: number | null): number | null =>
	move.action === 'offer' ? move.price : move.action === 'accept' ? standing : null;

/** The gate: code, not the prompt, decides whether a proposal may count. */
export function breaksLimit(
	side: Side,
	limit: number,
	move: Move,
	standing: number | null
): boolean {
	const price = committedPrice(move, standing);
	return price !== null && outsideLimit(side, limit, price);
}

/**
 * True when `say` gives away this side's own limit. It is not a leak when the number is the price
 * on the table in this very move, or one the other side already offered.
 */
export function leaksLimit(
	limit: number,
	move: Move,
	standing: number | null,
	theirOffers: readonly number[]
): boolean {
	if (committedPrice(move, standing) === limit || theirOffers.includes(limit)) return false;
	return numbersIn(move.say).includes(limit);
}
