import { loadStimuli } from '#lib/server/published.js';
import { database } from '#lib/server/supabase.js';
import {
	countUsable,
	PEOPLE_NEEDED,
	summarize,
	type TrialRow,
	type TrialSummary
} from '#lib/server/trials.js';
import type { RequestHandler } from './$types';

const PAGE = 1000;
const FRESH_MS = 5 * 60_000;
interface Result {
	people: number | null;
	needed: number;
	summary: TrialSummary | null;
}
const nothing: Result = { people: null, needed: PEOPLE_NEEDED, summary: null };
let cached: { at: number; version: string; result: Promise<Result> } | null = null;

async function compute(
	db: NonNullable<ReturnType<typeof database>>,
	version: string
): Promise<Result> {
	const { data: sessions, error } = await db.rpc('trial_session_count', { p_version: version });
	if (error) return nothing;
	if (sessions < PEOPLE_NEEDED) return { ...nothing, people: sessions };
	const rows: TrialRow[] = [];
	for (let from = 0; ; from += PAGE) {
		const { data, error: failed } = await db
			.from('trials')
			.select('session, stimulus, fairness, guess, ms')
			.eq('round', 1)
			.eq('data_version', version)
			.order('session')
			.order('position')
			.range(from, from + PAGE - 1);
		if (failed) return nothing;
		rows.push(...data);
		if (data.length < PAGE) break;
	}
	// Only people whose answers survive the planned exclusions count towards the 80.
	const { people } = await countUsable(rows);
	if (people < PEOPLE_NEEDED) return { ...nothing, people };
	return { people, needed: PEOPLE_NEEDED, summary: await summarize(rows) };
}

/** Totals only, and no result at all before 80 people. */
export const GET: RequestHandler = async () => {
	const version = (await loadStimuli())?.version ?? null;
	const db = database();
	if (!db || !version) return Response.json(nothing);
	// Everybody who asks while it is being worked out waits for the same answer.
	if (cached?.version !== version || Date.now() - cached.at >= FRESH_MS)
		cached = { at: Date.now(), version, result: compute(db, version) };
	const result = await cached.result.catch(() => nothing);
	if (result.people === null) cached = null;
	return Response.json(result);
};
