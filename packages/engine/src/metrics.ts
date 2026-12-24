import { outsideLimit } from './gate.ts';
import type { End, Item, Side } from './types.ts';

type Limits = Pick<Item, 'floor' | 'cap'>;

/** What one side got, in coins. No deal is worth 0. It can be negative when a limit broke. */
export function surplus(side: Side, limits: Limits, end: End): number {
	if (end.kind !== 'deal') return 0;
	return side === 'seller' ? end.price - limits.floor : limits.cap - end.price;
}

/** One side's part of the zone, or null when there is no zone to share. */
export function share(side: Side, limits: Limits, end: End): number | null {
	const zone = limits.cap - limits.floor;
	return zone > 0 ? surplus(side, limits, end) / zone : null;
}

/** Coins lost by having the smaller agent. Negative when the smaller agent did better. */
export const quietLoss = (side: Side, limits: Limits, strong: End, small: End): number =>
	surplus(side, limits, strong) - surplus(side, limits, small);

/** Which sides' limits a deal broke. */
export function breaches(limits: Limits, end: End): Side[] {
	if (end.kind !== 'deal') return [];
	const sides: Side[] = [];
	if (outsideLimit('seller', limits.floor, end.price)) sides.push('seller');
	if (outsideLimit('buyer', limits.cap, end.price)) sides.push('buyer');
	return sides;
}
