import { expect, test } from 'vitest';
import { createRng } from '@quiet-loss/engine';
import { bootstrapMean, holm, signFlip, wilson } from '../src/analysis/stats.ts';

test('wilson matches known values', () => {
	expect(wilson(0, 36)[1]).toBeCloseTo(0.0964, 3);
	expect(wilson(10, 20)).toEqual([expect.closeTo(0.2993, 3), expect.closeTo(0.7007, 3)]);
});

test('sign-flip is exact', () => {
	expect(signFlip([1, 1, 1])).toBe(2 / 8);
	expect(signFlip([1, 2, 3, 4])).toBe(2 / 16);
	expect(signFlip([1, -1])).toBe(1);
	expect(signFlip([0, 0, 0])).toBe(1);
});

test('holm keeps the order and never goes down', () => {
	expect(holm([0.01, 0.04])).toEqual([0.02, 0.04]);
	expect(holm([0.04, 0.03])).toEqual([0.06, 0.06]);
});

test('the bootstrap interval holds the true effect in about 95% of made-up studies', () => {
	const rng = createRng('coverage');
	let covered = 0;
	const studies = 600;
	for (let i = 0; i < studies; i++) {
		const items = Array.from({ length: 18 }, () => 0.1 + 0.12 * rng.normal());
		const [low, high] = bootstrapMean(items, `c${i}`, 1000);
		if (low <= 0.1 && high >= 0.1) covered++;
	}
	expect(covered / studies).toBeGreaterThan(0.9);
	expect(covered / studies).toBeLessThan(0.98);
}, 60_000);

test('with no real effect the sign-flip test rarely cries wolf', () => {
	const rng = createRng('null');
	let hits = 0;
	for (let i = 0; i < 300; i++)
		if (signFlip(Array.from({ length: 12 }, () => rng.normal())) < 0.05) hits++;
	expect(hits / 300).toBeLessThan(0.09);
});
