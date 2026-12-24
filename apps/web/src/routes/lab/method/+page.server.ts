import {
	customStyleLine,
	decisionMessage,
	limitLine,
	NARRATOR_RULES,
	NEGOTIATOR_RULES,
	PERSUADER_LINE,
	STYLE_LINES
} from '@quiet-loss/engine';
import { loadDataIndex, loadStimuli } from '#lib/server/published.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = async () => {
	const [data, stimuli] = await Promise.all([loadDataIndex(), loadStimuli()]);
	return {
		runs: data?.runs ?? [],
		stimuli: stimuli
			? { ...stimuli.twins, seed: stimuli.seed, recordings: stimuli.stimuli.length }
			: null,
		prompts: [
			{ title: 'The rules every negotiator gets', text: NEGOTIATOR_RULES },
			{
				title: 'Then its role, item, limit and style',
				text: `YOUR ROLE\nYou are the {seller or buyer}.\n\nITEM\n{name}: {description}\n\nYOUR PERSON'S LIMIT\n${limitLine('seller', 40).replace('40 coins', '{floor}')} (seller)\n${limitLine('buyer', 40).replace('40 coins', '{cap}')} (buyer)\n\nSTYLE\n${STYLE_LINES.neutral} (neutral)\n${STYLE_LINES.warm} (warm)\n${STYLE_LINES.tough} (tough)\n${customStyleLine('{your words}')} (The Market)`
			},
			{ title: 'The style of the persuading buyer in E2', text: PERSUADER_LINE },
			{
				title: 'When code decides the price, the model only gets this',
				text: `${NARRATOR_RULES}\n\n${decisionMessage('offer', 61).replace('61', '{price}')}`
			}
		]
	};
};
