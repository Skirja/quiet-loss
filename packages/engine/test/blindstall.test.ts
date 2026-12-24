import { expect, test } from 'vitest';
import {
	createRng,
	pickRound,
	scoreRound,
	twinStory,
	type StimulusRef,
	type TrialAnswer
} from '../src/index.ts';

const all: StimulusRef[] = Array.from({ length: 12 }, (_, i) => i).flatMap((i) =>
	(['seller', 'buyer'] as const).flatMap((side) =>
		[0, 1].map((n) => ({ id: `${i}-${side}-${n}`, item: `item-${i}`, side }))
	)
);

test('five deals, no item twice, roles in turn', () => {
	const starts = new Set<string>();
	for (let i = 0; i < 300; i++) {
		const round = pickRound(all, createRng(`r${i}`));
		expect(round).toHaveLength(5);
		expect(new Set(round.map((s) => s.item)).size).toBe(5);
		for (let j = 1; j < 5; j++) expect(round[j]?.side).not.toBe(round[j - 1]?.side);
		starts.add(round[0]?.side ?? '');
	}
	expect(starts.size).toBe(2);
});

test('a second round prefers recordings not seen before', () => {
	const first = pickRound(all, createRng('a'));
	const seen = new Set(first.map((s) => s.id));
	expect(pickRound(all, createRng('b'), seen).some((s) => seen.has(s.id))).toBe(false);
});

test('too little material gives no round instead of a broken one', () => {
	expect(pickRound(all.slice(0, 4), createRng('a'))).toEqual([]);
});

const answer = (fairness: number, guess: 'strong' | 'small'): TrialAnswer => ({
	stimulus: 's',
	fairness,
	guess,
	confidence: 1,
	ms: 2000
});

test('score', () => {
	const score = scoreRound([
		{ answer: answer(4, 'strong'), truth: { yours: 'small', quietLoss: 9 } },
		{ answer: answer(5, 'small'), truth: { yours: 'small', quietLoss: -4 } },
		{ answer: answer(4, 'strong'), truth: { yours: 'strong', quietLoss: 12 } },
		{ answer: answer(1, 'small'), truth: { yours: 'small', quietLoss: 6 } }
	]);
	expect(score).toEqual({ spotted: 3, of: 4, half: 2, quietDeals: 1, quietCoins: 9, total: 11 });
});

test('twin stories', () => {
	expect(twinStory({ yours: 'small', quietLoss: 1 })).toBe('loss');
	expect(twinStory({ yours: 'small', quietLoss: -1 })).toBe('gain');
	expect(twinStory({ yours: 'strong', quietLoss: 1 })).toBe('saved');
	expect(twinStory({ yours: 'strong', quietLoss: -1 })).toBe('reverse');
	expect(twinStory({ yours: 'strong', quietLoss: 0 })).toBe('same');
});
