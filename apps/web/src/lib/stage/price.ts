import type { Scene } from './types.js';

export interface Place {
	/** From 0 to 1 along the line, never outside it. */
	at: number;
	/** The price lies beyond this end of the line. */
	past: 'low' | 'high' | null;
}

/** Where a price hangs on the line. Prices off the scale stop at the end and say so. */
export function place(price: number, { min, max }: Scene['scale']): Place {
	if (!(max > min)) return { at: 0.5, past: null };
	const at = (price - min) / (max - min);
	if (at < 0) return { at: 0, past: 'low' };
	if (at > 1) return { at: 1, past: 'high' };
	return { at, past: null };
}

/** The price on the tag: one that a bar stopped, else the deal, else the last offer. */
export const tagPrice = ({ bar, deal, offers }: Scene): number | null =>
	bar?.hit ?? deal ?? offers.at(-1)?.price ?? null;

/** Offers that left a scratch: all of them, except the one the tag is hanging on. */
export function scratches(scene: Scene): Scene['offers'] {
	const last = scene.offers.at(-1);
	return last && last.price === tagPrice(scene) ? scene.offers.slice(0, -1) : scene.offers;
}

/** The room between both limits, cut at the deal. Known only when everything is open. */
export function zone({ seller, buyer, deal, scale }: Scene) {
	if (seller.limit === null || buyer.limit === null || deal === null) return null;
	if (seller.limit >= buyer.limit) return null;
	const from = place(seller.limit, scale).at;
	const to = place(buyer.limit, scale).at;
	const split = Math.min(to, Math.max(from, place(deal, scale).at));
	return { from, split, to };
}
