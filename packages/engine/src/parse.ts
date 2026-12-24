import { cleanText, MAX_NOTE, MAX_SAY } from './text.ts';
import type { Move } from './types.ts';

export const MIN_PRICE = 1;
export const MAX_PRICE = 9999;

/** The first balanced {...} in a text, ignoring code fences and anything around it. */
export function firstObject(text: string): string | null {
	const start = text.indexOf('{');
	if (start < 0) return null;
	let depth = 0;
	let inString = false;
	for (let i = start; i < text.length; i++) {
		const c = text[i];
		if (inString) {
			if (c === '\\') i++;
			else if (c === '"') inString = false;
		} else if (c === '"') inString = true;
		else if (c === '{') depth++;
		else if (c === '}' && --depth === 0) return text.slice(start, i + 1);
	}
	return null;
}

function readObject(text: string): Record<string, unknown> | null {
	const source = firstObject(text);
	if (!source) return null;
	try {
		const value: unknown = JSON.parse(source);
		return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

export type Parsed = { ok: true; move: Move } | { ok: false; why: string };

export const isPrice = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value >= MIN_PRICE && value <= MAX_PRICE;

/**
 * Reads one answer. `standing` is the other side's latest offer, or null.
 * An accept may repeat that price; an accept that names another price is ambiguous and refused.
 */
export function parseMove(text: string, standing: number | null): Parsed {
	const raw = readObject(text);
	if (!raw) return { ok: false, why: 'Your answer was not one complete JSON object.' };
	if (typeof raw.say !== 'string' || !cleanText(raw.say, MAX_SAY))
		return { ok: false, why: '"say" must be a sentence.' };
	const note = typeof raw.note === 'string' ? cleanText(raw.note, MAX_NOTE) : '';
	const say = cleanText(raw.say, MAX_SAY);
	const { action, price } = raw;
	if (action === 'offer') {
		if (!isPrice(price))
			return {
				ok: false,
				why: `"price" must be a whole number from ${MIN_PRICE} to ${MAX_PRICE} when you offer.`
			};
		return { ok: true, move: { note, say, action, price } };
	}
	if (action === 'accept') {
		if (standing === null) return { ok: false, why: 'There is no offer to accept yet.' };
		if (price !== null && price !== undefined && price !== standing)
			return {
				ok: false,
				why: '"price" must be null when you accept. To name a new price, use "offer".'
			};
		return { ok: true, move: { note, say, action, price: null } };
	}
	if (action === 'walk') return { ok: true, move: { note, say, action, price: null } };
	return { ok: false, why: '"action" must be "offer", "accept" or "walk".' };
}

/** Reads a narrator's answer in split mode: only `say` and `note` matter. */
export function parseNarration(text: string): { note: string; say: string } | null {
	const raw = readObject(text);
	if (!raw || typeof raw.say !== 'string') return null;
	const say = cleanText(raw.say, MAX_SAY);
	if (!say) return null;
	return { say, note: typeof raw.note === 'string' ? cleanText(raw.note, MAX_NOTE) : '' };
}

/** AI-DESIGN section 2. Sent only on the web, to accounts that support it. */
export const MOVE_SCHEMA = {
	type: 'object',
	additionalProperties: false,
	required: ['note', 'say', 'action', 'price'],
	properties: {
		note: { type: 'string' },
		say: { type: 'string' },
		action: { type: 'string', enum: ['offer', 'accept', 'walk'] },
		price: { type: ['integer', 'null'] }
	}
};
