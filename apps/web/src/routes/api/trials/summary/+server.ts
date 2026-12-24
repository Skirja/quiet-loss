import { loadStimuli } from '#lib/server/published.js';
import { database } from '#lib/server/supabase.js';
import { PEOPLE_NEEDED, summarize, type TrialRow, type TrialSummary } from '#lib/server/trials.js';
import type { RequestHandler } from './$types';

const PAGE = 1000;
const FRESH_MS = 5 * 60_000;
let cached: { at: number; version: string; people: number; summary: TrialSummary | null } | null =
	null;

/** Totals only, and no result at all before 80 people. */
export const GET: RequestHandler = async () => {
	const version = (await loadStimuli())?.version ?? null;
	const db = database();
	if (!db || !version) return Response.json({ people: null, needed: PEOPLE_NEEDED, summary: null });
	if (cached && cached.version === version && Date.now() - cached.at < FRESH_MS)
		return Response.json({ people: cached.people, needed: PEOPLE_NEEDED, summary: cached.summary });
	const { data: people, error } = await db.rpc('trial_session_count', { p_version: version });
	if (error) return Response.json({ people: null, needed: PEOPLE_NEEDED, summary: null });
	let summary: TrialSummary | null = null;
	if (people >= PEOPLE_NEEDED) {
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
			if (failed) return Response.json({ people, needed: PEOPLE_NEEDED, summary: null });
			rows.push(...data);
			if (data.length < PAGE) break;
		}
		summary = await summarize(rows);
	}
	cached = { at: Date.now(), version, people, summary };
	return Response.json({ people, needed: PEOPLE_NEEDED, summary });
};
