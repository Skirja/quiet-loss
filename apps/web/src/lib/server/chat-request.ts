import { LAB_RULES, LAB_TOOLS, NEGOTIATOR_RULES } from '@quiet-loss/engine';
import type { Message, ToolDefinition } from '@quiet-loss/ai';
import * as v from 'valibot';

/** One side of one negotiation. */
export const MAX_BODY = 32 * 1024;
/** Ask the Lab sends the whole chat with every tool result again, each time. */
export const MAX_LAB_BODY = 512 * 1024;
export const MAX_TOKENS = 700;

const text = (max: number) => v.pipe(v.string(), v.maxLength(max));
const name = v.picklist(LAB_TOOLS);
/** In the history a model may have asked for a tool that does not exist. It has to read that answer. */
const anyName = text(200);
const args = v.record(v.string(), v.unknown());

const Entry = v.variant('role', [
	v.object({ role: v.literal('system'), content: text(12_000) }),
	v.object({ role: v.literal('user'), content: text(MAX_LAB_BODY) }),
	v.object({
		role: v.literal('assistant'),
		content: text(8000),
		toolCalls: v.optional(
			v.pipe(
				v.array(
					v.object({
						id: text(200),
						name: anyName,
						arguments: args,
						extraContent: v.optional(args)
					})
				),
				// The chat runs eight at most, and tells the model so about the rest.
				v.maxLength(64)
			)
		)
	}),
	v.object({ role: v.literal('tool'), toolCallId: text(200), name: anyName, content: text(24_000) })
]);

export const ChatBody = v.object({
	messages: v.pipe(v.array(Entry), v.minLength(2), v.maxLength(400)),
	tools: v.optional(
		v.pipe(
			v.array(v.object({ name, description: text(1000), inputSchema: args })),
			v.maxLength(LAB_TOOLS.length)
		)
	),
	options: v.optional(
		v.object({
			maxTokens: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
			responseFormat: v.optional(v.object({ type: v.literal('json') }))
		})
	),
	conversation: v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]{8,80}$/))
});
export type ChatBody = v.InferOutput<typeof ChatBody>;

/** Longer than anything our own rooms send. */
export const tooLong = ({ messages }: ChatBody): boolean =>
	messages.some((m) => m.role === 'user' && m.content.length > 8000);

/**
 * This server is not a general way to reach a visitor's AI. It passes on a request only when it
 * starts with one of our own rule blocks, and tools only for Ask the Lab.
 */
export function purposeOf({ messages, tools }: ChatBody): 'haggle' | 'lab' | null {
	const [first, ...rest] = messages;
	if (first?.role !== 'system' || rest.some((m) => m.role === 'system')) return null;
	const usesTools = Boolean(tools?.length) || rest.some((m) => m.role === 'tool');
	if (first.content.includes(LAB_RULES)) return 'lab';
	if (first.content.startsWith(NEGOTIATOR_RULES) && !usesTools) return 'haggle';
	return null;
}

export const asMessages = (body: ChatBody): Message[] => body.messages;
export const asTools = (body: ChatBody): ToolDefinition[] | undefined => body.tools;
