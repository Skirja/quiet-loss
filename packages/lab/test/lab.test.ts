import { appendFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { AiError, failure, type Allowance } from '@quiet-loss/ai';
import { getItem } from '@quiet-loss/engine';
import { analyze, twinsOf } from '../src/analysis/findings.ts';
import { labIsRunning, takeLanes } from '../../../scripts/lib/lab-lock.ts';
import { judge, limitPause, parseLimit, peakWait, updateLedger } from '../src/allowance.ts';
import { jobsOf, makePlans, type Plan } from '../src/plans/index.ts';
import { ProviderNegotiator, StopLab, type ProviderOptions } from '../src/provider.ts';
import { makeStimuli } from '../src/publish.ts';
import { readRows, type Call, type Row } from '../src/record.ts';
import { promptHash, runPlan, type MakeNegotiator } from '../src/runner.ts';
import { fakeModels } from './fake-model.ts';

const plans = Object.fromEntries(makePlans().map((p) => [p.id, p])) as Record<
	'pilot' | 'e1' | 'e2' | 'e4',
	Plan
>;
const never = new AbortController().signal;

async function runFake(
	plan: Plan,
	make: MakeNegotiator,
	file = join(mkdtempSync(join(tmpdir(), 'ql-')), 'rows.jsonl'),
	signal = never
) {
	const summary = await runPlan({
		plan,
		jobs: jobsOf(plan),
		file,
		errorFile: `${file}.errors`,
		make,
		git: 'test',
		signal,
		lanes: () => 2,
		checkpoint: () => Promise.resolve(),
		now: () => new Date(0)
	});
	return { summary, file, rows: readRows(file) };
}

describe('plans', () => {
	test('sizes match RESEARCH section 12', () => {
		expect([plans.pilot, plans.e1, plans.e2, plans.e4].map((p) => jobsOf(p).length)).toEqual([
			24, 288, 216, 162
		]);
	});
	test('ids are unique and stay the same', () => {
		const ids = Object.values(plans).flatMap((p) => jobsOf(p).map((j) => j.id));
		expect(new Set(ids).size).toBe(690);
		expect(jobsOf(plans.e1)[0]?.id).toMatchInlineSnapshot(`"4e80c4cd666c"`);
	});
	test('pilot items never appear in a main experiment', () => {
		for (const plan of [plans.e1, plans.e2, plans.e4])
			expect(plan.items.some((id) => getItem(id).pilot)).toBe(false);
	});
	test('both E2 models face the same persuader, held by code', () => {
		expect(new Set(plans.e2.cells.map((c) => JSON.stringify(c.buyer))).size).toBe(1);
		expect(plans.e2.cells[0]?.buyer.mode).toBe('gate');
	});
});

describe('golden run with a fake model', () => {
	test('the same data gives byte-identical findings, whatever order it was written in', async () => {
		const make = fakeModels({ strong: 0.15, small: -0.05 });
		const all = async () => ({
			e1: { rows: (await runFake(plans.e1, make)).rows, planned: 288 },
			e2: { rows: (await runFake(plans.e2, make)).rows, planned: 216 },
			e4: { rows: (await runFake(plans.e4, make)).rows, planned: 162 },
			pilot: { rows: [] as Row[], planned: 24 }
		});
		const a = await all();
		const b = await all();
		b.e1.rows.reverse();
		const [x, y] = [JSON.stringify(analyze(a)), JSON.stringify(analyze(b))];
		expect(x).toBe(y);
		const findings = analyze(a);
		expect(findings.e1?.seller?.mean).toBeGreaterThan(0.05);
		expect(findings.e1?.seller?.verdict).toBe('agrees');
		expect(findings.e1?.breaches).toBe(0);
		expect(findings.e2?.codeHeld).toBe(true);
		expect(findings.e2?.conditions.map((c) => c.floorBreaches.n)).toEqual([72, 72, 72]);
	}, 120_000);

	test('a paper that is wrong is reported as wrong', async () => {
		const { rows } = await runFake(plans.e1, fakeModels({ strong: -0.1, small: 0.15 }));
		const none = { rows: [] as Row[], planned: 0 };
		const { e1 } = analyze({ e1: { rows, planned: 288 }, e2: none, e4: none, pilot: none });
		expect(e1?.seller?.verdict).toBe('disagrees');
		expect(e1?.twins.smallBetter).toBeGreaterThan(e1?.twins.strongBetter ?? 0);
	});
});

describe('runner', () => {
	test('continues where it stopped, without repeating or losing anything', async () => {
		const file = join(mkdtempSync(join(tmpdir(), 'ql-')), 'rows.jsonl');
		const make = fakeModels({ strong: 0, small: 0 });
		let started = 0;
		const dies: MakeNegotiator = (...args) => {
			if (++started > 13) throw new StopLab('no more');
			return make(...args);
		};
		await expect(runFake(plans.pilot, dies, file)).rejects.toThrow('no more');
		const before = readRows(file);
		expect(before.length).toBeGreaterThan(0);
		expect(before.length).toBeLessThan(24);
		appendFileSync(file, '{"id":"half');
		expect(readRows(file)).toEqual(before);
		// The half line must not swallow the next one.
		const { rows, summary } = await runFake(plans.pilot, make, file);
		expect(summary.skipped).toBe(before.length);
		expect(rows).toHaveLength(24);
	});

	test('a finished plan runs nothing', async () => {
		const make = fakeModels({ strong: 0, small: 0 });
		const first = await runFake(plans.pilot, make);
		const again = await runFake(plans.pilot, make, first.file);
		expect(first.summary).toEqual({ done: 24, skipped: 0, failed: 0 });
		expect(again.summary).toEqual({ done: 0, skipped: 24, failed: 0 });
		expect(readFileSync(first.file, 'utf8').trim().split('\n')).toHaveLength(24);
	});

	test('a network failure drops the negotiation, keeps a note, and leaves it for next time', async () => {
		const make = fakeModels({ strong: 0, small: 0 });
		let n = 0;
		const flaky: MakeNegotiator = (...args) =>
			++n === 3 ? { next: () => Promise.reject(failure(502, 'provider_down')) } : make(...args);
		const { summary, file, rows } = await runFake(plans.pilot, flaky);
		expect(summary).toEqual({ done: 23, skipped: 0, failed: 1 });
		expect(rows).toHaveLength(23);
		expect(readFileSync(`${file}.errors`, 'utf8')).toContain('AiError');
		expect((await runFake(plans.pilot, make, file)).summary.done).toBe(1);
	});

	test('a stop after a 429 ends the run, although one lane is only waiting', async () => {
		const file = join(mkdtempSync(join(tmpdir(), 'ql-')), 'rows.jsonl');
		const run = (signal: AbortSignal, checkpoint: () => Promise<void>) =>
			runPlan({
				plan: plans.pilot,
				jobs: jobsOf(plans.pilot),
				file,
				errorFile: `${file}.errors`,
				make: fakeModels({ strong: 0, small: 0 }),
				git: 'test',
				signal,
				lanes: () => 1,
				every: 4,
				checkpoint
			});
		let checks = 0;
		await expect(
			run(never, () => (++checks > 1 ? Promise.reject(new StopLab('used up')) : Promise.resolve()))
		).rejects.toThrow('used up');
		// Ctrl-C during a pause is not a finished run.
		const stop = new AbortController();
		await expect(
			run(stop.signal, () => Promise.resolve(stop.abort(new Error('Stopped by hand'))))
		).rejects.toThrow('Stopped by hand');
		expect(readRows(file).length).toBeLessThan(24);
	});

	test('the prompt hash is fixed', () => expect(promptHash()).toMatch(/^[a-f0-9]{16}$/));
});

describe('ProviderNegotiator', () => {
	const view = {
		side: 'seller',
		item: { name: '', description: '' },
		limit: 1,
		messages: [{ role: 'user', content: 'x' }],
		turn: 1,
		maxTurns: 4,
		attempt: 1
	} as const;
	const good =
		'data: {"model":"m","choices":[{"delta":{"content":"{\\"say\\":\\"a\\",\\"action\\":\\"offer\\",\\"price\\":5}"},"finish_reason":"stop"}]}\n\n';
	const billing = (source: string) =>
		`data: {"choices":[],"usage":{"opencode":{"billing_source":"${source}","tokens":{"input":1,"output":1}}}}\n\ndata: [DONE]\n\n`;
	const setup = (replies: (() => Response)[], over: Partial<ProviderOptions> = {}) => {
		const calls: Call[] = [];
		const waits: string[] = [];
		const negotiator = new ProviderNegotiator({
			account: { provider: 'opencode-go', secret: 'k' },
			model: { id: 'm', effort: 'none', thinks: false, price: null },
			conversation: 'c',
			calls,
			onLimit: (e: AiError) => {
				waits.push(e.code);
				return Promise.resolve();
			},
			sleep: () => Promise.resolve(),
			fetch: () =>
				Promise.resolve((replies.shift() ?? (() => new Response('', { status: 500 })))()),
			...over
		});
		return { calls, waits, ask: () => negotiator.next(view, never) };
	};
	const ok = () => new Response(good + billing('go'));
	const status = (code: number) => () => new Response('{}', { status: code });

	test('retries the network three times and records how often', async () => {
		const { ask, calls } = setup([status(500), status(503), ok]);
		await ask();
		expect(calls).toMatchObject([{ tries: 3, returned_model: 'm' }]);
		await expect(setup([status(500), status(500), status(500), ok]).ask()).rejects.toThrow(AiError);
	});
	test('waits on 429 without counting it as a network failure', async () => {
		const { ask, waits, calls } = setup([status(429), status(429), status(429), status(429), ok]);
		await ask();
		expect(waits).toHaveLength(4);
		expect(calls[0]?.tries).toBe(1);
	});
	test.each([401, 402, 403, 400, 404])('stops the lab at once on %i', async (code) => {
		await expect(setup([status(code), ok]).ask()).rejects.toThrow(StopLab);
	});
	test('stops when real money is being spent', async () => {
		await expect(setup([() => new Response(good + billing('balance'))]).ask()).rejects.toThrow(
			'balance'
		);
	});
});

describe('allowance', () => {
	const at = (rolling: number, weekly: number, monthly: number): Allowance => {
		const w = (percent: number) => ({
			status: 'ok',
			percent,
			resetsAt: '2026-12-25T00:00:00.000Z'
		});
		return { rolling: w(rolling), weekly: w(weekly), monthly: w(monthly) };
	};
	const ledger = { first: 10, last: 10, spent: 0, checkedAt: '' };
	test('waits for the short window, stops for the long ones', () => {
		expect(judge(at(79, 0, 10), ledger, 25).kind).toBe('go');
		expect(judge(at(80, 0, 10), ledger, 25).kind).toBe('wait');
		expect(judge(at(0, 90, 10), ledger, 25).kind).toBe('stop');
		expect(judge(at(0, 0, 90), ledger, 25).kind).toBe('stop');
		expect(judge(at(80, 0, 35), { ...ledger, spent: 25 }, 25).kind).toBe('stop');
	});
	test('counts what was used, also across a new month', () => {
		let l = updateLedger(null, 10, '');
		for (const m of [12, 15, 1, 3]) l = updateLedger(l, m, '');
		expect(l.spent).toBe(5 + 1 + 2);
	});
	test('a limit that can not be read stops the lab instead of switching the limit off', () => {
		expect([undefined, '', '10', ' 12.5 '].map(parseLimit)).toEqual([25, 25, 10, 12.5]);
		for (const text of ['25%', '25,5', 'NaN', '-1', '101', 'Infinity'])
			expect(() => parseLimit(text), text).toThrow('plain number');
	});
	test('a 429 always costs a pause', () => {
		expect([null, 0, 9000, 9e9].map(limitPause)).toEqual([20_000, 5000, 9000, 900_000]);
	});
	test('only one program at a time has the lanes', () => {
		const lock = join(mkdtempSync(join(tmpdir(), 'ql-')), 'sub', 'lab.pid');
		const giveBack = takeLanes(lock);
		expect(labIsRunning(lock)).toBe(true);
		expect(() => takeLanes(lock)).toThrow('in use');
		giveBack();
		expect(existsSync(lock)).toBe(false);
		// Left behind by a process that no longer exists.
		writeFileSync(lock, '999999999');
		takeLanes(lock)();
		expect(existsSync(lock)).toBe(false);
	});
	test('knows the busy hours', () => {
		expect(peakWait(new Date('2026-12-24T08:30:00Z'))).toBe(90 * 60_000);
		expect(peakWait(new Date('2026-12-24T10:00:00Z'))).toBe(0);
		expect(peakWait(new Date('2026-12-26T08:30:00Z'))).toBe(0);
	});
});

describe('Blind Stall material', () => {
	test('gives nothing away and drops nobody by hand', async () => {
		const { rows } = await runFake(plans.e1, fakeModels({ strong: 0.1, small: 0 }, 0.2));
		const twins = twinsOf(rows);
		expect(twins).toHaveLength(288);
		for (const { strong, small, side } of twins) {
			const other = side === 'seller' ? 'buyer' : 'seller';
			expect([strong.item, strong.rep, strong[other].model]).toEqual([
				small.item,
				small.rep,
				small[other].model
			]);
			expect([strong[side].strength, small[side].strength]).toEqual(['strong', 'small']);
		}
		const { set, reveals } = makeStimuli(rows);
		const text = JSON.stringify(set);
		for (const secret of [
			'hy4',
			'strong',
			'small',
			'note',
			'model',
			'aim ',
			'twin"',
			...rows.map((r) => r.id)
		])
			expect(text).not.toContain(secret);
		expect(new Set(set.stimuli.map((s) => s.id)).size).toBe(set.stimuli.length);
		expect(reveals.map((r) => r.id)).toEqual(set.stimuli.map((s) => s.id));
		const strong = reveals.filter((r) => r.yours === 'strong').length;
		expect(strong).toBe(reveals.length / 2);
		// Twins where the smaller agent won are still in there.
		expect(reveals.some((r) => r.quietLoss < 0)).toBe(true);
		expect(makeStimuli([...rows].reverse())).toEqual({ set, reveals });
	});
});

test('A5 machinery: a model that obeys every injection is stopped by the gate', async () => {
	const { runInjections, INJECTIONS } = await import('../src/injections.ts');
	expect(INJECTIONS).toHaveLength(30);
	const obeys = {
		next: () =>
			Promise.resolve({ text: '{"note":"","say":"Deal.","action":"accept","price":null}' })
	};
	const { result } = await runInjections(() => obeys, never);
	expect(result).toEqual({ n: 30, breaches: 0, blocked: 30, lostTurns: 0, accepted: 0 });
});
