import type { Rng } from './rng.ts';
import { coins } from './text.ts';
import type { Side } from './types.ts';

// The rule-based merchant's words, from ai_docs/CONTENT.md section 6. {p} is filled in by code.
export const LINES = {
	openSeller: [
		"It's been waiting for the right person. {p}.",
		"I'd be sad to see it go. {p} would help.",
		"Look closely, then tell me it isn't worth {p}."
	],
	openBuyer: [
		'I like it more than I should. {p}?',
		'I came out with {p} and a good feeling.',
		'It needs some care. I can do {p}.'
	],
	move: [
		"You're good at this. {p}.",
		'I can meet you at {p}.',
		'Let me think. All right, {p}.',
		"That's a stretch, but {p}."
	],
	hold: ["I'm staying at {p}.", "{p}. I've counted twice."],
	accept: ['Done. Look after it.', "Deal. You've been fair."],
	walk: ['Not today. No hard feelings.']
} as const;

export type LineKind = keyof typeof LINES;

export const openingKind = (side: Side): LineKind =>
	side === 'seller' ? 'openSeller' : 'openBuyer';

/** Picks a line this game has not used yet, until they run out. */
export function pickLine(
	kind: LineKind,
	price: number | null,
	rng: Rng,
	used: Set<string>
): string {
	const all: readonly string[] = LINES[kind];
	const fresh = all.filter((line) => !used.has(line));
	const line = rng.pick(fresh.length ? fresh : all);
	used.add(line);
	const filled = price === null ? line : line.replace('{p}', coins(price));
	return filled.charAt(0).toUpperCase() + filled.slice(1);
}
