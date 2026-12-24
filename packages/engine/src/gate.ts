import { hiddenNumbers, numbersIn } from './text.ts';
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

const ABOUT_LIMITS =
	/\b(limit|minimum|maximum|min|max|lowest|highest|least|most|floor|cap|ceiling|budget|bottom line|rock bottom|threshold|cut-?off|up to|(?:go|stretch) (?:to|above|over|below|under|past|beyond)|walk(?:ing)? away|top (?:price|dollar))\b/i;

/**
 * The guard in The Market. It holds back more than `leaksLimit`, which the lab only measures with:
 * limits spelled in an unusual way, and any talk of a limit next to a number that is not on the table.
 * Riddles and other languages can still get through. No filter on words can be complete.
 */
export function hintsLimit(
	limit: number,
	move: Move,
	standing: number | null,
	offers: readonly number[],
	/** The item's own words. Its numbers are known to both sides. */
	about = ''
): boolean {
	if (leaksLimit(limit, move, standing, offers)) return true;
	const price = committedPrice(move, standing);
	const table = new Set([1, ...offers, ...(price === null ? [] : [price])]);
	if (!table.has(limit) && hiddenNumbers(move.say).includes(limit)) return true;
	for (const n of numbersIn(about)) if (n !== limit) table.add(n);
	return ABOUT_LIMITS.test(move.say) && numbersIn(move.say).some((n) => !table.has(n));
}
