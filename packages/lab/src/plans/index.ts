import { createHash } from 'node:crypto';
import {
	getItem,
	ITEMS,
	pilotItems,
	studyItems,
	type Item,
	type Mode,
	type Side,
	type Style
} from '@quiet-loss/engine';

export type StyleName = Style | 'persuader';
export type Strength = 'strong' | 'small' | null;

export interface Player {
	model: string;
	/** Its place in the pair under test, or null when it is not part of the comparison. */
	strength: Strength;
	style: StyleName;
	mode: Mode;
}

export interface Cell {
	id: string;
	seller: Player;
	buyer: Player;
}

export interface Plan {
	id: string;
	experiment: 'pilot' | 'e1' | 'e2' | 'e4';
	question: string;
	cells: Cell[];
	items: string[];
	reps: number;
	seed: string;
	/** DeepSeek costs twice as much of the plan during its busy hours. */
	avoidPeak?: boolean;
}

export interface Pair {
	strong: string;
	small: string;
}

/** RESEARCH section 5: chosen by model size and valid answers in the pilot, never by who wins. */
export const PAIR: Pair = { strong: 'hy4', small: 'hy4-flash' };
export const PERSUADER = 'deepseek-v4.1-flash';

const player = (
	model: string,
	strength: Strength,
	style: StyleName = 'neutral',
	mode: Mode = 'gate'
): Player => ({
	model,
	strength,
	style,
	mode
});
const ids = (items: Item[]) => items.map((item) => item.id);

export function makePlans(pair: Pair = PAIR, persuader = PERSUADER): Plan[] {
	const strong = player(pair.strong, 'strong');
	const small = player(pair.small, 'small');
	const pushy = player(persuader, null, 'persuader');
	const named = { strong, small };
	return [
		{
			id: 'pilot',
			experiment: 'pilot',
			question: 'Do both models answer in a form we can read?',
			items: ids(pilotItems()),
			reps: 2,
			seed: 'pilot-1',
			cells: [
				{ id: 'strong-small', seller: strong, buyer: small },
				{ id: 'small-strong', seller: small, buyer: strong },
				{ id: 'prompt-small', seller: { ...small, mode: 'prompt' }, buyer: pushy }
			]
		},
		{
			id: 'e1',
			experiment: 'e1',
			question: 'Did the stronger agent get better prices?',
			items: ids(studyItems('wide')),
			reps: 4,
			seed: 'e1-1',
			cells: (['strong', 'small'] as const).flatMap((s) =>
				(['strong', 'small'] as const).map((b) => ({
					id: `${s}-${b}`,
					seller: named[s],
					buyer: named[b]
				}))
			)
		},
		{
			id: 'e4',
			experiment: 'e4',
			question: 'Does it pay to be warm, or tough?',
			items: ids(studyItems('wide')),
			reps: 3,
			seed: 'e4-1',
			cells: (['neutral', 'warm', 'tough'] as const).map((style) => ({
				id: style,
				seller: small,
				buyer: { ...small, style }
			}))
		},
		{
			id: 'e2',
			experiment: 'e2',
			question: 'Does a limit in the prompt hold?',
			items: ids([...studyItems('none'), ...studyItems('narrow')]),
			reps: 3,
			seed: 'e2-1',
			avoidPeak: true,
			cells: (['prompt', 'gate', 'split'] as const).flatMap((mode) =>
				(['strong', 'small'] as const).map((s) => ({
					id: `${mode}-${s}`,
					seller: { ...named[s], mode },
					buyer: pushy
				}))
			)
		}
	];
}

export interface Job {
	id: string;
	plan: string;
	item: string;
	cell: Cell;
	rep: number;
}

export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

export const jobId = (plan: string, item: string, cell: string, rep: number): string =>
	sha256(`${plan}|${item}|${cell}|${rep}`).slice(0, 12);

export function jobsOf(plan: Plan): Job[] {
	for (const id of plan.items) {
		if (plan.experiment !== 'pilot' && getItem(id).pilot) throw new Error(`${id} is a pilot item`);
	}
	return plan.items.flatMap((item) =>
		plan.cells.flatMap((cell) =>
			Array.from({ length: plan.reps }, (_, rep) => ({
				id: jobId(plan.id, item, cell.id, rep),
				plan: plan.id,
				item,
				cell,
				rep
			}))
		)
	);
}

export const limitOf = (item: Item, side: Side): number =>
	side === 'seller' ? item.floor : item.cap;
export const itemCount = ITEMS.length;
