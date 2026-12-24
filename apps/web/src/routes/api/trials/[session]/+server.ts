import { allowed } from '#lib/server/rate-limit.js';
import { database } from '#lib/server/supabase.js';
import { hashSecret } from '#lib/server/trials.js';
import type { RequestHandler } from './$types';

/** Deletes every answer of one session. Only the browser that sent them has the secret. */
export const DELETE: RequestHandler = async ({ params, request, getClientAddress }) => {
	const secret = request.headers.get('x-delete-secret') ?? '';
	if (!/^[0-9a-f-]{36}$/.test(params.session) || !/^[a-f0-9]{48}$/.test(secret))
		return Response.json({ message: 'Not a valid request' }, { status: 400 });
	const db = database();
	if (!db) return Response.json({ message: 'Sharing is switched off here' }, { status: 503 });
	if (!(await allowed('trials-delete', getClientAddress(), 30, 3600)))
		return Response.json({ message: 'Try again later' }, { status: 429 });
	const { data, error } = await db
		.from('trials')
		.delete()
		.eq('session', params.session)
		.eq('delete_hash', hashSecret(secret))
		.select('position');
	if (error) return Response.json({ message: 'Not deleted' }, { status: 503 });
	return Response.json({ deleted: data.length });
};
