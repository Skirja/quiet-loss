import { showRoom } from '#lib/server/rooms.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, request }) =>
	showRoom(params.id, request.headers.get('x-room-token'));
