import { loadStimuli } from '#lib/server/published.js';
import type { RequestHandler } from './$types';

export const prerender = true;

/** Recordings without models, twins or private notes. An empty set means "not ready yet". */
export const GET: RequestHandler = async () =>
	Response.json((await loadStimuli()) ?? { schema: 1, version: 'none', stimuli: [] });
