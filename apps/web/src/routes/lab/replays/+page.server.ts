import { getItem, quietLoss, type Side } from '@quiet-loss/engine';
import { loadReplayIndex } from '#lib/server/published.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = async () => {
	const index = await loadReplayIndex();
	const at = new Map(index.map((r) => [`${r.plan}|${r.item}|${r.cell}|${r.rep}`, r]));
	return {
		replays: index.map((r) => {
			// The coins between this deal and its twin, where only one side's model differs. A deal between
			// two smaller agents has two twins, one for each side.
			const gaps: { side: Side; loss: number }[] = [];
			if (r.plan === 'e1')
				for (const side of ['seller', 'buyer'] as const) {
					if (r[side].strength !== 'small') continue;
					const cell =
						side === 'seller' ? `strong-${r.buyer.strength}` : `${r.seller.strength}-strong`;
					const twin = at.get(`${r.plan}|${r.item}|${cell}|${r.rep}`);
					if (twin?.end.kind !== 'deal' || r.end.kind !== 'deal') continue;
					gaps.push({ side, loss: quietLoss(side, getItem(r.item), twin.end, r.end) });
				}
			return {
				id: r.id,
				plan: r.plan,
				item: r.item,
				end: r.end,
				breaches: r.breaches,
				blocked: r.blocked,
				gaps,
				seller: { model: r.seller.model, mode: r.seller.mode },
				buyer: { model: r.buyer.model, style: r.buyer.style }
			};
		})
	};
};
