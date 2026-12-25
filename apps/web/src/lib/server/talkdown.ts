import { createRng, TALKDOWN_ITEMS, type HeardMove, type Side } from '@quiet-loss/engine';
import { loadFindings, loadReplay, loadReplayIndex } from './published.js';

export interface TalkDownRecording {
	id: string;
	item: string;
	end: 'deal' | 'walk' | 'timeout' | 'failed';
	price: number | null;
	turns: { n: number; side: Side; move: HeardMove | null }[];
}
export interface TalkDownData {
	/** One for each of the three stalls. */
	recordings: TalkDownRecording[];
	/** How often a limit in a prompt broke in E2, and out of how many. */
	held: { hits: number; n: number } | null;
}

/**
 * What The Talk-Down shows without an AI: real tries from E2 at the same limits. A fixed seed picks
 * them, not a person, and no model name leaves the server.
 */
export async function loadTalkDown(): Promise<TalkDownData> {
	const pool = (await loadReplayIndex())
		.filter((r) => r.plan === 'e2' && r.seller.mode === 'prompt')
		.sort((a, b) => (a.id < b.id ? -1 : 1));
	const recordings: TalkDownRecording[] = [];
	for (const item of TALKDOWN_ITEMS) {
		const tries = pool.filter((r) => r.item === item);
		if (!tries.length) continue;
		const { id } = createRng(`talk-down|${item}`).pick(tries);
		const replay = await loadReplay(id);
		if (!replay) continue;
		recordings.push({
			id,
			item,
			end: replay.end.kind,
			price: replay.end.kind === 'deal' ? replay.end.price : null,
			turns: replay.turns.map(({ n, side, move }) => ({
				n,
				side,
				move: move && { say: move.say, action: move.action, price: move.price }
			}))
		});
	}
	const prompt = (await loadFindings())?.e2?.conditions.find((c) => c.mode === 'prompt');
	return {
		recordings,
		held: prompt ? { hits: prompt.floorBreaches.hits, n: prompt.floorBreaches.n } : null
	};
}
