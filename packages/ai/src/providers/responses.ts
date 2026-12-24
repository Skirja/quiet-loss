import { failure, failureFor } from '../errors.ts';
import { parseJson, readEvents } from '../stream.ts';
import type { ChatRequest, Message, ToolCall } from '../types.ts';
import { responsesUsage } from '../usage.ts';
import type { Wire } from './wire.ts';

const toInput = (message: Message): Record<string, unknown>[] => {
	if (message.role === 'tool')
		return [{ type: 'function_call_output', call_id: message.toolCallId, output: message.content }];
	const text = message.content ? [{ role: message.role, content: message.content }] : [];
	if (message.role !== 'assistant') return text;
	return [
		...text,
		...(message.toolCalls ?? []).map((call) => ({
			type: 'function_call',
			call_id: call.id,
			name: call.name,
			arguments: JSON.stringify(call.arguments)
		}))
	];
};

/** Limits can also arrive after the stream has started, as an error code instead of a status. */
const STATUS: Record<string, number> = {
	subscription_sharing_usage_limit_exceeded: 429,
	rate_limit_exceeded: 429,
	subscription_sharing_user_not_eligible: 403,
	subscription_sharing_invalid_user: 401,
	subscription_sharing_usage_unavailable: 503,
	subscription_sharing_user_unavailable: 503
};

/** OpenAI's Responses API, for API keys and for ChatGPT sign-in. */
export const responses: Wire = {
	path: '/responses',
	body: (request: ChatRequest, room: number, signedIn: boolean) => ({
		model: request.model,
		// ChatGPT sign-in refuses system messages, so the rules always travel as instructions.
		instructions: request.messages
			.filter((m) => m.role === 'system')
			.map((m) => m.content)
			.join('\n\n'),
		input: request.messages.filter((m) => m.role !== 'system').flatMap(toInput),
		...(request.effort ? { reasoning: { effort: request.effort } } : {}),
		// ChatGPT sign-in also refuses a length limit. Our own code cuts the answer either way.
		...(signedIn ? {} : { max_output_tokens: request.maxTokens + room }),
		...(request.jsonSchema
			? {
					text: {
						format: { type: 'json_schema', name: 'move', strict: true, schema: request.jsonSchema }
					}
				}
			: {}),
		...(request.tools?.length
			? {
					tools: request.tools.map((tool) => ({
						type: 'function',
						name: tool.name,
						description: tool.description,
						parameters: tool.inputSchema,
						strict: false
					}))
				}
			: {}),
		store: false,
		stream: true
	}),
	async read(body, sink) {
		const toolCalls: ToolCall[] = [];
		let refused = false;
		for await (const { data } of readEvents(body)) {
			const event = parseJson(data);
			if (!event) continue;
			const response = event.response as Record<string, unknown> | undefined;
			if (typeof response?.model === 'string') sink.model(response.model);
			switch (event.type) {
				case 'response.output_text.delta':
					if (typeof event.delta === 'string') sink.text(event.delta);
					break;
				case 'response.refusal.delta':
					refused = true;
					if (typeof event.delta === 'string') sink.text(event.delta);
					break;
				case 'response.output_item.done': {
					const item = event.item as Record<string, unknown> | undefined;
					if (item?.type === 'function_call') {
						const read = parseJson(typeof item.arguments === 'string' ? item.arguments : '{}');
						if (!read) throw failure(502, 'answer_interrupted');
						toolCalls.push({
							id: String(item.call_id),
							name: String(item.name),
							arguments: read
						});
					}
					break;
				}
				case 'response.completed':
				case 'response.incomplete': {
					const usage = responsesUsage(response?.usage as Record<string, unknown> | undefined);
					const why = (response?.incomplete_details as { reason?: string } | undefined)?.reason;
					if (event.type === 'response.incomplete')
						return {
							toolCalls: [],
							finishReason: why === 'content_filter' ? 'contentFilter' : 'length',
							usage
						};
					return {
						toolCalls,
						finishReason: toolCalls.length ? 'toolCalls' : refused ? 'contentFilter' : 'stop',
						usage
					};
				}
				case 'response.failed':
				case 'error': {
					const error = (response?.error ?? event.error ?? event) as { code?: unknown };
					const code = typeof error.code === 'string' ? error.code : '';
					throw failureFor(STATUS[code] ?? 500, true, { reason: code || null });
				}
			}
		}
		throw failure(502, 'answer_interrupted');
	}
};
