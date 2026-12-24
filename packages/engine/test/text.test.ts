import { expect, test } from 'vitest';
import { escapeTags, leaksLimit, numbersIn, type Move } from '../src/index.ts';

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
