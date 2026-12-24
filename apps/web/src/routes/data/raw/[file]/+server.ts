import { error } from '@sveltejs/kit';
import { loadRaw, rawNames } from '#lib/server/published.js';
import type { EntryGenerator, RequestHandler } from './$types';

export const prerender = 'auto';
export const entries: EntryGenerator = () => rawNames.map((file) => ({ file }));

export const GET: RequestHandler = async ({ params }) => {
	const text = await loadRaw(params.file);
	if (text === null) error(404, 'Not found');
	return new Response(text, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } });
};
