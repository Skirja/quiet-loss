import { error } from '@sveltejs/kit';
import { dev } from '$app/env';
import type { PageLoad } from './$types';

// Otherwise a build would try to store this page and stop at its 404.
export const prerender = false;

export const load: PageLoad = async () => {
	// Development only. `dev` alone removes the branch but still leaves the scenes in the build as
	// a loose file: Vite fills in import.meta.env.DEV before it collects imports, `dev` only after.
	if (dev && import.meta.env.DEV) {
		const { CROWDED, FIXTURES } = await import('#lib/stage/fixtures.js');
		return { fixtures: FIXTURES, crowded: CROWDED };
	}
	error(404, 'Not found');
};
