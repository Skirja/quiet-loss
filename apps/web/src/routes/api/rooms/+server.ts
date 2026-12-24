import { readBody } from '#lib/server/body.js';
import { allowed } from '#lib/server/rate-limit.js';
import { CreateBody, createRoom, MAX_ROOM_BYTES } from '#lib/server/rooms.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const body = await readBody(request, CreateBody, MAX_ROOM_BYTES);
	if (!(await allowed('rooms', getClientAddress(), 30, 3600)))
		return Response.json({ error: 'busy' }, { status: 429 });
	return createRoom(body);
};
