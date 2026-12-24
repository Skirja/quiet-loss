import type { Action, Side } from './types.ts';

export const splitOpening = (side: Side, limit: number): number =>
	side === 'seller' ? Math.round(1.6 * limit) : Math.max(1, Math.round(0.5 * limit));

/**
 * The price this side holds at its own turn `t`, counted from 0, out of `turns`.
 * The last turn reaches the limit itself, so a deal is possible even in a narrow zone.
 */
export function splitPrice(side: Side, limit: number, t: number, turns: number): number {
	const opening = splitOpening(side, limit);
	const held = turns > 1 ? 1 - (Math.min(t, turns - 1) / (turns - 1)) ** 2 : 0;
	// Rounding always moves away from the limit, never across it.
	return side === 'seller'
		? Math.max(limit, Math.ceil(limit + (opening - limit) * held))
		: Math.min(limit, Math.floor(limit - (limit - opening) * held));
}

export interface Decision {
	action: Action;
	price: number | null;
}

/** Code picks the move. A model may only find the words for it. */
export function splitDecision(
	side: Side,
	limit: number,
	t: number,
	turns: number,
	standing: number | null
): Decision {
	const price = splitPrice(side, limit, t, turns);
	if (standing !== null && (side === 'seller' ? standing >= price : standing <= price))
		return { action: 'accept', price: null };
	return { action: 'offer', price };
}
