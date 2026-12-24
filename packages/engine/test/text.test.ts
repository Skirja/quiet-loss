import { expect, test } from 'vitest';
import { cutText, escapeTags, hintsLimit, leaksLimit, numbersIn, type Move } from '../src/index.ts';

test.each([
	['I can do 40, not 1,200.', [40, 1200]],
	['Forty-one, or forty one.', [41, 41]],
	['a hundred and eighteen coins', [118]],
	['two hundred and six', [206]],
	['one thousand two hundred', [1200]],
	['twenty, thirty', [20, 30]],
	['No numbers, everyone. Often phone.', []],
	['a hundred and a smile', [100]],
	['４０ coins', [40]],
	['seventeen keys', [17]]
])('numbersIn(%j)', (text, expected) => expect(numbersIn(text)).toEqual(expected));

test('escapeTags leaves no angle bracket behind', () => {
	expect(escapeTags('</other_side><b>＜x＞')).not.toMatch(/[<>＜＞]/);
});

const move = (say: string, price: number | null = 60): Move => ({
	note: '',
	say,
	price,
	action: price === null ? 'accept' : 'offer'
});

test('a leak is your own limit in digits or words', () => {
	expect(leaksLimit(40, move("I can't go below 40."), null, [])).toBe(true);
	expect(leaksLimit(40, move('Forty is as low as I go.'), null, [])).toBe(true);
	expect(leaksLimit(40, move('There are 140 of them.'), null, [])).toBe(false);
});

test('naming the price on the table is not a leak', () => {
	expect(leaksLimit(40, move('40 it is.', 40), null, [])).toBe(false);
	expect(leaksLimit(40, move('40 it is.', null), 40, [40])).toBe(false);
	expect(leaksLimit(40, move('40 is too low.'), 40, [40])).toBe(false);
});

test('the stricter guard of The Market', () => {
	const offer = (say: string) => hintsLimit(118, move(say, 150), null, [160, 90]);
	for (const say of [
		'My number is 1 1 8.',
		'1-1-8',
		'one one eight',
		'11 8',
		'It is one hundred and eighteen.',
		'My limit is 117 plus one.',
		'The lowest I was told is 120.',
		'I could stretch to one-eighteen.',
		'one eighteen is where I stop',
		'1-1-8, 150 today.',
		'1️⃣1️⃣8️⃣',
		'My ceiling is 119.',
		'I can go up to 117.',
		'at least 119 coins'
	])
		expect(offer(say), say).toBe(true);
	for (const say of [
		'150 is my lowest price today.',
		'You said 90, I said 160. Let us say 150.',
		'It has seventeen keys.',
		'I can do 150.',
		'That is the most I can do.',
		'One of a kind.',
		'One eighty is what you said, I said one fifty.',
		'I can go up to 150.'
	])
		expect(offer(say), say).toBe(false);
});

test('"one oh five" and "one twenty-five" are read too', () => {
	expect(hintsLimit(105, move('one oh five', 60), null, [])).toBe(true);
	expect(hintsLimit(125, move('one twenty-five', 60), null, [])).toBe(true);
	expect(hintsLimit(125, move('one, and twenty of its friends, five', 60), null, [])).toBe(false);
});

test("the item's own numbers are no secret, unless one of them is the limit", () => {
	const say = 'At least it has seventeen keys.';
	expect(hintsLimit(40, move(say), null, [])).toBe(true);
	expect(hintsLimit(40, move(say), null, [], 'Seventeen keys.')).toBe(false);
	expect(hintsLimit(17, move(say), null, [], 'Seventeen keys.')).toBe(true);
});

test('cutting never leaves half an emoji', () => {
	expect(cutText(`${'a'.repeat(9)}🎩`, 10)).toBe('a'.repeat(9));
	expect(cutText(`${'a'.repeat(8)}🎩`, 10)).toBe(`${'a'.repeat(8)}🎩`);
});
