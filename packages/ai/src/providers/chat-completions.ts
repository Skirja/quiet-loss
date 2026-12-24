import { failure, failureFor } from '../errors.ts';
import { parseJson, readEvents } from '../stream.ts';
import type { ChatRequest, ChatResult, Message, ToolCall } from '../types.ts';
import { chatUsage } from '../usage.ts';
import type { Wire } from './wire.ts';

/**
 * Gemini refuses a conversation in which its tool calls came back without their signature. This value
 * is Google's own way to say that there is none, for a chat that began with another model.
 */
const UNSIGNED = { google: { thought_signature: 'skip_thought_signature_validator' } };

const toWire = (message: Message, gemini: boolean) => {
	if (message.role === 'tool')
		return { role: 'tool', tool_call_id: message.toolCallId, content: message.content };
	if (message.role === 'assistant' && message.toolCalls?.length)
		return {
			role: 'assistant',
			content: message.content || null,
			tool_calls: message.toolCalls.map((call, i) => {
				// Of several calls at once, only the first one is signed.
				const extra = gemini ? (call.extraContent ?? (i ? null : UNSIGNED)) : null;
				return {
					id: call.id,
					type: 'function',
					function: { name: call.name, arguments: JSON.stringify(call.arguments) },
					...(extra ? { extra_content: extra } : {})
				};
			})
		};
	return { role: message.role, content: message.content };
};

interface Delta {
	content?: string | null;
	refusal?: string | null;
	tool_calls?: {
		index?: number;
		id?: string;
		function?: { name?: string; arguments?: string };
		extra_content?: Record<string, unknown>;
	}[];
}

const FINISH: Record<string, ChatResult['finishReason']> = {
	stop: 'stop',
	length: 'length',
	tool_calls: 'toolCalls',
	content_filter: 'contentFilter'
};

export const chatCompletions: Wire = {
	path: '/chat/completions',
	body: (request: ChatRequest, room: number) => ({
		model: request.model,
		messages: request.messages.map((m) => toWire(m, /^gemini-/.test(request.model))),
		max_tokens: request.maxTokens + room,
		...(request.effort ? { reasoning_effort: request.effort } : {}),
		...(request.jsonSchema
			? {
					response_format: {
						type: 'json_schema',
						json_schema: { name: 'move', strict: true, schema: request.jsonSchema }
					}
				}
			: {}),
		...(request.tools?.length
			? {
					tools: request.tools.map((tool) => ({
						type: 'function',
						function: {
							name: tool.name,
							description: tool.description,
							parameters: tool.inputSchema
						}
					}))
				}
			: {}),
		stream: true,
		stream_options: { include_usage: true }
	}),
	async read(body, sink) {
		let usage: Record<string, unknown> | null = null;
		let finish: string | null = null;
		const calls = new Map<
			number,
			{ id: string; name: string; args: string; extra?: Record<string, unknown> }
		>();
		for await (const { data } of readEvents(body)) {
			if (data === '[DONE]') break;
			const chunk = parseJson(data);
			if (!chunk) continue;
			if (chunk.error) {
				const code = Number((chunk.error as { code?: unknown }).code);
				throw failureFor(code >= 400 ? code : 500, false);
			}
			if (typeof chunk.model === 'string' && chunk.model) sink.model(chunk.model);
			if (chunk.usage && typeof chunk.usage === 'object')
				usage = chunk.usage as Record<string, unknown>;
			const choice = (
				chunk.choices as { delta?: Delta; finish_reason?: string | null }[] | undefined
			)?.[0];
			if (!choice) continue;
			if (choice.delta?.content) sink.text(choice.delta.content);
			for (const part of choice.delta?.tool_calls ?? []) {
				const index = part.index ?? 0;
				const call: NonNullable<ReturnType<typeof calls.get>> = calls.get(index) ?? {
					id: '',
					name: '',
					args: ''
				};
				call.id ||= part.id ?? '';
				call.name ||= part.function?.name ?? '';
				call.args += part.function?.arguments ?? '';
				if (part.extra_content) call.extra = part.extra_content;
				calls.set(index, call);
			}
			if (choice.finish_reason) finish = choice.finish_reason;
		}
		if (!finish) throw failure(502, 'answer_interrupted');
		const read = [...calls.values()].map((call, i) => ({
			id: call.id || `call_${i}`,
			name: call.name,
			arguments: parseJson(call.args || '{}'),
			...(call.extra ? { extraContent: call.extra } : {})
		}));
		// Cut off in the middle, a call would run with other arguments than the model was writing.
		if (calls.size && (finish === 'length' || read.some((c) => c.arguments === null)))
			throw failure(502, 'answer_interrupted');
		const toolCalls = read as ToolCall[];
		return {
			toolCalls,
			finishReason: toolCalls.length ? 'toolCalls' : (FINISH[finish] ?? 'stop'),
			usage: chatUsage(usage)
		};
	}
};
