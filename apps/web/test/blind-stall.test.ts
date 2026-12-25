// What one browser remembers about The Blind Stall between rounds.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ITEMS } from '@quiet-loss/engine';
import { BlindStall } from '../src/lib/blindstall/game.svelte.js';

const stimuli = ITEMS.slice(0, 12).flatMap(({ id }) =>
	(['seller', 'buyer'] as const).map((side) => ({
		id: `FIXTURE-${id}-${side}`,
		item: id,
		side,
		turns: [],
		price: 50
	}))
);
const storage = () => {
	const values = new Map<string, string>();
	return {
		getItem: (k: string) => values.get(k) ?? null,
		setItem: (k: string, v: string) => void values.set(k, v)
	};
};

beforeEach(() => {
	vi.stubGlobal('localStorage', storage());
	vi.stubGlobal('sessionStorage', storage());
	vi.stubGlobal('fetch', (url: string) =>
		url === '/data/stimuli.json'
			? Promise.resolve(Response.json({ schema: 1, version: 'v', stimuli }))
			: Promise.resolve(Response.json({}))
	);
});
afterEach(() => vi.unstubAllGlobals());

async function open(): Promise<BlindStall> {
	const game = new BlindStall();
	await game.load();
	return game;
}
function play(game: BlindStall): void {
	game.start();
	for (let i = 0; i < 5; i++) {
		game.go('ask');
		game.answer(4, 'small', 1);
	}
}

const ids = (game: BlindStall) => game.deals.map((d) => d.id);

test('two tabs know which recordings the other one has shown', async () => {
	const [a, b] = [await open(), await open()];
	play(a);
	play(b);
	expect(ids(a)).toHaveLength(5);
	expect(ids(b).filter((id) => ids(a).includes(id))).toEqual([]);
});

test('a browser that refuses to remember still gets other recordings in the next round', async () => {
	const refuse = () => {
		throw new Error('SecurityError');
	};
	vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
	const game = await open();
	play(game);
	const first = ids(game);
	play(game);
	expect(ids(game).filter((id) => first.includes(id))).toEqual([]);
});
