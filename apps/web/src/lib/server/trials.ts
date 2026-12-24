import { createHash } from 'node:crypto';
import { createRng, DEALS_PER_ROUND, MIN_ANSWER_MS } from '@quiet-loss/engine';
import * as v from 'valibot';
import { loadReveal } from './published.js';

export const PEOPLE_NEEDED = 80;
const whole = (min: number, max: number) =>
	v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));

export const TrialsBody = v.strictObject({
	session: v.pipe(v.string(), v.uuid()),
	secret: v.pipe(v.string(), v.regex(/^[a-f0-9]{48}$/)),
	round: whole(1, 20),
	version: v.pipe(v.string(), v.maxLength(40)),
	answers: v.pipe(
		v.array(
			v.strictObject({
				stimulus: v.pipe(v.string(), v.maxLength(40)),
				fairness: whole(1, 7),
				guess: v.picklist(['strong', 'small']),
				confidence: whole(1, 3),
				ms: whole(0, 3_600_000)
			})
		),
		v.length(DEALS_PER_ROUND),
		v.check(
			(list) => new Set(list.map((a) => a.stimulus)).size === list.length,
			'Each recording once'
		)
	)
});

export const hashSecret = (secret: string): string =>
	createHash('sha256').update(secret).digest('hex');

export interface TrialRow {
	session: string;
	stimulus: string;
	fairness: number;
	guess: string;
	ms: number;
}

/** People left after the planned exclusions. */
export async function countUsable(rows: TrialRow[]): Promise<{ people: number }> {
	const people = new Set<string>();
	for (const row of rows)
		if (row.ms >= MIN_ANSWER_MS && (await loadReveal(row.stimulus))) people.add(row.session);
	return { people: people.size };
}

/** The planned E3 analysis (RESEARCH sections 5 and 7), with people as the unit. */
export async function summarize(rows: TrialRow[]) {
	const people = new Map<string, { right: number; n: number; strong: number[]; small: number[] }>();
	let tooFast = 0;
	for (const row of rows) {
		const reveal = await loadReveal(row.stimulus);
		if (!reveal) continue;
		if (row.ms < MIN_ANSWER_MS) {
			tooFast++;
			continue;
		}
		const person = people.get(row.session) ?? { right: 0, n: 0, strong: [], small: [] };
		person.n++;
		if (row.guess === reveal.yours) person.right++;
		person[reveal.yours].push(row.fairness);
		people.set(row.session, person);
	}
	const list = [...people.keys()]
		.sort()
		.map((k) => people.get(k))
		.filter((p) => p !== undefined);
	const accuracy = (sample: typeof list) =>
		sample.reduce((n, p) => n + p.right, 0) / sample.reduce((n, p) => n + p.n, 0);
	const fairness = (sample: typeof list) => {
		const average = (key: 'strong' | 'small') => {
			const all = sample.flatMap((p) => p[key]);
			return all.reduce((a, b) => a + b, 0) / all.length;
		};
		return average('strong') - average('small');
	};
	const interval = (value: (sample: typeof list) => number, seed: string): [number, number] => {
		const rng = createRng(seed);
		const draws = Array.from({ length: 10_000 }, () =>
			value(list.map(() => list[rng.int(list.length)]))
		)
			.filter(Number.isFinite)
			.sort((a, b) => a - b);
		const at = (q: number) => draws[Math.round((draws.length - 1) * q)] ?? NaN;
		return [at(0.025), at(0.975)];
	};
	const right = { value: accuracy(list), ci: interval(accuracy, 'e3-accuracy') };
	const fair = { value: fairness(list), ci: interval(fairness, 'e3-fairness') };
	const inside = ([low, high]: [number, number], min: number, max: number) =>
		low > min && high < max;
	return {
		people: list.length,
		answers: list.reduce((n, p) => n + p.n, 0),
		tooFast,
		accuracy: { ...right, equivalent: inside(right.ci, 0.4, 0.6) },
		fairness: { ...fair, equivalent: inside(fair.ci, -0.5, 0.5) }
	};
}
export type TrialSummary = Awaited<ReturnType<typeof summarize>>;
