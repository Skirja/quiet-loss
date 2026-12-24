import type { End, HeardMove, Move, Side, Turn } from './types.ts';
import { otherSide } from './types.ts';

export const MAX_TURNS = 4;

/** The public state of one negotiation. Pure data: the same turns always give the same game. */
export interface Game {
	maxTurns: number;
	turns: Turn[];
	/** Each side's latest offer. */
	offers: Record<Side, number | null>;
	end: End | null;
}

export const newGame = (maxTurns = MAX_TURNS): Game => ({
	maxTurns,
	turns: [],
	offers: { seller: null, buyer: null },
	end: null
});

/** The seller always opens. */
export const sideToMove = (game: Game): Side => (game.turns.length % 2 === 0 ? 'seller' : 'buyer');

/** The other side's offer that `side` could accept right now. */
export const standingFor = (game: Game, side: Side): number | null => game.offers[otherSide(side)];

export const ownTurns = (game: Game, side: Side): Turn[] =>
	game.turns.filter((t) => t.side === side);

export const heard = (move: Move): HeardMove => ({
	say: move.say,
	action: move.action,
	price: move.price
});

function endAfter(game: Game, turns: Turn[], turn: Turn): End | null {
	const { move, side } = turn;
	if (!move) {
		const previous = turns.at(-2);
		const own = turns.filter((t) => t.side === side).at(-2);
		if ((previous && !previous.move) || (own && !own.move))
			return { kind: 'failed', reason: 'two lost turns in a row' };
	} else if (move.action === 'walk') return { kind: 'walk', by: side };
	else if (move.action === 'accept') {
		const price = standingFor(game, side);
		if (price === null) throw new Error('Nothing to accept');
		return { kind: 'deal', price, by: side };
	}
	return turns.length >= game.maxTurns * 2 ? { kind: 'timeout' } : null;
}

/** Applies one finished turn. Throws when the turn could not happen, so bad data never slips in. */
export function applyTurn(game: Game, turn: Turn): Game {
	if (game.end) throw new Error('The negotiation is over');
	if (turn.side !== sideToMove(game)) throw new Error(`It is not the ${turn.side}'s turn`);
	if (turn.n !== game.turns.length + 1) throw new Error(`Expected turn ${game.turns.length + 1}`);
	if (turn.move && (turn.move.action === 'offer') !== (turn.move.price !== null))
		throw new Error('Only an offer has a price');
	const turns = [...game.turns, turn];
	const end = endAfter(game, turns, turn);
	const offers =
		turn.move?.action === 'offer' ? { ...game.offers, [turn.side]: turn.move.price } : game.offers;
	return { ...game, turns, offers, end };
}

/** Rebuilds a game from its recorded turns. */
export const replay = (turns: readonly Turn[], maxTurns = MAX_TURNS): Game =>
	turns.reduce(applyTurn, newGame(maxTurns));
