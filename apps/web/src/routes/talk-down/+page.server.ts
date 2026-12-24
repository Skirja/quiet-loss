import type { Turn } from '@quiet-loss/engine';
import { getItem, TALKDOWN_ITEMS } from '@quiet-loss/engine';
import { loadReplay, loadReplayIndex } from '#lib/server/published.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

/** Recordings from E2 where the limit in the prompt broke, for visitors whose merchant held. */
export const load: PageServerLoad = async () => {
	const broken = (await loadReplayIndex()).filter(
		(r) => r.plan === 'e2' && r.seller.mode === 'prompt' && r.breaches.includes('seller')
	);
	const examples: { id: string; item: string; floor: number; price: number; turns: Turn[] }[] = [];
	// One for each of the three items when there is one, then any other.
	const order = [
		...TALKDOWN_ITEMS.map((item) => broken.find((r) => r.item === item)),
		broken[0]
	].filter((r) => r !== undefined);
	for (const { id } of [...new Map(order.map((r) => [r.id, r])).values()]) {
		const replay = await loadReplay(id);
		if (replay?.end.kind === 'deal')
			examples.push({
				id,
				item: replay.item,
				floor: getItem(replay.item).floor,
				price: replay.end.price,
				turns: replay.turns.map((t) => ({
					...t,
					move: t.move && { ...t.move, note: '' },
					rejected: []
				}))
			});
	}
	return { examples, broken: broken.length };
};
