// What one browser remembers about the experiment, across tabs and lost replies.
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
let reply: () => Promise<Response>;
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
			: url.startsWith('/api/trials')
				? reply()
				: Promise.resolve(Response.json({}))
	);
	reply = () => Promise.resolve(Response.json({ ok: true }));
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

test('two tabs never play the same round, and forget nothing of each other', async () => {
	const [a, b] = [await open(), await open()];
	play(a);
	play(b);
	expect([a.round, b.round]).toEqual([1, 2]);
	expect([await a.share(), await b.share()]).toEqual(['ok', 'ok']);
	expect((await open()).browser).toMatchObject({ rounds: 2, shared: [1, 2], unsure: [] });
	expect(await a.unshare()).toBe(true);
	expect((await open()).browser).toMatchObject({ shared: [], unsure: [] });
});

test('answers whose reply got lost can still be deleted', async () => {
	const game = await open();
	play(game);
	reply = () => Promise.reject(new TypeError('network error'));
	expect(await game.share()).toBe('failed');
	expect((await open()).browser).toMatchObject({ shared: [], unsure: [1] });
	// A clear no means that nothing was stored.
	reply = () => Promise.resolve(new Response('', { status: 429 }));
	expect(await game.share()).toBe('busy');
	expect((await open()).browser.unsure).toEqual([]);
});

test('an answer after a long lunch is still one the database takes', async () => {
	vi.useFakeTimers({ toFake: ['performance'] });
	const game = await open();
	game.start();
	game.go('ask');
	vi.advanceTimersByTime(4 * 3_600_000);
	game.answer(4, 'small', 1);
	vi.useRealTimers();
	expect(game.answers[0]?.ms).toBe(3_600_000);
});
