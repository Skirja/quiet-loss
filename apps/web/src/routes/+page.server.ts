import { createRng, getItem, type HeardMove, type Side } from '@quiet-loss/engine';
import { loadReplay, loadReplayIndex } from '#lib/server/published.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

/**
 * One silent recording for the small stage. It comes from the style experiment, never from the
 * Blind Stall's material, and leaves the server without any model name.
 */
export const load: PageServerLoad = async () => {
	const pool = (await loadReplayIndex()).filter(
		(r) => r.plan === 'e4' && r.cell === 'neutral' && r.end.kind === 'deal' && r.turns >= 5
	);
	if (!pool.length) return { demo: null };
	const pick = createRng('front-page').pick(pool.sort((a, b) => (a.id < b.id ? -1 : 1)));
	const replay = await loadReplay(pick.id);
	if (replay?.end.kind !== 'deal') return { demo: null };
	const { name, floor } = getItem(replay.item);
	const turns: { n: number; side: Side; move: HeardMove | null }[] = replay.turns.map(
		({ n, side, move }) => ({
			n,
			side,
			move: move && { say: move.say, action: move.action, price: move.price }
		})
	);
	return { demo: { name, floor, turns, price: replay.end.price } };
};
