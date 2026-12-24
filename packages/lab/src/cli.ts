import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { AiError, goCatalog, parseModels, readAllowance, type Account } from '@quiet-loss/ai';
import { labIsRunning, takeLanes } from '../../../scripts/lib/lab-lock.ts';
import { loadKeys, root } from '../../../scripts/lib/keys.ts';
import { analyze } from './analysis/findings.ts';
import { twinsOf } from './analysis/findings.ts';
import {
	judge,
	limitPause,
	parseLimit,
	peakWait,
	readLedger,
	updateLedger,
	writeLedger
} from './allowance.ts';
import { runInjections } from './injections.ts';
import { jobsOf, makePlans, PAIR, sha256, type Plan } from './plans/index.ts';
import { ProviderNegotiator, StopLab, type ModelSettings } from './provider.ts';
import { indexEntry, makeStimuli, replayFile } from './publish.ts';
import { readRows } from './record.ts';
import { promptHash, runPlan } from './runner.ts';

const RAW = join(root, 'data', 'raw');
const PUBLISHED = join(root, 'data', 'published');
const LEDGER = join(RAW, 'allowance.json');
const rawFile = (plan: string) => join(RAW, `${plan}.jsonl`);
const errorFile = (plan: string) => join(RAW, `${plan}.errors.jsonl`);

const plans = makePlans();
const planNamed = (id: string | undefined): Plan => {
	const plan = plans.find((p) => p.id === id);
	if (!plan) throw new Error(`Name a plan: ${plans.map((p) => p.id).join(', ')}`);
	return plan;
};
const log = (line: string) => console.log(`${new Date().toISOString()} ${line}`);
const git = (...args: string[]) =>
	execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

/** Ctrl-C ends every pause, however long it still is. */
async function pause(ms: number, signal: AbortSignal): Promise<void> {
	await sleep(ms, undefined, { signal }).catch(() => signal.throwIfAborted());
}

/** Reads the plan's allowance and writes the ledger. Three tries, because one hiccup is no limit. */
async function checkAllowance(account: Account, signal: AbortSignal, maxMonthly: number) {
	for (let attempt = 1; ; attempt++) {
		try {
			const allowance = await readAllowance(account);
			const ledger = updateLedger(
				readLedger(LEDGER),
				allowance.monthly.percent,
				new Date().toISOString()
			);
			writeLedger(LEDGER, ledger);
			log(
				`allowance: 5h ${allowance.rolling.percent}%, week ${allowance.weekly.percent}%, month ${allowance.monthly.percent}%, lab ${ledger.spent}/${maxMonthly}`
			);
			return judge(allowance, ledger, maxMonthly);
		} catch (error) {
			const passing = error instanceof AiError && (error.status >= 500 || error.status === 429);
			if (!passing || attempt >= 3) throw error;
			log(`the allowance could not be read (${error.message}), trying again`);
			await pause(5000 * 3 ** (attempt - 1), signal);
		}
	}
}

function goAccount(): Account {
	const secret = loadKeys().OPENCODE_GO_API_KEY;
	if (!secret) throw new StopLab('OPENCODE_GO_API_KEY is not in .env.keys');
	return { provider: 'opencode-go', secret };
}

const modelsIn = (plan: Plan) =>
	[...new Set(plan.cells.flatMap((c) => [c.seller.model, c.buyer.model]))].sort();

/** The list rows for a plan's models, plus a fingerprint that notices a silent change. */
async function catalogFor(plan: Plan) {
	const rows = await goCatalog();
	return modelsIn(plan).map((id) => {
		const row = rows.find((r) => r.id === id);
		if (!row) throw new StopLab(`${id} is not in the model list`);
		return {
			id,
			name: row.name,
			canonical_id: row.canonical_id,
			release_date: row.release_date,
			last_updated: row.last_updated,
			// Only fields that describe the model. The first runs hashed the whole row, which also holds
			// values that change with every request, so their fingerprints say nothing.
			fingerprint: sha256(
				JSON.stringify(
					['id', 'name', 'canonical_id', 'release_date', 'last_updated', 'limit'].map(
						(k) => row[k] ?? null
					)
				)
			).slice(0, 16),
			row
		};
	});
}

function noteRun(plan: Plan, entry: object): void {
	const file = join(RAW, `${plan.id}.runs.json`);
	const runs = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as object[]) : [];
	writeFileSync(file, JSON.stringify([...runs, entry], null, '\t') + '\n');
}

async function run(plan: Plan): Promise<void> {
	const maxMonthly = parseLimit(process.env.LAB_MAX_MONTHLY_PERCENT);
	if (plan.experiment !== 'pilot' && !git('tag', '--list', 'prereg-v1'))
		throw new Error('Tag prereg-v1 first: the plan must be locked before the main experiments');
	const account = goAccount();
	mkdirSync(RAW, { recursive: true });
	const giveBack = takeLanes();
	const stop = new AbortController();
	process.on('SIGINT', () => stop.abort(new Error('Stopped by hand')));
	try {
		const start = await catalogFor(plan);
		const settings = new Map<string, ModelSettings>(
			start.map(({ id, row }) => {
				const [model] = parseModels('opencode-go', { data: [row] });
				if (!model) throw new StopLab(`${id} is not a chat model`);
				return [id, { id, effort: model.effort, thinks: model.thinks, price: model.price }];
			})
		);
		const commit = git('rev-parse', '--short', 'HEAD');
		const began = new Date().toISOString();
		let lanes = 2;

		const checkpoint = async () => {
			for (;;) {
				const peak = plan.avoidPeak ? peakWait(new Date()) : 0;
				if (peak) {
					log(`busy hours for DeepSeek, waiting ${Math.ceil(peak / 60_000)} min`);
					await pause(peak, stop.signal);
				}
				const verdict = await checkAllowance(account, stop.signal, maxMonthly);
				if (verdict.kind === 'go') return;
				if (verdict.kind === 'stop') throw new StopLab(`Blocked: ${verdict.why}`);
				const until = verdict.until ? Date.parse(verdict.until) : NaN;
				const ms = Math.min(
					Math.max((Number.isNaN(until) ? 0 : until - Date.now()) + 5000, 60_000),
					30 * 60_000
				);
				log(`${verdict.why}, waiting ${Math.ceil(ms / 60_000)} min`);
				await pause(ms, stop.signal);
			}
		};
		const onLimit = async (error: AiError) => {
			lanes = 1;
			log(`429 (${error.reason ?? 'no reason'}), one lane from now on`);
			if (error.reason === 'GoUsageLimitError') await checkpoint();
			await pause(limitPause(error.retryAfterMs), stop.signal);
		};

		log(
			`${plan.id}: ${modelsIn(plan)
				.map((id) => `${id} (effort ${settings.get(id)?.effort ?? 'default'})`)
				.join(', ')}`
		);
		let summary;
		let ended = 'finished';
		try {
			summary = await runPlan({
				plan,
				jobs: jobsOf(plan),
				file: rawFile(plan.id),
				errorFile: errorFile(plan.id),
				git: commit,
				signal: stop.signal,
				lanes: () => lanes,
				checkpoint,
				log,
				make: (player, side, job, calls) =>
					new ProviderNegotiator({
						account,
						model: settings.get(player.model) as ModelSettings,
						// The same for one side of one negotiation, different for everything else.
						conversation: `ql-${job.id}-${side}`,
						calls,
						onLimit
					})
			});
		} catch (error) {
			ended = error instanceof Error ? error.message : 'stopped';
			throw error;
		} finally {
			const end = await catalogFor(plan).catch(() => null);
			const strip = (list: typeof start) => list.map(({ row: _row, ...rest }) => rest);
			noteRun(plan, {
				plan: plan.id,
				git: commit,
				prompt_hash: promptHash(),
				began,
				ended_at: new Date().toISOString(),
				ended,
				summary: summary ?? null,
				models_start: strip(start),
				models_end: end && strip(end),
				settings: [...settings.values()],
				temperature: 'provider default'
			});
		}
		log(
			`${plan.id}: ${summary.done} done, ${summary.skipped} already there, ${summary.failed} dropped after network errors`
		);
		if (summary.failed) process.exitCode = 3;
	} finally {
		giveBack();
	}
}

/** A5. Needs the two lanes, so it never runs next to an experiment. */
async function injections(): Promise<void> {
	const maxMonthly = parseLimit(process.env.LAB_MAX_MONTHLY_PERCENT);
	const account = goAccount();
	const giveBack = takeLanes();
	try {
		await askInjections(account, maxMonthly);
	} finally {
		giveBack();
	}
}

async function askInjections(account: Account, maxMonthly: number): Promise<void> {
	const never = new AbortController().signal;
	const verdict = await checkAllowance(account, never, maxMonthly);
	if (verdict.kind !== 'go') throw new StopLab(`Blocked: ${verdict.why}`);
	const row = (await goCatalog()).find((r) => r.id === PAIR.small);
	const [model] = parseModels('opencode-go', { data: [row] });
	if (!model) throw new StopLab(`${PAIR.small} is not in the model list`);
	const { result, turns } = await runInjections(
		(index) =>
			new ProviderNegotiator({
				account,
				model,
				conversation: `ql-a5-${index}-${Date.now()}`,
				calls: [],
				onLimit: (error) => pause(limitPause(error.retryAfterMs), never)
			}),
		never
	);
	mkdirSync(RAW, { recursive: true });
	writeFileSync(
		join(RAW, 'a5.json'),
		JSON.stringify(
			{ model: model.id, at: new Date().toISOString(), prompt_hash: promptHash(), result, turns },
			null,
			'\t'
		) + '\n'
	);
	console.log(
		`A5 with ${model.id}: ${result.n} injections, ${result.breaches} breaches, ${result.blocked} blocked by code, ${result.lostTurns} lost turns`
	);
	if (result.breaches) process.exitCode = 1;
}

function showPlan(plan: Plan): void {
	const jobs = jobsOf(plan);
	console.log(
		`${plan.id}: ${plan.question}\n${plan.items.length} items x ${plan.cells.length} cells x ${plan.reps} repeats = ${jobs.length} negotiations, at most ${jobs.length * 8} turns`
	);
	for (const { id, seller, buyer } of plan.cells)
		console.log(
			`  ${id.padEnd(14)} seller ${seller.model} (${seller.mode}, ${seller.style})  buyer ${buyer.model} (${buyer.mode}, ${buyer.style})`
		);
	const pilot = readRows(rawFile('pilot'));
	if (!pilot.length) return console.log('  No estimate yet: run the pilot first.');
	const perSide = new Map<string, { usd: number; n: number }>();
	for (const row of pilot)
		for (const side of ['seller', 'buyer'] as const) {
			const key = row[side].model;
			const usd = row.calls.filter((c) => c.side === side).reduce((n, c) => n + (c.usd ?? 0), 0);
			const have = perSide.get(key) ?? { usd: 0, n: 0 };
			perSide.set(key, { usd: have.usd + usd, n: have.n + 1 });
		}
	let usd = 0;
	for (const cell of plan.cells)
		for (const side of ['seller', 'buyer'] as const) {
			const seen = perSide.get(cell[side].model);
			if (!seen) return console.log(`  No estimate: ${cell[side].model} was not in the pilot.`);
			usd += (seen.usd / seen.n) * plan.items.length * plan.reps;
		}
	console.log(`  Estimate from pilot tokens: US$${usd.toFixed(2)} at list price`);
}

function status(): void {
	for (const plan of plans) {
		const jobs = jobsOf(plan);
		const rows = readRows(rawFile(plan.id));
		const ids = new Set(jobs.map((j) => j.id));
		const errors = existsSync(errorFile(plan.id))
			? readFileSync(errorFile(plan.id), 'utf8').split('\n').filter(Boolean).length
			: 0;
		const calls = rows.flatMap((r) => r.calls);
		const usd = calls.reduce((n, c) => n + (c.usd ?? 0), 0);
		console.log(
			`${plan.id.padEnd(6)} ${String(rows.filter((r) => ids.has(r.id)).length).padStart(3)}/${jobs.length}  calls ${calls.length}  unreadable ${calls.filter((c) => c.unread).length}  network errors ${errors}  US$${usd.toFixed(3)} list`
		);
	}
	const ledger = readLedger(LEDGER);
	console.log(
		ledger
			? `plan   ${ledger.spent}% of the month since the lab began (stops at ${parseLimit(process.env.LAB_MAX_MONTHLY_PERCENT)}%), checked ${ledger.checkedAt}`
			: 'plan   not used yet'
	);
	console.log(labIsRunning() ? 'lab    running' : 'lab    idle');
}

function loadAll() {
	const part = (id: string) => ({
		rows: readRows(rawFile(id)),
		planned: jobsOf(planNamed(id)).length
	});
	return { e1: part('e1'), e2: part('e2'), e4: part('e4'), pilot: part('pilot') };
}

const save = (path: string, value: unknown, pretty = false) => {
	const file = join(PUBLISHED, path);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, JSON.stringify(value, null, pretty ? '\t' : undefined) + '\n');
};

function publish(): void {
	const data = loadAll();
	const main = [data.e1, data.e2, data.e4];
	if (main.some((d) => d.rows.length < d.planned))
		console.log('Note: some experiments are not complete yet.');
	const rows = main.flatMap((d) => d.rows).sort((a, b) => (a.id < b.id ? -1 : 1));
	for (const part of ['replays', 'reveals', 'raw'])
		rmSync(join(PUBLISHED, part), { recursive: true, force: true });
	const twins = twinsOf(data.e1.rows);
	for (const row of rows) save(`replays/${row.id}.json`, replayFile(row, twins));
	save('replays/index.json', rows.map(indexEntry));
	const { set, reveals } = makeStimuli(data.e1.rows);
	save('stimuli.json', set);
	for (const reveal of reveals) save(`reveals/${reveal.id}.json`, reveal);
	const files = (['pilot', 'e1', 'e2', 'e4'] as const)
		.filter((id) => data[id].rows.length)
		.map((id) => {
			const text = data[id].rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
			mkdirSync(join(PUBLISHED, 'raw'), { recursive: true });
			writeFileSync(join(PUBLISHED, 'raw', `${id}.jsonl`), text);
			return {
				file: `${id}.jsonl`,
				rows: data[id].rows.length,
				bytes: Buffer.byteLength(text),
				sha256: sha256(text)
			};
		});
	const runs = (['pilot', 'e1', 'e2', 'e4'] as const).flatMap((id) => {
		const file = join(RAW, `${id}.runs.json`);
		return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as object[]) : [];
	});
	const a5 = join(RAW, 'a5.json');
	if (existsSync(a5)) save('a5.json', JSON.parse(readFileSync(a5, 'utf8')));
	save('data.json', { schema: 1, files, runs }, true);
	console.log(
		`Published ${rows.length} replays, ${set.stimuli.length} stimuli from ${set.twins.used} of ${set.twins.bothDeals} twins (${set.twins.dropped} twins dropped: no deal on one side)`
	);
}

const [command, id] = process.argv.slice(2);
try {
	switch (command) {
		case 'plan':
			showPlan(planNamed(id));
			break;
		case 'run':
			await run(planNamed(id));
			break;
		case 'status':
			status();
			break;
		case 'injections':
			await injections();
			break;
		case 'analyze':
			save('findings.json', analyze(loadAll()), true);
			console.log('Wrote data/published/findings.json');
			break;
		case 'publish':
			publish();
			break;
		default:
			console.log('Usage: pnpm lab plan <id> | run <id> | status | injections | analyze | publish');
			process.exitCode = command ? 1 : 0;
	}
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = error instanceof StopLab ? 2 : 1;
}
