import { readBody } from '#lib/server/body.js';
import { ActBody, actInRoom, MAX_ROOM_BYTES } from '#lib/server/rooms.js';
import type { RequestHandler } from './$types';

/** `version` is what the browser last saw. The engine judges the message itself, so a stale one is
 *  answered by the rules ("already done", "not your turn"), not by its number. */
export const POST: RequestHandler = async ({ params, request }) => {
	const { message } = await readBody(request, ActBody, MAX_ROOM_BYTES);
	return actInRoom(params.id, request.headers.get('x-room-token'), message);
};
