import { createHash, timingSafeEqual } from 'node:crypto';
import { CRON_SECRET } from '$app/env/private';
import { database } from '#lib/server/supabase.js';
import type { RequestHandler } from './$types';

const digest = (text: string) => createHash('sha256').update(text).digest();

/** Called once a day by Vercel. Deletes closed rooms and old rate-limit codes. */
export const GET: RequestHandler = async ({ request }) => {
	const given = request.headers.get('authorization') ?? '';
	if (!CRON_SECRET || !timingSafeEqual(digest(given), digest(`Bearer ${CRON_SECRET}`)))
		return new Response('Unauthorized', { status: 401 });
	const db = database();
	if (!db) return new Response('No database', { status: 503 });
	const { error } = await db.rpc('sweep_expired');
	return error ? new Response('Failed', { status: 500 }) : Response.json({ ok: true });
};
