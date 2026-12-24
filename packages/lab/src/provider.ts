import { AiError, streamChat, type Account, type ChatResult, type Fetch } from '@quiet-loss/ai';
import { parseMove, parseNarration, type Negotiator, type View } from '@quiet-loss/engine';
import type { Call } from './record.ts';

/** Stop the whole lab. Trying again would be wrong, not just useless. */
export class StopLab extends Error {
	override readonly name = 'StopLab';
}

export interface ModelSettings {
	id: string;
	effort: string | null;
	thinks: boolean;
	price: { input: number | null; cacheRead: number | null; output: number | null } | null;
}

export interface ProviderOptions {
	account: Account;
	model: ModelSettings;
	conversation: string;
	calls: Call[];
	/** Called for a 429, so the runner can slow down or wait for the plan to reset. */
	onLimit: (error: AiError) => Promise<void>;
	fetch?: Fetch;
	sleep?: (ms: number) => Promise<void>;
	timeoutMs?: number;
}

export const MAX_TOKENS = 700;
const NETWORK_TRIES = 3;
const LIMIT_WAITS = 12;
const PLAN_POCKETS = ['go', 'go-plus', 'go-teams', 'free'];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function costOf(result: ChatResult, price: ModelSettings['price']): number | null {
	const { usage } = result;
	if (usage.list_usd !== null) return usage.list_usd;
	if (!price || usage.input === null || usage.output === null) return null;
	return (
		(usage.input * (price.input ?? 0) +
			(usage.cache_read ?? 0) * (price.cacheRead ?? price.input ?? 0) +
			usage.output * (price.output ?? 0)) /
		1e6
	);
}

/** Asks an OpenAI-compatible provider. JSON is requested only in the prompt, for every model. */
export class ProviderNegotiator implements Negotiator {
	readonly #options: ProviderOptions;
	constructor(options: ProviderOptions) {
		this.#options = options;
	}

	async next(view: View, signal: AbortSignal) {
		const { account, model, conversation, calls, onLimit, sleep = wait } = this.#options;
		let network = 0;
		let limits = 0;
		for (;;) {
			const started = performance.now();
			try {
				const result = await streamChat(
					account,
					{
						model: model.id,
						messages: view.messages.map((m) => ({ role: m.role, content: m.content })),
						maxTokens: MAX_TOKENS,
						conversation,
						effort: model.effort,
						thinks: model.thinks
					},
					{
						signal: AbortSignal.any([
							signal,
							AbortSignal.timeout(this.#options.timeoutMs ?? 60_000)
						]),
						...(this.#options.fetch ? { fetch: this.#options.fetch } : {})
					}
				);
				const { usage } = result;
				const readable = parseMove(result.text, 1).ok || parseNarration(result.text) !== null;
				calls.push({
					side: view.side,
					turn: view.turn,
					attempt: view.attempt,
					returned_model: result.model,
					provider: account.provider,
					in: usage.input,
					out: usage.output,
					reasoning: usage.reasoning,
					cache_read: usage.cache_read,
					cache_write_5m: usage.cache_write_5m,
					cache_write_1h: usage.cache_write_1h,
					usd: costOf(result, model.price),
					ms: Math.round(performance.now() - started),
					tries: network + 1,
					finish: result.finishReason,
					...(readable ? {} : { unread: result.text.slice(0, 600) })
				});
				if (usage.billing && !PLAN_POCKETS.includes(usage.billing))
					throw new StopLab(`Calls are being paid from "${usage.billing}" instead of the plan.`);
				return { text: result.text };
			} catch (error) {
				if (error instanceof StopLab || signal.aborted) throw error;
				if (error instanceof AiError) {
					if (error.status === 401 || error.status === 402 || error.status === 403)
						throw new StopLab(
							`${model.id}: ${error.message} (${error.status}, ${error.reason ?? 'no reason given'})`
						);
					if (error.status === 429) {
						if (++limits > LIMIT_WAITS) throw error;
						await onLimit(error);
						continue;
					}
					if (error.status === 400 || error.status === 404 || error.status === 413)
						throw new StopLab(
							`${model.id}: ${error.message} (${error.status}, ${error.reason ?? 'no reason given'})`
						);
				}
				// A cut-off stream, a timeout or a provider hiccup.
				if (++network >= NETWORK_TRIES) throw error;
				await sleep(2000 * 3 ** (network - 1));
			}
		}
	}
}
