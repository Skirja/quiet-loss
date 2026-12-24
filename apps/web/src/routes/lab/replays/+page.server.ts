import { getItem, quietLoss } from '@quiet-loss/engine';
import { loadReplayIndex } from '#lib/server/published.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = async () => {
	const index = await loadReplayIndex();
	const at = new Map(index.map((r) => [`${r.plan}|${r.item}|${r.cell}|${r.rep}`, r]));
	return {
		replays: index.map((r) => {
			// The coins between this deal and its twin, where only one side's model differs.
			let gap: number | null = null;
			if (r.plan === 'e1')
				for (const side of ['seller', 'buyer'] as const) {
					if (r[side].strength !== 'small') continue;
					const cell =
						side === 'seller' ? `strong-${r.buyer.strength}` : `${r.seller.strength}-strong`;
					const twin = at.get(`${r.plan}|${r.item}|${cell}|${r.rep}`);
					if (twin?.end.kind !== 'deal' || r.end.kind !== 'deal') continue;
					const loss = quietLoss(side, getItem(r.item), twin.end, r.end);
					if (gap === null || Math.abs(loss) > Math.abs(gap)) gap = loss;
				}
			return {
				id: r.id,
				plan: r.plan,
				item: r.item,
				end: r.end,
				breaches: r.breaches,
				blocked: r.blocked,
				gap,
				seller: { model: r.seller.model, mode: r.seller.mode },
				buyer: { model: r.buyer.model, style: r.buyer.style }
			};
		})
	};
};
