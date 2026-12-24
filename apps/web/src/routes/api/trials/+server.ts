import { readBody } from '#lib/server/body.js';
import { loadStimuli } from '#lib/server/published.js';
import { allowed } from '#lib/server/rate-limit.js';
import { database } from '#lib/server/supabase.js';
import { hashSecret, TrialsBody } from '#lib/server/trials.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const body = await readBody(request, TrialsBody, 4096);
	const db = database();
	if (!db) return Response.json({ message: 'Sharing is switched off here' }, { status: 503 });
	const set = await loadStimuli();
	const known = new Set(set?.stimuli.map((s) => s.id));
	if (set?.version !== body.version || body.answers.some((a) => !known.has(a.stimulus)))
		return Response.json(
			{ message: 'These recordings have changed since you played' },
			{ status: 409 }
		);
	if (!(await allowed('trials', getClientAddress(), 30, 3600)))
		return Response.json(
			{ message: 'Too many answers from here. Try again later.' },
			{ status: 429 }
		);
	// Only first rounds count in the analysis, so inventing many of them is made slow.
	if (body.round === 1 && !(await allowed('trials-first', getClientAddress(), 10, 86_400)))
		return Response.json({ message: 'Too many first rounds from here today' }, { status: 429 });
	const { error } = await db.from('trials').insert(
		body.answers.map((answer, i) => ({
			session: body.session,
			delete_hash: hashSecret(body.secret),
			round: body.round,
			position: i + 1,
			data_version: body.version,
			...answer
		}))
	);
	// 23505: this round was already sent, for example after a lost reply. That is a success.
	if (error && error.code !== '23505')
		return Response.json({ message: 'Not saved' }, { status: 503 });
	return Response.json({ ok: true });
};
