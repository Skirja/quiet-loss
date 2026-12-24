import { AiError, failure, failureFor, isAbort, reasonOf, retryAfter } from './errors.ts';
import { anthropic } from './providers/anthropic.ts';
import { chatCompletions } from './providers/chat-completions.ts';
import { authHeaders, PROVIDERS, USER_AGENT } from './providers/info.ts';
import { responses } from './providers/responses.ts';
import { emptyUsage } from './types.ts';
import type { Account, CallOptions, ChatRequest, ChatResult } from './types.ts';

const WIRES = { chat: chatCompletions, responses, anthropic };

/** Hidden reasoning is billed as output, so a model that cannot stop thinking needs more room. */
export const REASONING_ROOM = 3000;

/** ChatGPT sign-in accepts no length limit, so every answer is also cut here. */
const CHARS_PER_TOKEN = 8;
class LongEnough extends Error {}

/** One request, one answer. Never retries: the caller decides what an answer is worth. */
export async function streamChat(
	account: Account,
	request: ChatRequest,
	options: CallOptions = {}
): Promise<ChatResult> {
	const { signal, onEvent } = options;
	const info = PROVIDERS[account.provider];
	const wire = WIRES[info.wire];
	const chatGpt = account.provider === 'chatgpt';
	const signedIn = account.signedIn ?? chatGpt;
	signal?.throwIfAborted();

	let text = '';
	let model = '';
	let started = false;
	const start = () => {
		if (started) return;
		started = true;
		onEvent?.({ kind: 'start', providerName: info.name, model: model || request.model });
	};

	try {
		const response = await (options.fetch ?? fetch)(
			`${options.baseUrl ?? info.baseUrl}${wire.path}`,
			{
				method: 'POST',
				headers: {
					...authHeaders(account),
					'content-type': 'application/json',
					accept: 'text/event-stream',
					'user-agent': USER_AGENT,
					...(account.provider === 'opencode-go'
						? { 'x-opencode-session': request.conversation }
						: {})
				},
				body: JSON.stringify(wire.body(request, request.thinks ? REASONING_ROOM : 0, chatGpt)),
				// A provider that answers with a redirect must not receive the key a second time.
				redirect: 'error',
				signal: signal ?? null
			}
		);
		if (!response.ok || !response.body) {
			const body = (await response.text().catch(() => '')).slice(0, 4000);
			throw failureFor(response.ok ? 502 : response.status, signedIn, {
				reason: reasonOf(body),
				retryAfterMs: retryAfter(response.headers.get('retry-after'), Date.now())
			});
		}
		const end = await wire
			.read(response.body, {
				model: (name) => (model ||= name),
				text: (delta) => {
					start();
					text += delta;
					onEvent?.({ kind: 'text', delta });
					if (text.length > request.maxTokens * CHARS_PER_TOKEN) throw new LongEnough();
				}
			})
			.catch((error: unknown) => {
				// Leaving the reader closes the connection, so the provider stops writing too.
				if (!(error instanceof LongEnough)) throw error;
				return { toolCalls: [], finishReason: 'length' as const, usage: emptyUsage() };
			});
		start();
		return { text, model: model || request.model, providerName: info.name, ...end };
	} catch (error) {
		// Stop can land anywhere, even in the middle of reading. It is never a provider failure.
		if (isAbort(error, signal)) throw signal?.reason ?? error;
		if (error instanceof AiError) throw error;
		throw failure(502, started ? 'answer_interrupted' : 'provider_unreachable');
	}
}
