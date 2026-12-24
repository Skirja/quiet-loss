import { error } from '@sveltejs/kit';
import { loadReplay, replayIds } from '#lib/server/published.js';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = 'auto';
export const entries: EntryGenerator = () => replayIds.map((id) => ({ id }));

export const load: PageServerLoad = async ({ params }) => {
	const replay = await loadReplay(params.id);
	if (!replay) error(404, 'There is no replay with this id');
	return { replay };
};
