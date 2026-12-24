import {
	MOVE_SCHEMA,
	type Negotiator,
	type RawAnswer,
	type StopSignal,
	type View
} from '@quiet-loss/engine';
import type { Answer } from './connect.svelte.js';
import { ai } from './connect.svelte.js';

/** Lets the visitor's own AI play one side. The engine decides what its answers are worth. */
export class SessionNegotiator implements Negotiator {
	readonly #conversation = crypto.randomUUID();
	readonly #onAnswer: ((answer: Answer) => void) | undefined;
	constructor(onAnswer?: (answer: Answer) => void) {
		this.#onAnswer = onAnswer;
	}
	async next(view: View, signal: StopSignal): Promise<RawAnswer> {
		const answer = await ai.ask({
			messages: view.messages.map(({ role, content }) => ({ role, content })),
			conversation: this.#conversation,
			schema: MOVE_SCHEMA,
			signal: signal as AbortSignal
		});
		this.#onAnswer?.(answer);
		return { text: answer.text };
	}
}
