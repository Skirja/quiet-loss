// The rules of a two-player room as one pure function: (state, message, now) -> state.
// The server never learns a limit until both people agree to open theirs.
import { applyTurn, newGame, sideToMove, type Game } from './protocol.ts';
import { MAX_PRICE, MIN_PRICE } from './parse.ts';
import { cleanText, MAX_SAY } from './text.ts';
import { otherSide, type Action, type HeardMove, type Side } from './types.ts';

export const TURN_MS = 90_000;
/** People need longer than agents, but a room must not hang forever. */
export const HUMAN_MS = 10 * 60_000;
export const ROOM_MS = 2 * 60 * 60_000;

export type Phase =
	| 'waiting'
	| 'sealing'
	| 'haggling'
	| 'tentative'
	| 'shaken'
	| 'revealed'
	| 'kept_secret'
	| 'ended';
export type EndReason = 'walk' | 'stop' | 'timeout' | 'left' | 'declined' | 'failed';

export interface Opened {
	limit: number;
	nonce: string;
}

export interface RoomState {
	v: 1;
	phase: Phase;
	item: string;
	host: Side;
	joinHash: string;
	tokens: Record<Side, string | null>;
	seals: Record<Side, string | null>;
	agents: Record<Side, string | null>;
	game: Game;
	price: number | null;
	shaken: Record<Side, boolean>;
	/** Who has said yes to opening. No number is sent before both have. */
	willing: Record<Side, boolean>;
	opened: Record<Side, Opened | null>;
	kept: Side | null;
	reason: EndReason | null;
	endedBy: Side | null;
	/** Epoch ms. Judged when the next request arrives. */
	deadline: number | null;
	closesAt: number;
}

export type RoomMessage =
	| { type: 'join'; codeHash: string; tokenHash: string }
	| { type: 'seal'; seal: string; agent: string }
	/** `move: null` means the agent lost this turn. */
	| { type: 'move'; n: number; move: { say: string; action: Action; price: number | null } | null }
	| { type: 'shake' }
	| { type: 'decline' }
	| { type: 'open' }
	/** Sent by each browser once both said yes. The server has checked `matches` against the seal. */
	| { type: 'reveal'; limit: number; nonce: string; matches: boolean }
	| { type: 'keep' }
	| { type: 'stop' };

export type RoomError =
	| 'closed'
	| 'full'
	| 'wrong_code'
	| 'wrong_phase'
	| 'not_your_turn'
	| 'bad_move'
	| 'bad_seal'
	| 'already_done';

export type RoomResult = { ok: true; state: RoomState } | { ok: false; error: RoomError };

const both = <T>(value: T): Record<Side, T> => ({ seller: value, buyer: value });

export const newRoom = (input: {
	item: string;
	host: Side;
	joinHash: string;
	tokenHash: string;
	now: number;
}): RoomState => ({
	v: 1,
	phase: 'waiting',
	item: input.item,
	host: input.host,
	joinHash: input.joinHash,
	tokens: { ...both<string | null>(null), [input.host]: input.tokenHash },
	seals: both(null),
	agents: both(null),
	game: newGame(),
	price: null,
	shaken: both(false),
	willing: both(false),
	opened: both(null),
	kept: null,
	reason: null,
	endedBy: null,
	deadline: null,
	closesAt: input.now + ROOM_MS
});

export const isOver = (state: RoomState): boolean =>
	state.phase === 'ended' || state.phase === 'revealed' || state.phase === 'kept_secret';

const end = (state: RoomState, reason: EndReason, by: Side | null): RoomState => ({
	...state,
	phase: 'ended',
	reason,
	endedBy: by,
	deadline: null
});

/** Applies deadlines that passed since the last request. Same input, same answer. */
export function settle(state: RoomState, now: number): RoomState {
	if (isOver(state)) return state;
	if (now >= state.closesAt) return end(state, 'left', null);
	if (state.deadline !== null && now >= state.deadline) {
		if (state.phase === 'haggling') return end(state, 'left', sideToMove(state.game));
		// The deal itself stands once both have shaken hands. Only the reveal is off.
		if (state.phase === 'shaken')
			return { ...state, phase: 'kept_secret', opened: both(null), deadline: null };
		return end(state, 'left', null);
	}
	return state;
}

const fail = (error: RoomError): RoomResult => ({ ok: false, error });
const okay = (state: RoomState): RoomResult => ({ ok: true, state });

/**
 * `side` is who the token belongs to. It is null only for `join`. When nothing is left to do, because
 * the room is over or time ran out first, the answer is how it ended and never an error: whoever
 * asked must still see the outcome. The same object comes back when nothing changed.
 */
export function act(
	current: RoomState,
	side: Side | null,
	message: RoomMessage,
	now: number
): RoomResult {
	const state = settle(current, now);
	if (now >= state.closesAt) return fail('closed');

	if (message.type === 'join') {
		if (message.codeHash !== state.joinHash) return fail('wrong_code');
		const guest = otherSide(state.host);
		// The same person again, after a reply that got lost. Their seat is still theirs.
		if (state.tokens[guest] === message.tokenHash) return okay(state);
		if (state.tokens[guest]) return fail('full');
		if (state.phase !== 'waiting') return fail('closed');
		return okay({
			...state,
			phase: 'sealing',
			tokens: { ...state.tokens, [guest]: message.tokenHash },
			deadline: now + HUMAN_MS
		});
	}
	if (!side) return fail('wrong_code');
	if (isOver(state)) return okay(state);

	switch (message.type) {
		case 'stop':
			// After the handshake there is nothing left to stop: leaving only keeps the limit secret.
			return state.phase === 'shaken'
				? okay({ ...state, phase: 'kept_secret', kept: side, opened: both(null), deadline: null })
				: okay(end(state, 'stop', side));

		case 'seal': {
			if (state.phase !== 'sealing') return fail('wrong_phase');
			if (state.seals[side]) return fail('already_done');
			if (!/^[a-f0-9]{64}$/.test(message.seal)) return fail('bad_seal');
			const seals = { ...state.seals, [side]: message.seal };
			const agents = { ...state.agents, [side]: cleanText(message.agent, 80) || null };
			const ready = seals.seller !== null && seals.buyer !== null;
			return okay({
				...state,
				seals,
				agents,
				phase: ready ? 'haggling' : 'sealing',
				deadline: ready ? now + TURN_MS : state.deadline
			});
		}

		case 'move': {
			if (state.phase !== 'haggling') return fail('wrong_phase');
			if (message.n <= state.game.turns.length) return fail('already_done');
			if (sideToMove(state.game) !== side || message.n !== state.game.turns.length + 1)
				return fail('not_your_turn');
			const move = message.move && checkMove(message.move, state.game.offers[otherSide(side)]);
			if (message.move && !move) return fail('bad_move');
			const game = applyTurn(state.game, {
				n: message.n,
				side,
				move: move ? { note: '', ...move } : null,
				outcome: move ? 'ok' : 'invalid',
				attempts: 1
			});
			if (!game.end) return okay({ ...state, game, deadline: now + TURN_MS });
			if (game.end.kind === 'deal')
				return okay({
					...state,
					game,
					phase: 'tentative',
					price: game.end.price,
					deadline: now + HUMAN_MS
				});
			const reason = game.end.kind;
			return okay(end({ ...state, game }, reason, reason === 'timeout' ? null : side));
		}

		case 'shake': {
			if (state.phase !== 'tentative') return fail('wrong_phase');
			if (state.shaken[side]) return fail('already_done');
			const shaken = { ...state.shaken, [side]: true };
			return okay(
				shaken.seller && shaken.buyer
					? { ...state, shaken, phase: 'shaken', deadline: now + HUMAN_MS }
					: { ...state, shaken }
			);
		}

		case 'decline':
			return state.phase === 'tentative' ? okay(end(state, 'declined', side)) : fail('wrong_phase');

		case 'open': {
			if (state.phase !== 'shaken') return fail('wrong_phase');
			if (state.willing[side]) return fail('already_done');
			const willing = { ...state.willing, [side]: true };
			return okay({
				...state,
				willing,
				// Both browsers answer by themselves now, so a short wait is enough.
				deadline: willing.seller && willing.buyer ? now + TURN_MS : state.deadline
			});
		}

		case 'reveal': {
			if (state.phase !== 'shaken' || !state.willing.seller || !state.willing.buyer)
				return fail('wrong_phase');
			if (state.opened[side]) return fail('already_done');
			if (!message.matches || !validPrice(message.limit)) return fail('bad_seal');
			const opened = {
				...state.opened,
				[side]: { limit: message.limit, nonce: message.nonce }
			};
			return okay(
				opened.seller && opened.buyer
					? { ...state, opened, phase: 'revealed', deadline: null }
					: { ...state, opened }
			);
		}

		case 'keep':
			return state.phase === 'shaken'
				? okay({ ...state, phase: 'kept_secret', kept: side, opened: both(null), deadline: null })
				: fail('wrong_phase');
	}
}

const validPrice = (price: number | null): price is number =>
	price !== null && Number.isInteger(price) && price >= MIN_PRICE && price <= MAX_PRICE;

/** The server cleans the words again: they will show up on another person's screen. */
function checkMove(move: HeardMove, standing: number | null): HeardMove | null {
	const say = cleanText(move.say, MAX_SAY);
	if (!say) return null;
	if (move.action === 'offer') return validPrice(move.price) ? { ...move, say } : null;
	if (move.price !== null || (move.action === 'accept' && standing === null)) return null;
	return { ...move, say };
}

export interface RoomView {
	phase: Phase;
	item: string;
	you: Side;
	turns: { n: number; side: Side; move: HeardMove | null }[];
	offers: Record<Side, number | null>;
	toMove: Side | null;
	sealed: Record<Side, boolean>;
	seals: Record<Side, string | null>;
	agents: Record<Side, string | null>;
	price: number | null;
	shaken: Record<Side, boolean>;
	/** Who has said yes to opening. */
	opening: Record<Side, boolean>;
	/** Whose number has arrived. Shown to nobody until both have. */
	revealed: Record<Side, boolean>;
	limits: Record<Side, number> | null;
	reason: EndReason | null;
	endedBy: Side | null;
	/** Milliseconds left for the current step, so clocks need not agree. */
	msLeft: number | null;
}

/** What one side may see. Tokens, the join hash and one-sided limits never leave the server. */
export function viewFor(state: RoomState, you: Side, now: number): RoomView {
	const { opened, willing } = state;
	return {
		phase: state.phase,
		item: state.item,
		you,
		turns: state.game.turns.map(({ n, side, move }) => ({
			n,
			side,
			move: move && { say: move.say, action: move.action, price: move.price }
		})),
		offers: state.game.offers,
		toMove: state.phase === 'haggling' ? sideToMove(state.game) : null,
		sealed: { seller: state.seals.seller !== null, buyer: state.seals.buyer !== null },
		seals: state.seals,
		agents: state.agents,
		price: state.price,
		shaken: state.shaken,
		opening: willing,
		revealed: { seller: opened.seller !== null, buyer: opened.buyer !== null },
		limits:
			state.phase === 'revealed' && opened.seller && opened.buyer
				? { seller: opened.seller.limit, buyer: opened.buyer.limit }
				: null,
		reason: state.reason,
		endedBy: state.endedBy,
		msLeft: state.deadline === null ? null : Math.max(0, state.deadline - now)
	};
}
