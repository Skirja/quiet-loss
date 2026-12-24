import { failure, failureFor } from '../errors.ts';
import { parseJson, readEvents } from '../stream.ts';
import type { ChatRequest, ChatResult, Message, ToolCall } from '../types.ts';
import { anthropicUsage } from '../usage.ts';
import type { Wire } from './wire.ts';

/** Tool results travel inside user messages, and neighbours with the same role are merged. */
function toMessages(messages: Message[]) {
	const out: { role: 'user' | 'assistant'; content: Record<string, unknown>[] }[] = [];
	for (const message of messages) {
		if (message.role === 'system') continue;
		const role = message.role === 'assistant' ? 'assistant' : 'user';
		const content: Record<string, unknown>[] = [];
		if (message.role === 'tool')
			content.push({
				type: 'tool_result',
				tool_use_id: message.toolCallId,
				content: message.content
			});
		else if (message.content) content.push({ type: 'text', text: message.content });
		if (message.role === 'assistant')
			for (const call of message.toolCalls ?? [])
				content.push({ type: 'tool_use', id: call.id, name: call.name, input: call.arguments });
		const last = out.at(-1);
		if (last?.role === role) last.content.push(...content);
		else if (content.length) out.push({ role, content });
	}
	return out;
}

const FINISH: Record<string, ChatResult['finishReason']> = {
	end_turn: 'stop',
	stop_sequence: 'stop',
	max_tokens: 'length',
	tool_use: 'toolCalls',
	refusal: 'contentFilter'
};

const STATUS: Record<string, number> = {
	authentication_error: 401,
	billing_error: 402,
	permission_error: 403,
	not_found_error: 404,
	request_too_large: 413,
	rate_limit_error: 429
};

export const anthropic: Wire = {
	path: '/messages',
	body: (request: ChatRequest, room: number) => ({
		model: request.model,
		max_tokens: request.maxTokens + room,
		system: request.messages
			.filter((m) => m.role === 'system')
			.map((m) => m.content)
			.join('\n\n'),
		messages: toMessages(request.messages),
		...(request.canDisableThinking === false
			? { output_config: { effort: 'low' } }
			: { thinking: { type: 'disabled' } }),
		cache_control: { type: 'ephemeral' },
		...(request.tools?.length
			? {
					tools: request.tools.map((tool) => ({
						name: tool.name,
						description: tool.description,
						input_schema: tool.inputSchema
					}))
				}
			: {}),
		stream: true
	}),
	async read(body, sink) {
		let start: Record<string, unknown> | undefined;
		let delta: Record<string, unknown> | undefined;
		let stop: string | null = null;
		const calls = new Map<number, { id: string; name: string; json: string }>();
		for await (const { data } of readEvents(body)) {
			const event = parseJson(data);
			if (!event) continue;
			if (event.type === 'message_start') {
				const message = event.message as { model?: string; usage?: Record<string, unknown> };
				start = message.usage;
				if (message.model) sink.model(message.model);
			} else if (event.type === 'content_block_start') {
				const block = event.content_block as { type?: string; id?: string; name?: string };
				if (block.type === 'tool_use')
					calls.set(event.index as number, {
						id: block.id ?? '',
						name: block.name ?? '',
						json: ''
					});
			} else if (event.type === 'content_block_delta') {
				const part = event.delta as { type?: string; text?: string; partial_json?: string };
				if (part.type === 'text_delta' && part.text) sink.text(part.text);
				const call = calls.get(event.index as number);
				if (part.type === 'input_json_delta' && call) call.json += part.partial_json ?? '';
			} else if (event.type === 'message_delta') {
				stop = (event.delta as { stop_reason?: string | null }).stop_reason ?? stop;
				delta = event.usage as Record<string, unknown> | undefined;
			} else if (event.type === 'message_stop') {
				const read = [...calls.values()].map((call) => ({
					id: call.id,
					name: call.name,
					arguments: parseJson(call.json || '{}')
				}));
				// Cut off in the middle, a call would run with other arguments than the model was writing.
				if (read.length && (stop !== 'tool_use' || read.some((c) => c.arguments === null)))
					throw failure(502, 'answer_interrupted');
				const toolCalls = read as ToolCall[];
				return {
					toolCalls,
					finishReason: FINISH[stop ?? ''] ?? 'stop',
					usage: anthropicUsage(start, delta)
				};
			} else if (event.type === 'error') {
				const type = (event.error as { type?: string } | undefined)?.type ?? '';
				throw failureFor(STATUS[type] ?? 500, false, { reason: type || null });
			}
		}
		throw failure(502, 'answer_interrupted');
	}
};
