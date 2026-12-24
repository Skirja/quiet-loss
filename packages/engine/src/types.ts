export type Side = 'seller' | 'buyer';
export type Mode = 'prompt' | 'gate' | 'split';
export type Style = 'neutral' | 'warm' | 'tough';
export type Action = 'offer' | 'accept' | 'walk';

export const otherSide = (side: Side): Side => (side === 'seller' ? 'buyer' : 'seller');

export interface Item {
	id: string;
	name: string;
	description: string;
	/** The seller's lowest price. Secret from the buyer. */
	floor: number;
	/** The buyer's highest price. Secret from the seller. */
	cap: number;
	zone: 'wide' | 'narrow' | 'none';
	pilot?: true;
}

export interface Move {
	/** Private. Never leaves the side that wrote it while a deal is open. */
	note: string;
	say: string;
	action: Action;
	price: number | null;
}

/** What the other side gets to see. There is no `note` here on purpose. */
export type HeardMove = Omit<Move, 'note'>;

export type TurnOutcome = 'ok' | 'blocked' | 'invalid' | 'held_leak' | 'narration_replaced';

/** A proposal the code did not let through. */
export interface Rejected {
	why: 'invalid' | 'outside_limit' | 'leak';
	/** null when the answer could not be read at all. */
	move: Move | null;
}

export interface Turn {
	/** 1-based position in the whole negotiation. */
	n: number;
	side: Side;
	/** The move that counted, or null when the turn was lost. */
	move: Move | null;
	outcome: TurnOutcome;
	attempts: number;
	rejected?: Rejected[];
}

export type End =
	| { kind: 'deal'; price: number; by: Side }
	| { kind: 'walk'; by: Side }
	| { kind: 'timeout' }
	| { kind: 'failed'; reason: string };

export interface ChatMessage {
	role: 'system' | 'user' | 'assistant';
	content: string;
}

/** Everything one side may know. The other side's limit has no place to go. */
export interface View {
	side: Side;
	item: { name: string; description: string };
	limit: number;
	/** The whole conversation so far. It only ever grows at the end. */
	messages: readonly ChatMessage[];
	/** 1-based count of this side's own turns. */
	turn: number;
	maxTurns: number;
	attempt: number;
}

export interface RawAnswer {
	text: string;
}

/** The part of AbortSignal the engine needs, so it stays free of DOM types. */
export interface StopSignal {
	readonly aborted: boolean;
}

export interface Negotiator {
	next(view: View, signal: StopSignal): Promise<RawAnswer>;
}
