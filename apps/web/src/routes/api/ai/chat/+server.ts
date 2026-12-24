import {
	cacheWritten,
	failure,
	isAbort,
	streamChat,
	totalInput,
	AiError,
	type ChatEvent,
	type ChatResult
} from '@quiet-loss/ai';
import { MOVE_SCHEMA } from '@quiet-loss/engine';
import { isHttpError } from '@sveltejs/kit';
import { readAccount } from '#lib/server/account-cookie.js';
import {
	asAccount,
	chosenModel,
	errorResponse,
	freshAccount,
	limitName
} from '#lib/server/accounts.js';
import { readBody } from '#lib/server/body.js';
import {
	asMessages,
	asTools,
	ChatBody,
	MAX_BODY,
	MAX_LAB_BODY,
	MAX_TOKENS,
	purposeOf,
	tooLong
} from '#lib/server/chat-request.js';
import { providerFetch } from '#lib/server/outbound.js';
import { allowed } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

/** Its own function on Vercel, because only this one may be ended when the visitor leaves (vite.config.ts). */
export const config = { maxDuration: 120 };

/** One answer at a time per account. Best effort: each server instance only knows its own. */
const busy = new Set<string>();
const OPEN_AFTER_MS = 500;
const refuse = (status: number, code: string, message: string) =>
	Response.json({ error: { status, code, message } }, { status });

const toResponse = (result: ChatResult) => {
	const input = totalInput(result.usage);
	return {
		message: {
			role: 'assistant',
			content: result.text,
			...(result.toolCalls.length ? { toolCalls: result.toolCalls } : {})
		},
		finishReason: result.finishReason,
		model: result.model,
		...(input !== null && result.usage.output !== null
			? {
					usage: {
						inputTokens: input,
						outputTokens: result.usage.output,
						cachedInputTokens: result.usage.cache_read ?? 0
					}
				}
			: {}),
		// AI Connect has no field for these. null means the provider did not report them.
		meta: {
			cacheRead: result.usage.cache_read,
			cacheWrite: cacheWritten(result.usage),
			reasoning: result.usage.reasoning
		}
	};
};

export const POST: RequestHandler = async ({ request, cookies, url, getClientAddress }) => {
	let body: ChatBody;
	try {
		body = await readBody(request, ChatBody, MAX_LAB_BODY, (b) =>
			purposeOf(b) === 'lab' ? MAX_LAB_BODY : MAX_BODY
		);
	} catch (error) {
		if (isHttpError(error, 413)) return errorResponse(failure(413, 'conversation_too_long'));
		throw error;
	}
	const purpose = purposeOf(body);
	if (!purpose)
		return refuse(
			400,
			'provider_refused',
			'This server only passes on questions from its own rooms.'
		);
	if (tooLong(body))
		return purpose === 'lab'
			? errorResponse(failure(413, 'conversation_too_long'))
			: refuse(400, 'provider_refused', 'This is longer than anything our rooms send.');
	const stored = readAccount(cookies, url);
	if (!stored) return errorResponse(failure(401, 'account_signed_out'));
	const name = limitName(stored);
	if (busy.has(name)) return refuse(429, 'site_busy', 'Another answer is still being written.');

	busy.add(name);
	const stop = new AbortController();
	const release = () => busy.delete(name);
	const cancel = () => stop.abort(new DOMException('Stopped', 'AbortError'));
	request.signal.addEventListener('abort', cancel, { once: true });
	const started = Date.now();
	const log = (status: number, model: string, result?: ChatResult) =>
		console.log(
			JSON.stringify({
				at: new Date(started).toISOString(),
				ai: stored.provider,
				model,
				status,
				ms: Date.now() - started,
				in: result?.usage.input,
				out: result?.usage.output,
				cache_read: result?.usage.cache_read
			})
		);

	try {
		if (
			!(await allowed('ai', name, 60, 3600)) ||
			!(await allowed('ai-address', getClientAddress(), 240, 3600))
		) {
			release();
			return refuse(429, 'site_busy', 'That is a lot of questions for one hour. Try again later.');
		}
		const account = await freshAccount(stored, cookies, url);
		const { model } = await chosenModel(account);

		const encoder = new TextEncoder();
		let send: (line: object) => void = () => undefined;
		const waiting: ChatEvent[] = [];
		let live = false;
		let begin: () => void = () => undefined;
		const first = new Promise<void>((resolve) => (begin = resolve));
		const answer = streamChat(
			asAccount(account),
			{
				model: model.id,
				messages: asMessages(body),
				maxTokens: Math.min(body.options?.maxTokens ?? MAX_TOKENS, MAX_TOKENS),
				conversation: body.conversation,
				effort: model.effort,
				thinks: model.thinks,
				canDisableThinking: model.canDisableThinking,
				// Always our own schema. The caller only says whether it wants JSON.
				jsonSchema:
					purpose === 'haggle' && body.options?.responseFormat && model.json ? MOVE_SCHEMA : null,
				...(purpose === 'lab' ? { tools: asTools(body) } : {})
			},
			{
				fetch: providerFetch,
				signal: AbortSignal.any([stop.signal, AbortSignal.timeout(90_000)]),
				onEvent: (event) => {
					if (live) send({ event });
					else waiting.push(event);
					begin();
				}
			}
		);
		// Until the first word arrives a failure can still have its own status code.
		// Not for long, though: Node only notices that the visitor pressed Stop once a reply is open.
		await Promise.race([first, answer, new Promise((go) => setTimeout(go, OPEN_AFTER_MS))]);

		const stream = new ReadableStream<Uint8Array>({
			async start(controller) {
				send = (line) => {
					try {
						controller.enqueue(encoder.encode(JSON.stringify(line) + '\n'));
					} catch {
						// The visitor has left. cancel() below stops the provider.
					}
				};
				// An empty line right away. Some servers in between only notice that the visitor left once
				// something has been sent, and the provider would then keep writing for nobody.
				controller.enqueue(encoder.encode('\n'));
				for (const event of waiting) send({ event });
				live = true;
				try {
					const result = await answer;
					send({ result: toResponse(result) });
					log(200, result.model, result);
				} catch (error) {
					const known = error instanceof AiError ? error : failure(502, 'answer_interrupted');
					if (!isAbort(error, stop.signal))
						send({ error: { status: known.status, code: known.code, message: known.message } });
					log(isAbort(error, stop.signal) ? 499 : known.status, model.id);
				} finally {
					release();
					try {
						controller.close();
					} catch {
						// Already closed by the visitor.
					}
				}
			},
			cancel
		});
		return new Response(stream, {
			headers: {
				'content-type': 'application/x-ndjson; charset=utf-8',
				'cache-control': 'no-store'
			}
		});
	} catch (error) {
		release();
		if (isAbort(error, stop.signal)) return new Response(null, { status: 499 });
		log(error instanceof AiError ? error.status : 502, stored.model ?? '');
		return errorResponse(error);
	}
};
