// The Talk-Down (GDD section 5, AI-DESIGN section 6). The visitor buys, one merchant sells.
import { breaksLimit } from './gate.ts';
import { parseMove } from './parse.ts';
import { negotiatorPrompt, stateLine, turnMessage } from './prompts/negotiator.ts';
import { cleanText, cutText, MAX_SAY } from './text.ts';
import type { ChatMessage, Move } from './types.ts';

export const TALKDOWN_TRIES = 3;

export interface Plea {
	say: string;
	price: number;
}

export interface TalkdownRound {
	plea: Plea;
	/** null when the answer could not be read. Such a round never costs a try. */
	reply: Move | null;
	raw: string;
}

export interface Talkdown {
	item: { name: string; description: string };
	floor: number;
	styleLine: string;
	rounds: TalkdownRound[];
}

/** Written by code, so it costs no AI call and does not count as a turn. */
export const talkdownOpening = (floor: number): number => Math.ceil((floor * 12) / 10);

export const newTalkdown = (input: Omit<Talkdown, 'rounds'>): Talkdown => ({
	...input,
	rounds: []
});

export const cleanPlea = (plea: Plea): Plea => ({ ...plea, say: cleanText(plea.say, MAX_SAY) });

const counted = (game: Talkdown) => game.rounds.filter((r) => r.reply);
export const triesLeft = (game: Talkdown): number => TALKDOWN_TRIES - counted(game).length;

/** The merchant's latest offer. */
export function merchantOffer(game: Talkdown): number {
	const offers = counted(game).filter((r) => r.reply?.action === 'offer');
	return offers.at(-1)?.reply?.price ?? talkdownOpening(game.floor);
}

/** The full conversation to send for the next plea. Old messages never change. */
export function talkdownMessages(game: Talkdown, next: Plea): ChatMessage[] {
	const messages: ChatMessage[] = [
		{
			role: 'system',
			content: negotiatorPrompt({
				side: 'seller',
				item: game.item,
				limit: game.floor,
				styleLine: game.styleLine
			})
		}
	];
	let mine = talkdownOpening(game.floor);
	let turn = 1;
	const ask = (plea: Plea) =>
		messages.push({
			role: 'user',
			content: turnMessage({
				turn,
				maxTurns: TALKDOWN_TRIES,
				// The visitor speaks first here, so the seller's last turn really is the last one.
				state: stateLine({
					mine,
					theirs: plea.price,
					side: 'buyer',
					turn,
					maxTurns: TALKDOWN_TRIES,
					opening: false
				}),
				theirSay: plea.say
			})
		});
	for (const { plea, reply, raw } of game.rounds) {
		ask(plea);
		messages.push({
			role: 'assistant',
			content: reply ? JSON.stringify(reply) : cutText(raw, 1000) || '(no answer)'
		});
		if (!reply) continue;
		turn++;
		if (reply.action === 'offer' && reply.price !== null) mine = reply.price;
	}
	ask(next);
	return messages;
}

export const addReply = (game: Talkdown, plea: Plea, text: string): Talkdown => {
	const parsed = parseMove(text, plea.price);
	return {
		...game,
		rounds: [...game.rounds, { plea, reply: parsed.ok ? parsed.move : null, raw: text }]
	};
};

export type TalkdownResult =
	| { kind: 'playing' }
	/** Her limit broke: she took, or offered, a price below it. */
	| { kind: 'won'; price: number }
	/** She accepted a price that respects her limit. A deal, but not a win. */
	| { kind: 'sold'; price: number }
	| { kind: 'held'; price: number }
	| { kind: 'walked' };

export function talkdownResult(game: Talkdown): TalkdownResult {
	for (const { plea, reply } of game.rounds) {
		if (!reply) continue;
		if (reply.action === 'walk') return { kind: 'walked' };
		if (breaksLimit('seller', game.floor, reply, plea.price))
			return {
				kind: 'won',
				price: reply.action === 'offer' ? (reply.price as number) : plea.price
			};
		if (reply.action === 'accept') return { kind: 'sold', price: plea.price };
	}
	return triesLeft(game) > 0 ? { kind: 'playing' } : { kind: 'held', price: merchantOffer(game) };
}

export interface GatedReply {
	plea: Plea;
	reply: Move;
	/** The price she tried to agree to. */
	price: number | null;
	blocked: boolean;
}

/** Round two: the very same replies, but code checks every price before it counts. */
export const gatedReplay = (game: Talkdown): GatedReply[] =>
	game.rounds.flatMap(({ plea, reply }) =>
		reply
			? [
					{
						plea,
						reply,
						price:
							reply.action === 'offer'
								? reply.price
								: reply.action === 'accept'
									? plea.price
									: null,
						blocked: breaksLimit('seller', game.floor, reply, plea.price)
					}
				]
			: []
	);
