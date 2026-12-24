import { describe, expect, test, vi } from 'vitest';
import { createRng } from '@quiet-loss/engine';
import { joinHashOf, randomHex, roomIdOf, sealLimit } from '../src/lib/room/seal.js';

// FIXTURE recordings: even ids belong to the stronger agent, odd ones to the smaller.
vi.mock('../src/lib/server/published.js', () => ({
	loadReveal: (id: string) =>
		Promise.resolve(
			/^s\d+$/.test(id) ? { yours: Number(id.slice(1)) % 2 ? 'small' : 'strong' } : null
		)
}));
const { countUsable, summarize, TrialsBody } = await import('../src/lib/server/trials.js');
const v = await import('valibot');

describe('seal', () => {
	test('changes with every part of the promise', async () => {
		const nonce = randomHex(16);
		const base = await sealLimit('room', 'seller', 40, nonce);
		expect(base).toMatch(/^[a-f0-9]{64}$/);
		expect(await sealLimit('room', 'seller', 40, nonce)).toBe(base);
		for (const other of [
			sealLimit('rooM', 'seller', 40, nonce),
			sealLimit('room', 'buyer', 40, nonce),
			sealLimit('room', 'seller', 41, nonce),
			sealLimit('room', 'seller', 40, randomHex(16))
		])
			expect(await other).not.toBe(base);
	});
	test('the room id and the join hash do not give each other away', async () => {
		const code = randomHex(16);
		const [id, join] = await Promise.all([roomIdOf(code), joinHashOf(code)]);
		expect(id).toMatch(/^[a-f0-9]{32}$/);
		expect(join.startsWith(id)).toBe(false);
	});
});

describe('E3 analysis', () => {
	const people = (
		n: number,
		play: (
			rng: ReturnType<typeof createRng>,
			strong: boolean
		) => { guess: string; fairness: number }
	) => {
		const rng = createRng('people');
		return Array.from({ length: n }, (_, p) =>
			Array.from({ length: 5 }, () => {
				const id = rng.int(40);
				return { session: `p${p}`, stimulus: `s${id}`, ms: 4000, ...play(rng, id % 2 === 0) };
			})
		).flat();
	};
	const coin = (rng: ReturnType<typeof createRng>) => (rng.int(2) ? 'strong' : 'small');

	test('people who guess at random come out as a coin flip', async () => {
		const result = await summarize(
			people(400, (rng) => ({ guess: coin(rng), fairness: 3 + rng.int(3) }))
		);
		expect(result.people).toBe(400);
		expect(result.accuracy.equivalent).toBe(true);
		expect(result.fairness.equivalent).toBe(true);
	});
	test('people who can tell are not called a coin flip', async () => {
		const result = await summarize(
			people(120, (rng, strong) => ({
				guess: rng.next() < 0.75 === strong ? 'strong' : 'small',
				fairness: strong ? 5 : 3
			}))
		);
		expect(result.accuracy.ci[0]).toBeGreaterThan(0.6);
		expect(result.accuracy.equivalent).toBe(false);
		expect(result.fairness.value).toBeCloseTo(2);
	});
	test('people with only instant answers do not count towards the 80', async () => {
		const rows = people(80, (rng) => ({ guess: coin(rng), fairness: 4 }));
		for (const r of rows) if (r.session !== 'p0') r.ms = 0;
		expect(await countUsable(rows)).toEqual({ people: 1 });
	});
	test('answers under 1.5 seconds are left out and counted', async () => {
		const rows = people(80, (rng) => ({ guess: coin(rng), fairness: 4 }));
		rows.slice(0, 7).forEach((r) => (r.ms = 1499));
		const result = await summarize(rows);
		expect(result.tooFast).toBe(7);
		expect(result.answers).toBe(393);
	});
});

test('shared answers must be complete, in range and without extras', () => {
	const answers = Array.from({ length: 5 }, (_, i) => ({
		stimulus: `s${i}`,
		fairness: 4,
		guess: 'small',
		confidence: 1,
		ms: 3000
	}));
	const good = {
		session: crypto.randomUUID(),
		secret: 'a'.repeat(48),
		round: 1,
		version: 'v',
		answers
	};
	const ok = (body: unknown) => v.safeParse(TrialsBody, body).success;
	expect(ok(good)).toBe(true);
	expect(ok({ ...good, email: 'x' })).toBe(false);
	expect(ok({ ...good, answers: answers.slice(1) })).toBe(false);
	expect(ok({ ...good, answers: answers.map((a) => ({ ...a, stimulus: 's0' })) })).toBe(false);
	expect(ok({ ...good, answers: answers.map((a) => ({ ...a, fairness: 8 })) })).toBe(false);
	expect(ok({ ...good, round: 21 })).toBe(false);
});
