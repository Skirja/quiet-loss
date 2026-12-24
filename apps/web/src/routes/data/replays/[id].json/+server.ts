import { error } from '@sveltejs/kit';
import { loadReplay, replayIds } from '#lib/server/published.js';
import type { EntryGenerator, RequestHandler } from './$types';

// 'auto' instead of true: with no recordings yet there is nothing to write, and that is fine.
export const prerender = 'auto';
export const entries: EntryGenerator = () => replayIds.map((id) => ({ id }));

export const GET: RequestHandler = async ({ params }) => {
	const replay = await loadReplay(params.id);
	if (!replay) error(404, 'Not found');
	return Response.json(replay);
};
