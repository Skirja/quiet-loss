import { cardsFrom, headline } from '#lib/lab/story.js';
import {
	loadDataIndex,
	loadFindings,
	loadInjections,
	loadReplayIndex
} from '#lib/server/published.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = async () => {
	const [findings, data, injections, replays] = await Promise.all([
		loadFindings(),
		loadDataIndex(),
		loadInjections(),
		loadReplayIndex()
	]);
	return {
		findings,
		cards: cardsFrom(findings),
		title: headline(findings),
		files: data?.files ?? [],
		injections,
		replays: replays.length
	};
};
