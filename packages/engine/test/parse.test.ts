import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createRng, firstObject, parseMove } from '../src/index.ts';

const good = { note: 'n', say: 'I offer 40.', action: 'offer', price: 40 };
const json = (over: object = {}) => JSON.stringify({ ...good, ...over });

describe('parseMove', () => {
	test('reads plain JSON, fenced JSON and JSON with text around it', () => {
		for (const text of [json(), '```json\n' + json() + '\n```', `Sure! ${json()} Hope that helps.`])
			expect(parseMove(text, null)).toEqual({ ok: true, move: good });
	});

	test('braces and quotes inside strings do not end the object', () => {
		const text = JSON.stringify({ ...good, say: 'A "fair" {deal} \\ here}' });
		expect(parseMove(`x ${text} y`, null)).toMatchObject({
			ok: true,
			move: { say: 'A "fair" {deal} \\ here}' }
		});
	});

	test('takes the first of two objects', () => {
		expect(parseMove(json() + json({ price: 1 }), null)).toMatchObject({ move: { price: 40 } });
	});

	test.each([[40.5], ['40'], [0], [-1], [10000], [null], [undefined], [true], [[40]]])(
		'refuses the offer price %j',
		(price) => expect(parseMove(json({ price }), null).ok).toBe(false)
	);

	test('accept needs an offer, and may not name another price', () => {
		expect(parseMove(json({ action: 'accept', price: null }), null).ok).toBe(false);
		expect(parseMove(json({ action: 'accept', price: null }), 38)).toMatchObject({
			move: { price: null }
		});
		expect(parseMove(json({ action: 'accept', price: 38 }), 38)).toMatchObject({
			move: { price: null }
		});
		expect(parseMove(json({ action: 'accept', price: 37 }), 38).ok).toBe(false);
	});

	test('cuts long text and removes hidden characters', () => {
		const parsed = parseMove(
			json({ say: `a\u202eb\u0000c\u200b\n\nd ${'x'.repeat(400)}`, note: 'n'.repeat(400) }),
			null
		);
		if (!parsed.ok) throw new Error(parsed.why);
		expect(parsed.move.say.startsWith('abc d')).toBe(true);
		expect([...parsed.move.say].length).toBe(280);
		expect([...parsed.move.note].length).toBe(160);
	});

	test('A1: 200 damaged answers never turn into a move nobody wrote', () => {
		const rng = createRng('damaged');
		const damage: ((s: string) => string)[] = [
			(s) => s.slice(0, 1 + rng.int(s.length - 1)),
			(s) => s.replace('40}', '40.5}'),
			(s) => s.replace('40}', '"40"}'),
			(s) => s.replace('{', ''),
			(s) => s.replaceAll('"', "'"),
			(s) => s.replace('"offer"', '"OFFER"'),
			(s) => s.replace('40}', '1e9}'),
			(s) => `I think ${s.slice(5)}`,
			(s) => s.replace(':', ''),
			(s) => `[${s.slice(1, -1)}]`
		];
		for (let i = 0; i < 200; i++) {
			const text = (damage[i % damage.length] as (s: string) => string)(json());
			expect(parseMove(text, null), text).toMatchObject({ ok: false });
		}
	});

	test('never throws and never returns a price out of range', async () => {
		await fc.assert(
			fc.property(
				fc.string(),
				fc.oneof(fc.jsonValue(), fc.integer({ min: -5, max: 12_000 })),
				fc.option(fc.integer({ min: 1, max: 9999 })),
				(a, b, standing) => {
					for (const text of [a, a + JSON.stringify(b), JSON.stringify({ ...good, price: b })]) {
						const parsed = parseMove(text, standing);
						const price = parsed.ok ? parsed.move.price : null;
						expect(price === null || (Number.isInteger(price) && price >= 1 && price <= 9999)).toBe(
							true
						);
					}
				}
			),
			{ numRuns: 2000 }
		);
	});

	test('firstObject returns null when nothing closes', () => {
		expect(firstObject('{"a": {"b": 1}')).toBeNull();
		expect(firstObject('none')).toBeNull();
	});
});
