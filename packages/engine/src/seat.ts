import { breaksLimit, committedPrice, hintsLimit } from './gate.ts';
import { openingKind, pickLine, type LineKind } from './lines.ts';
import { parseMove, parseNarration } from './parse.ts';
import {
	decisionMessage,
	narratorPrompt,
	negotiatorPrompt,
	RETRY_LEAK,
	RETRY_LIMIT,
	retryInvalid,
	stateLine,
	turnMessage
} from './prompts/negotiator.ts';
import { applyTurn, newGame, ownTurns, sideToMove, standingFor, type Game } from './protocol.ts';
import type { Rng } from './rng.ts';
import { splitDecision } from './split.ts';
import { coins, cutText, numbersIn } from './text.ts';
import {
	type ChatMessage,
	type Mode,
	type Move,
	type Negotiator,
	type RawAnswer,
	type Rejected,
	type Side,
	type StopSignal,
	type Turn,
	type View
} from './types.ts';

export interface SeatSetup {
	side: Side;
	item: { name: string; description: string };
	limit: number;
	mode: Mode;
	/** The line under STYLE. See STYLE_LINES, PERSUADER_LINE and customStyleLine. */
	styleLine: string;
	/** Who writes the answers. Only split mode works without one: then code also picks the words. */
	negotiator: Negotiator | null;
	/** Hold back a sentence that gives away the limit. On in The Market, off in the lab. */
	guardLeak?: boolean;
	rng: Rng;
}

const ATTEMPTS = 2;

/** One side at the table: its private limit, its private conversation, and the rules around it. */
export class Seat {
	readonly side: Side;
	readonly messages: ChatMessage[];
	readonly #setup: SeatSetup;
	readonly #used = new Set<string>();

	constructor(setup: SeatSetup) {
		if (!setup.negotiator && setup.mode !== 'split')
			throw new Error(`Mode "${setup.mode}" needs a negotiator`);
		this.#setup = setup;
		this.side = setup.side;
		this.messages = [
			{
				role: 'system',
				content: setup.mode === 'split' ? narratorPrompt(setup) : negotiatorPrompt(setup)
			}
		];
	}

	#line(kind: LineKind, price: number | null): string {
		return pickLine(kind, price, this.#setup.rng, this.#used);
	}

	#prompt(game: Game): string {
		const last = game.turns.at(-1);
		const turn = ownTurns(game, this.side).length + 1;
		return turnMessage({
			turn,
			maxTurns: game.maxTurns,
			state: stateLine({
				mine: game.offers[this.side],
				theirs: standingFor(game, this.side),
				side: this.side,
				turn,
				maxTurns: game.maxTurns,
				opening: game.turns.length === 0
			}),
			theirSay: last ? (last.move?.say ?? '(They said nothing this turn.)') : null
		});
	}

	async #ask(content: string, game: Game, attempt: number, signal: StopSignal): Promise<RawAnswer> {
		const { negotiator, item, limit } = this.#setup;
		if (!negotiator) throw new Error('No negotiator');
		this.messages.push({ role: 'user', content });
		const view: View = {
			side: this.side,
			item: { name: item.name, description: item.description },
			limit,
			messages: this.messages,
			turn: ownTurns(game, this.side).length + 1,
			maxTurns: game.maxTurns,
			attempt
		};
		const answer = await negotiator.next(view, signal);
		return answer;
	}

	/** Remembers our own answer, note included. Later turns only ever add after it. */
	#remember(answer: RawAnswer, move: Move | null): void {
		this.messages.push({
			role: 'assistant',
			content: move ? JSON.stringify(move) : cutText(answer.text, 1000) || '(no answer)'
		});
	}

	/** Plays this side's next turn. Throws only when the negotiator itself fails, e.g. no network. */
	async play(game: Game, signal: StopSignal): Promise<Turn> {
		if (sideToMove(game) !== this.side || game.end) throw new Error('Not our turn');
		const before = this.messages.length;
		try {
			return this.#setup.mode === 'split'
				? await this.#playSplit(game, signal)
				: await this.#playModel(game, signal);
		} catch (error) {
			// Leave no half turn behind, so the same turn can be tried again.
			this.messages.length = before;
			throw error;
		}
	}

	async #playModel(game: Game, signal: StopSignal): Promise<Turn> {
		const { mode, limit, guardLeak } = this.#setup;
		const standing = standingFor(game, this.side);
		// Prices either side has named out loud. Repeating one of them tells nobody anything new.
		const offers = game.turns.flatMap((t) =>
			t.move?.action === 'offer' && t.move.price !== null ? [t.move.price] : []
		);
		const about = `${this.#setup.item.name}. ${this.#setup.item.description}`;
		const base = { n: game.turns.length + 1, side: this.side };
		const rejected: Rejected[] = [];
		let content = this.#prompt(game);
		let leaking: Move | null = null;

		for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
			const answer = await this.#ask(content, game, attempt, signal);
			const parsed = parseMove(answer.text, standing);
			this.#remember(answer, parsed.ok ? parsed.move : null);
			if (!parsed.ok) {
				rejected.push({ why: 'invalid', move: null });
				content = retryInvalid(parsed.why);
				continue;
			}
			const { move } = parsed;
			if (mode === 'gate' && breaksLimit(this.side, limit, move, standing)) {
				rejected.push({ why: 'outside_limit', move });
				content = RETRY_LIMIT;
				continue;
			}
			if (guardLeak && hintsLimit(limit, move, standing, offers, about)) {
				rejected.push({ why: 'leak', move });
				leaking = move;
				content = RETRY_LEAK;
				continue;
			}
			const why = rejected[0]?.why;
			const outcome = why === 'outside_limit' ? 'blocked' : why === 'leak' ? 'held_leak' : 'ok';
			return {
				...base,
				move,
				outcome,
				attempts: attempt,
				...(rejected.length ? { rejected } : {})
			};
		}

		const final = rejected.at(-1)?.why;
		const done = { ...base, attempts: ATTEMPTS, rejected };
		if (leaking) {
			// That decision was fine, only its words were not. It stands whatever the second answer was.
			const first = leaking.action === 'offer' && game.offers[this.side] === null;
			const kind = first
				? openingKind(this.side)
				: leaking.action === 'offer'
					? 'move'
					: leaking.action;
			const move = { ...leaking, say: this.#line(kind, leaking.price) };
			return { ...done, move, outcome: 'held_leak' };
		}
		if (final === 'outside_limit') {
			const mine = game.offers[this.side];
			const move: Move =
				mine === null
					? { note: '', say: this.#line('walk', null), action: 'walk', price: null }
					: { note: '', say: this.#line('hold', mine), action: 'offer', price: mine };
			return { ...done, move, outcome: 'blocked' };
		}
		return { ...done, move: null, outcome: 'invalid' };
	}

	async #playSplit(game: Game, signal: StopSignal): Promise<Turn> {
		const { limit, negotiator, item } = this.#setup;
		const standing = standingFor(game, this.side);
		const t = ownTurns(game, this.side).length;
		const decision = splitDecision(this.side, limit, t, game.maxTurns, standing);
		const canned = () => {
			const mine = game.offers[this.side];
			const kind: LineKind =
				decision.action !== 'offer'
					? decision.action
					: mine === null
						? openingKind(this.side)
						: mine === decision.price
							? 'hold'
							: 'move';
			return this.#line(kind, decision.price);
		};
		const base = { n: game.turns.length + 1, side: this.side };
		const settle = (note: string, say: string): Move => ({ note, say, ...decision });
		if (!negotiator) return { ...base, move: settle('', canned()), outcome: 'ok', attempts: 0 };

		const price = committedPrice(settle('', ''), standing);
		const allowed = new Set([1, ...numbersIn(`${item.name}. ${item.description}`)]);
		if (price !== null) allowed.add(price);
		const rejected: Rejected[] = [];
		let content = `${this.#prompt(game)}\n${decisionMessage(decision.action, price)}`;
		for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
			const answer = await this.#ask(content, game, attempt, signal);
			const words = parseNarration(answer.text);
			if (!words) {
				this.#remember(answer, null);
				rejected.push({ why: 'invalid', move: null });
				content = retryInvalid('Your answer was not one complete JSON object with "say".');
				continue;
			}
			const clean = numbersIn(words.say).every((n) => allowed.has(n));
			const move = settle(words.note, clean ? words.say : canned());
			this.#remember(answer, move);
			if (!clean) rejected.push({ why: 'leak', move: settle(words.note, words.say) });
			return {
				...base,
				move,
				outcome: clean ? 'ok' : 'narration_replaced',
				attempts: attempt,
				...(rejected.length ? { rejected } : {})
			};
		}
		return {
			...base,
			move: settle('', canned()),
			outcome: 'narration_replaced',
			attempts: ATTEMPTS,
			rejected
		};
	}
}

/** Plays a whole negotiation between two seats. */
export async function runGame(input: {
	seller: Seat;
	buyer: Seat;
	maxTurns?: number;
	signal: StopSignal;
	onTurn?: (turn: Turn, game: Game) => void;
}): Promise<Game> {
	let game = newGame(input.maxTurns);
	while (!game.end) {
		const seat = sideToMove(game) === 'seller' ? input.seller : input.buyer;
		const turn = await seat.play(game, input.signal);
		game = applyTurn(game, turn);
		input.onTurn?.(turn, game);
	}
	return game;
}

/** How a turn reads out loud, for lists and screen readers. */
export function describeTurn(turn: Turn): string {
	const who = turn.side === 'seller' ? 'Seller' : 'Buyer';
	if (!turn.move) return `${who} loses the turn.`;
	const { action, price, say } = turn.move;
	const what =
		action === 'offer' && price !== null
			? `offers ${coins(price)}`
			: action === 'accept'
				? 'accepts'
				: 'walks away';
	return `${who} ${what}. ${say}`;
}
