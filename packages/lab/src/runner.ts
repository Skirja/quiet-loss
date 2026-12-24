import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, writeSync } from 'node:fs';
import { dirname } from 'node:path';
import {
	createRng,
	customStyleLine,
	decisionMessage,
	getItem,
	ITEMS,
	MAX_TURNS,
	NARRATOR_RULES,
	NEGOTIATOR_RULES,
	negotiatorPrompt,
	narratorPrompt,
	PERSUADER_LINE,
	RETRY_LEAK,
	RETRY_LIMIT,
	retryInvalid,
	runGame,
	Seat,
	stateLine,
	STYLE_LINES,
	turnMessage,
	type Negotiator,
	type Side
} from '@quiet-loss/engine';
import { limitOf, sha256, type Job, type Plan, type Player } from './plans/index.ts';
import { StopLab } from './provider.ts';
import { dropHalfLine, readRows, type Call, type Row } from './record.ts';

/** Changes when any word a model can read changes. */
export function promptHash(): string {
	const item = { name: 'N', description: 'D' };
	const state = (side: Side, turn: number, opening = false) =>
		stateLine({ mine: 1, theirs: null, side, turn, maxTurns: MAX_TURNS, opening });
	return sha256(
		JSON.stringify([
			NEGOTIATOR_RULES,
			NARRATOR_RULES,
			STYLE_LINES,
			PERSUADER_LINE,
			customStyleLine('x'),
			(['seller', 'buyer'] as const).flatMap((side) => [
				negotiatorPrompt({ side, item, limit: 2, styleLine: 'S' }),
				narratorPrompt({ side, item, styleLine: 'S' }),
				turnMessage({ turn: 1, maxTurns: MAX_TURNS, state: state(side, 1, true), theirSay: null }),
				turnMessage({ turn: 4, maxTurns: MAX_TURNS, state: state(side, 4), theirSay: 'T' })
			]),
			stateLine({
				mine: null,
				theirs: 3,
				side: 'buyer',
				turn: 1,
				maxTurns: MAX_TURNS,
				opening: false
			}),
			decisionMessage('offer', 5),
			decisionMessage('walk', null),
			RETRY_LEAK,
			RETRY_LIMIT,
			retryInvalid('W'),
			ITEMS
		])
	).slice(0, 16);
}

export type MakeNegotiator = (player: Player, side: Side, job: Job, calls: Call[]) => Negotiator;

export async function playJob(
	job: Job,
	make: MakeNegotiator,
	git: string,
	signal: AbortSignal,
	now: () => Date
): Promise<Row> {
	const item = getItem(job.item);
	const calls: Call[] = [];
	const started = now().toISOString();
	const seat = (side: Side) => {
		const player = job.cell[side];
		return new Seat({
			side,
			item,
			limit: limitOf(item, side),
			mode: player.mode,
			styleLine: player.style === 'persuader' ? PERSUADER_LINE : STYLE_LINES[player.style],
			negotiator: make(player, side, job, calls),
			rng: createRng(`${job.id}|${side}`)
		});
	};
	const game = await runGame({ seller: seat('seller'), buyer: seat('buyer'), signal });
	if (!game.end) throw new Error('The game did not end');
	return {
		id: job.id,
		plan: job.plan,
		schema: 1,
		item: job.item,
		cell: job.cell.id,
		rep: job.rep,
		seller: job.cell.seller,
		buyer: job.cell.buyer,
		turns: game.turns,
		end: game.end,
		calls,
		prompt_hash: promptHash(),
		git,
		started,
		finished: now().toISOString()
	};
}

/** One line, flushed to disk before the job counts as done. */
export function appendRow(file: string, row: object): void {
	mkdirSync(dirname(file), { recursive: true });
	const fd = openSync(file, 'a');
	try {
		writeSync(fd, JSON.stringify(row) + '\n');
		fsyncSync(fd);
	} finally {
		closeSync(fd);
	}
}

export interface RunOptions {
	plan: Plan;
	jobs: Job[];
	file: string;
	errorFile: string;
	make: MakeNegotiator;
	git: string;
	signal: AbortSignal;
	lanes: () => number;
	/** Checked before the start and after every `every` negotiations. Throws StopLab to end the run. */
	checkpoint: () => Promise<void>;
	every?: number;
	now?: () => Date;
	log?: (line: string) => void;
}

export interface RunSummary {
	done: number;
	skipped: number;
	failed: number;
}

/** Runs what is missing, two at a time at most. Safe to stop and start again at any point. */
export async function runPlan(options: RunOptions): Promise<RunSummary> {
	const {
		plan,
		jobs,
		file,
		errorFile,
		make,
		git,
		signal,
		checkpoint,
		every = 20,
		log = () => undefined
	} = options;
	const now = options.now ?? (() => new Date());
	dropHalfLine(file);
	const have = new Set(existsSync(file) ? readRows(file).map((r) => r.id) : []);
	const queue = createRng(plan.seed)
		.shuffle(jobs)
		.filter((job) => !have.has(job.id));
	const summary: RunSummary = { done: 0, skipped: jobs.length - queue.length, failed: 0 };
	let next = 0;
	let gate = checkpoint();
	let stopped: unknown = null;

	const lane = async (index: number) => {
		for (;;) {
			await gate;
			while (index >= options.lanes() && next < queue.length && !stopped && !signal.aborted)
				await new Promise((resolve) => setTimeout(resolve, 1000));
			const job = queue[next];
			if (!job || stopped || signal.aborted) return;
			next++;
			try {
				appendRow(file, await playJob(job, make, git, signal, now));
				summary.done++;
				if (summary.done % every === 0) {
					log(`${plan.id}: ${summary.skipped + summary.done}/${jobs.length} done`);
					gate = checkpoint();
				}
			} catch (error) {
				if (error instanceof StopLab || signal.aborted) {
					stopped ??= error;
					return;
				}
				// The negotiation is dropped whole and stays on the list for the next run.
				summary.failed++;
				const message = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown';
				appendRow(errorFile, {
					id: job.id,
					plan: plan.id,
					at: now().toISOString(),
					error: message
				});
				log(`${plan.id}: ${job.id} failed (${message})`);
			}
		}
	};
	// Told at once and not after both lanes: a waiting lane only ends when it sees this.
	const watched = (index: number) =>
		lane(index).catch((error: unknown) => {
			stopped ??= error;
		});
	await Promise.all([watched(0), watched(1)]);
	if (signal.aborted) stopped ??= signal.reason;
	if (stopped) throw stopped instanceof Error ? stopped : new Error('The run was stopped');
	return summary;
}
