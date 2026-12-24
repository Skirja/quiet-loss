// The Market (GDD section 6): what a player may set, and what the merchant brings.
import type { Item, Side } from './types.ts';

export interface LimitRange {
	min: number;
	max: number;
	start: number;
}

/** Wide enough to be greedy or generous, so a deal is likely but never certain. */
export function limitRange(item: Pick<Item, 'floor' | 'cap'>, side: Side): LimitRange {
	const start = side === 'seller' ? item.floor : item.cap;
	return { min: Math.max(2, Math.round(start * 0.6)), max: Math.round(start * 1.5), start };
}

/** Each turn may be asked again once. */
export const maxCalls = (turns: number): number => turns * 2;
