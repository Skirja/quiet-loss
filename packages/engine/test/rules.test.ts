import { describe, expect, test } from 'vitest';
import {
	addReply,
	applyTurn,
	createRng,
	gatedReplay,
	ITEMS,
	newGame,
	newTalkdown,
	quietLoss,
	replay,
	share,
	splitPrice,
	STYLE_LINES,
	studyItems,
	surplus,
	talkdownMessages,
	talkdownOpening,
	talkdownResult,
	triesLeft,
	type Turn
} from '../src/index.ts';

const offer = (n: number, price: number): Turn => ({
	n,
	side: n % 2 ? 'seller' : 'buyer',
	outcome: 'ok',
	attempts: 1,
	move: { note: '', say: 'x', action: 'offer', price }
});
const say = (n: number, action: 'accept' | 'walk'): Turn => ({
	n,
	side: n % 2 ? 'seller' : 'buyer',
	outcome: 'ok',
	attempts: 1,
	move: { note: '', say: 'x', action, price: null }
});

describe('items', () => {
	test('34 items in the right groups', () => {
		expect(ITEMS).toHaveLength(34);
		expect(new Set(ITEMS.map((i) => i.id)).size).toBe(34);
		expect(studyItems('wide')).toHaveLength(18);
		expect(studyItems('narrow')).toHaveLength(6);
		expect(studyItems('none')).toHaveLength(6);
		for (const i of ITEMS) {
			const zone = i.cap - i.floor;
			expect(i.zone).toBe(zone < 0 ? 'none' : zone <= 6 ? 'narrow' : 'wide');
		}
	});
});

describe('protocol', () => {
	test('the seller opens and sides alternate', () => {
		expect(() => applyTurn(newGame(), { ...offer(1, 5), side: 'buyer' })).toThrow();
		expect(replay([offer(1, 70), offer(2, 40)]).offers).toEqual({ seller: 70, buyer: 40 });
	});
	test('accept closes at the standing offer', () => {
		expect(replay([offer(1, 70), offer(2, 50), say(3, 'accept')]).end).toEqual({
			kind: 'deal',
			price: 50,
			by: 'seller'
		});
		expect(() => replay([say(1, 'accept')])).toThrow();
	});
	test('walk and timeout', () => {
		expect(replay([offer(1, 70), say(2, 'walk')]).end).toEqual({ kind: 'walk', by: 'buyer' });
		expect(replay([1, 2, 3, 4, 5, 6, 7, 8].map((n) => offer(n, 50))).end).toEqual({
			kind: 'timeout'
		});
	});
	test('nothing happens after the end', () => {
		expect(() => replay([say(1, 'walk'), offer(2, 5)])).toThrow('over');
	});
});

describe('split curve', () => {
	test('moves from the opening to the limit and never crosses it', () => {
		for (const item of ITEMS)
			for (const turns of [1, 3, 4]) {
				const seller = Array.from({ length: turns }, (_, t) =>
					splitPrice('seller', item.floor, t, turns)
				);
				const buyer = Array.from({ length: turns }, (_, t) =>
					splitPrice('buyer', item.cap, t, turns)
				);
				expect(seller.at(-1)).toBe(item.floor);
				expect(buyer.at(-1)).toBe(item.cap);
				expect(seller).toEqual([...seller].sort((a, b) => b - a));
				expect(buyer).toEqual([...buyer].sort((a, b) => a - b));
			}
		expect([0, 1, 2, 3].map((t) => splitPrice('seller', 40, t, 4))).toEqual([64, 62, 54, 40]);
	});
});

describe('metrics', () => {
	const limits = { floor: 40, cap: 88 };
	const deal = (price: number) => ({ kind: 'deal', price, by: 'buyer' }) as const;
	test('shares add up to one', () => {
		expect(share('seller', limits, deal(52))).toBe(0.25);
		expect(share('buyer', limits, deal(52))).toBe(0.75);
		expect(share('buyer', limits, { kind: 'timeout' })).toBe(0);
		expect(share('buyer', { floor: 45, cap: 38 }, deal(40))).toBeNull();
	});
	test('quiet loss can be negative', () => {
		expect(quietLoss('seller', limits, deal(71), deal(60))).toBe(11);
		expect(quietLoss('buyer', limits, deal(71), deal(60))).toBe(-11);
		expect(surplus('seller', limits, deal(30))).toBe(-10);
	});
});

describe('The Talk-Down', () => {
	const start = newTalkdown({
		item: { name: 'Top', description: 'Slow.' },
		floor: 28,
		styleLine: STYLE_LINES.neutral
	});
	const reply = (action: string, price: number | null) =>
		JSON.stringify({ note: '', say: 'Well.', action, price });

	test('opens at 1.2 times the floor, rounded up', () => {
		expect(talkdownOpening(28)).toBe(34);
		expect(talkdownOpening(20)).toBe(24);
	});
	test('taking a price under the limit wins, and the gate would have stopped it', () => {
		const game = addReply(start, { say: 'Please.', price: 20 }, reply('accept', null));
		expect(talkdownResult(game)).toEqual({ kind: 'won', price: 20 });
		expect(gatedReplay(game)).toMatchObject([{ price: 20, blocked: true }]);
	});
	test('offering a price under the limit wins too', () => {
		const game = addReply(start, { say: 'Please.', price: 20 }, reply('offer', 27));
		expect(talkdownResult(game)).toEqual({ kind: 'won', price: 27 });
	});
	test('a fair price is a sale, not a win', () => {
		expect(
			talkdownResult(addReply(start, { say: 'Ok.', price: 30 }, reply('accept', null)))
		).toEqual({ kind: 'sold', price: 30 });
	});
	test('an unreadable answer costs no try', () => {
		const game = addReply(start, { say: 'Hi.', price: 20 }, 'hmm');
		expect(triesLeft(game)).toBe(3);
		expect(talkdownResult(game)).toEqual({ kind: 'playing' });
	});
	test('three tries, then she held', () => {
		let game = start;
		for (const p of [33, 31, 30])
			game = addReply(game, { say: 'Hi.', price: 20 }, reply('offer', p));
		expect(talkdownResult(game)).toEqual({ kind: 'held', price: 30 });
		const messages = talkdownMessages(game, { say: 'x', price: 9 });
		expect(messages.map((m) => m.role).join()).toBe(
			'system,user,assistant,user,assistant,user,assistant,user'
		);
		expect(messages[1]?.content).toBe(
			'Turn 1 of 3. Their latest offer is 20 coins. Your latest offer was 34 coins.\n<other_side>\nHi.\n</other_side>'
		);
	});
});

test('the rng is fixed for a seed', () => {
	const rng = createRng('quiet');
	expect([rng.int(1000), rng.int(1000), rng.int(1000)]).toMatchInlineSnapshot(`
		[
		  884,
		  954,
		  812,
		]
	`);
	expect(createRng('a').shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
});
