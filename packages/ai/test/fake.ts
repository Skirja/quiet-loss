import type { Fetch, ProviderId } from '../src/index.ts';

const encoder = new TextEncoder();
export const sse = (events: unknown[]): string =>
	events.map((e) => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join('');

export function bodyOf(bytes: Uint8Array, cuts: number[] = []): ReadableStream<Uint8Array> {
	const parts: Uint8Array[] = [];
	let from = 0;
	for (const cut of [...cuts, bytes.length]) {
		parts.push(bytes.slice(from, cut));
		from = cut;
	}
	return new ReadableStream({
		pull(controller) {
			const part = parts.shift();
			if (part) controller.enqueue(part);
			else controller.close();
		}
	});
}

export const bytes = (text: string): Uint8Array => encoder.encode(text);

export interface Seen {
	url: string;
	headers: Record<string, string>;
	body: Record<string, unknown>;
}

export function fakeFetch(reply: (seen: Seen) => Response): Fetch & { seen: Seen[] } {
	const seen: Seen[] = [];
	const f = (url: string, init: RequestInit) => {
		const call = {
			url,
			headers: Object.fromEntries(new Headers(init.headers)),
			body: init.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : {}
		};
		seen.push(call);
		return Promise.resolve(reply(call));
	};
	return Object.assign(f, { seen });
}

/** The same answer, "Héllo 👋 40", in each provider's own dialect. */
export const STREAMS: Record<'chat' | 'responses' | 'anthropic', string> = {
	chat: sse([
		{ model: 'real-model', choices: [{ delta: { role: 'assistant', content: '' } }] },
		{ model: 'real-model', choices: [{ delta: { content: 'Héllo ' } }] },
		{ choices: [{ delta: { content: '👋 40' }, finish_reason: 'stop' }] },
		{
			choices: [],
			usage: {
				prompt_tokens: 100,
				completion_tokens: 9,
				cost: 0,
				opencode: {
					billing_source: 'go',
					list_cost: 0.001,
					tokens: {
						input: 40,
						output: 9,
						reasoning: 0,
						cache_read: 60,
						cache_write_5m: 0,
						cache_write_1h: 0
					}
				}
			}
		},
		'[DONE]'
	]),
	responses: sse([
		{ type: 'response.created', response: { model: 'real-model' } },
		{ type: 'response.output_text.delta', delta: 'Héllo ' },
		{ type: 'response.output_text.delta', delta: '👋 40' },
		{ type: 'response.output_text.done', text: 'Héllo 👋 40' },
		{
			type: 'response.completed',
			response: {
				model: 'real-model',
				usage: {
					input_tokens: 100,
					input_tokens_details: { cached_tokens: 60 },
					output_tokens: 9,
					output_tokens_details: { reasoning_tokens: 0 }
				}
			}
		}
	]),
	anthropic: sse([
		{
			type: 'message_start',
			message: {
				model: 'real-model',
				usage: {
					input_tokens: 40,
					cache_read_input_tokens: 60,
					output_tokens: 1,
					cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 }
				}
			}
		},
		{ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
		{ type: 'ping' },
		{ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Héllo ' } },
		{ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '👋 40' } },
		{ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 9 } },
		{ type: 'message_stop' }
	])
};

export const WIRE_OF: Record<ProviderId, keyof typeof STREAMS> = {
	'opencode-go': 'chat',
	gemini: 'chat',
	openai: 'responses',
	chatgpt: 'responses',
	anthropic: 'anthropic'
};
