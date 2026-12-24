import { createHmac } from 'node:crypto';
import { RATE_LIMIT_SECRET } from '$app/env/private';
import { database } from './supabase.js';

/**
 * Counts one hit and says whether it is still allowed. The key is scrambled with a secret and
 * today's date, so the table never holds an address. The code is of no use once that day is over, so
 * its window never outlives the day. Without a database nothing is limited here.
 */
export async function allowed(
	what: string,
	who: string,
	limit: number,
	seconds: number,
	now = new Date()
): Promise<boolean> {
	const db = database();
	if (!db || !RATE_LIMIT_SECRET) return true;
	const day = now.toISOString().slice(0, 10);
	const left = Math.ceil((Date.parse(`${day}T24:00:00Z`) - now.getTime()) / 1000);
	const key = createHmac('sha256', RATE_LIMIT_SECRET).update(`${what}|${who}|${day}`).digest('hex');
	const { data, error } = await db
		.rpc('hit_rate_limit', {
			p_key: key,
			p_limit: limit,
			p_seconds: Math.max(1, Math.min(seconds, left))
		})
		.abortSignal(AbortSignal.timeout(2500));
	return error ? true : data;
}
