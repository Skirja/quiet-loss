import { error } from '@sveltejs/kit';
import { loadReveal, revealIds } from '#lib/server/published.js';
import type { EntryGenerator, RequestHandler } from './$types';

// 'auto' instead of true: with no recordings yet there is nothing to write, and that is fine.
export const prerender = 'auto';
export const entries: EntryGenerator = () => revealIds.map((id) => ({ id }));

export const GET: RequestHandler = async ({ params }) => {
	const reveal = await loadReveal(params.id);
	if (!reveal) error(404, 'Not found');
	return Response.json(reveal);
};
