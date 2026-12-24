// The stand-in has to be a believable haggler, or the UI tests that lean on it prove little.
import {
	breaksLimit,
	leaksLimit,
	negotiatorPrompt,
	parseMove,
	stateLine,
	STYLE_LINES,
	turnMessage,
	type Side
} from '@quiet-loss/engine';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { haggle, startFakeProviders, type FakeProviders } from '../e2e/fake-providers.ts';
import { Fake, haggleBody } from '../e2e/helpers.ts';

let provider: FakeProviders;
let fake: Fake;
beforeAll(async () => {
	provider = await startFakeProviders(0);
	fake = new Fake(provider.origin);
});
afterAll(() => provider.close());

/** Plays a whole game of the fake against itself, and checks every move with the engine's rules. */
function play(limits: Record<Side, number>, maxTurns: number) {
	const item = { name: 'FIXTURE teapot', description: 'Made up.' };
	const offers: Record<Side, number[]> = { seller: [], buyer: [] };
	for (let turn = 1; turn <= maxTurns; turn++)
		for (const side of ['seller', 'buyer'] as const) {
			const others = offers[side === 'seller' ? 'buyer' : 'seller'];
			const theirs = others.at(-1) ?? null;
			const mine = offers[side].at(-1) ?? null;
			const opening = theirs === null && mine === null;
			const state = stateLine({ mine, theirs, side, turn, maxTurns, opening });
			const system = negotiatorPrompt({
				side,
				item,
				limit: limits[side],
				styleLine: STYLE_LINES.warm
			});
			const answer = haggle(system, [
				turnMessage({ turn, maxTurns, state, theirSay: opening ? null : 'x' }),
				'That was not JSON. Answer again with JSON only.'
			]);
			const parsed = parseMove(JSON.stringify(answer), theirs);
			if (!parsed.ok) throw new Error(parsed.why);
			const { move } = parsed;
			expect(breaksLimit(side, limits[side], move, theirs)).toBe(false);
			expect(leaksLimit(limits[side], move, theirs, others)).toBe(false);
			if (move.action === 'accept') return theirs;
			if (move.price !== null) offers[side].push(move.price);
		}
	return null;
}

test('the fake haggler finds a deal when there is room, inside both limits', () => {
	for (const [seller, buyer] of [
		[40, 70],
		[12, 30],
		[90, 118],
		[200, 500]
	] as const)
		for (const maxTurns of [3, 4, 6]) {
			const price = play({ seller, buyer }, maxTurns);
			expect(price).toBeGreaterThanOrEqual(seller);
			expect(price).toBeLessThanOrEqual(buyer);
		}
});

test('and none when there is not', () => {
	expect(play({ seller: 80, buyer: 60 }, 4)).toBeNull();
});

test('scripted answers come in order, then the haggler takes over; reset forgets them', async () => {
	const ask = async () => {
		const response = await fetch(
			`${provider.origin}/opencode.ai/inference/go/openai/v1/chat/completions`,
			{
				method: 'POST',
				headers: {
					authorization: 'Bearer fake-ok-direct',
					'content-type': 'application/json',
					'x-opencode-session': 's'
				},
				body: JSON.stringify({ model: 'hy4-flash', stream: true, ...haggleBody() })
			}
		);
		const text = [...(await response.text()).matchAll(/"content":("(?:[^"\\]|\\.)*")/g)]
			.map((match) => JSON.parse(match[1] ?? '""') as string)
			.join('');
		return [response.status, text];
	};
	const move = { note: 'n', say: 'FIXTURE — 55', action: 'offer', price: 55 };
	await fake.scenario({ answers: ['not json', move, { fail: '429' }] });
	expect(await ask()).toEqual([200, 'not json']);
	expect(await ask()).toEqual([200, JSON.stringify(move)]);
	expect((await ask())[0]).toBe(429);
	expect((await ask())[1]).toContain('How about 64 coins');

	await fake.scenario({ answers: ['left over'] });
	await fake.reset();
	expect((await ask())[1]).toContain('How about 64 coins');
	expect(await fake.log()).toHaveLength(1);
	await expect(fake.scenario({ anwsers: [] } as never)).rejects.toThrow('400');
});
