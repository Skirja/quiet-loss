import type { Difference, Findings } from '@quiet-loss/lab';
import { expect, test } from 'vitest';
import { cardsFrom, headline } from '../src/lib/lab/story.js';

// FIXTURE differences: only their signs and widths matter here.
const d = (mean: number, half: number, verdict: 'agrees' | 'disagrees' | 'unclear') =>
	({ mean, ci: [mean - half, mean + half], p: 0.01, items: [], verdict }) satisfies Difference & {
		verdict: string;
	};
const quality = {
	negotiations: 288,
	calls: 1,
	networkRetries: 0,
	unreadable: 0,
	firstAnswers: 1,
	returnedModels: [],
	tokens: { in: 0, out: 0, cacheRead: 0, cacheWrite: null },
	listUsd: 0
};
const make = (seller: ReturnType<typeof d>, buyer: ReturnType<typeof d>) =>
	({
		e1: {
			seller,
			buyer,
			planned: 288,
			quality,
			twins: {
				total: 1,
				bothDeals: 1,
				strongBetter: 0,
				same: 0,
				smallBetter: 1,
				meanCoins: 0,
				biggestCoins: 0
			}
		},
		e2: null,
		e4: null
	}) as unknown as Findings;

const up = d(0.2, 0.05, 'agrees');
const down = d(-0.2, 0.05, 'disagrees');
const flat = d(0.01, 0.05, 'disagrees');
const wide = d(0.05, 0.3, 'unclear');

test.each([
	[up, up, 'The stronger agent won', /^Yes\. When selling and when buying, it did better\.$/],
	[
		flat,
		down,
		'The stronger agent did not win',
		/^No\. When buying, it did worse\. When selling, any difference was too small to matter\.$/
	],
	[down, down, 'The stronger agent did not win', /^No\. .*it did worse\.$/],
	[flat, flat, 'The stronger agent made no difference', /^No\./],
	[
		up,
		down,
		'The stronger agent won in one role only',
		/^Only in one role\. When buying, it did worse\. When selling, it did better\.$/
	],
	[wide, wide, 'What we found', /^Unclear\./]
])('the headline follows the data', (seller, buyer, title, answer) => {
	const findings = make(seller, buyer);
	expect(headline(findings)).toBe(title);
	expect(cardsFrom(findings).e1?.answer).toMatch(answer);
});

test('without data there is no headline and no card', () => {
	expect(headline(null)).toBe('What we found');
	expect(cardsFrom(null)).toEqual({ e1: null, e2: null, e4: null });
});
