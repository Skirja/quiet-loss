// The site's own account (OpenCode, ChatGPT, API keys) offered to AI Connect as a wallet, following
// https://tensorpass.app/docs/protocol/wallet-provider. The key stays in a cookie this page can not read.
import { isFailureCode, WalletRequestError } from '@tensorpass/aiconnect';
import type {
	ChatEvent,
	ChatMessage,
	ChatResponse,
	ProviderSession,
	WalletChatParams,
	WalletLink,
	WalletProvider
} from '@tensorpass/aiconnect';

export interface AnswerMeta {
	cacheRead: number | null;
	cacheWrite: number | null;
	reasoning: number | null;
}
type SiteAnswer = ChatResponse & { meta?: AnswerMeta };
type OnEvent = (event: ChatEvent) => void;
interface Failure {
	message: string;
	status: number;
	code?: string;
}
type Line = { event: ChatEvent } | { result: SiteAnswer } | { error: Failure };

/** Finds out whether the account is really gone, and tells this wallet. Set by connect.svelte.ts. */
let recheck: () => Promise<void> = () => Promise.resolve(setLink({ connected: false }));
export const onRefused = (check: () => Promise<void>): void => void (recheck = check);

/** Renews a sign-in that is about to end. Answers with a code when it has ended instead. */
let renew: () => Promise<string | null> = () => Promise.resolve(null);
export const beforeAsking = (hook: () => Promise<string | null>): void => void (renew = hook);

/** Rejects as soon as the visitor presses Stop, while the work itself goes on. */
const unlessStopped = <T>(work: Promise<T>, signal?: AbortSignal): Promise<T> =>
	!signal
		? work
		: Promise.race([
				work,
				new Promise<never>((_, reject) => {
					const stop = () => reject(signal.reason as Error);
					if (signal.aborted) stop();
					else signal.addEventListener('abort', stop, { once: true });
				})
			]);

let link: WalletLink = { connected: false };
const listeners = new Set<(link: WalletLink) => void>();

// AI Connect has no field for a conversation id, but it hands `messages` over by reference.
const byMessages = new WeakMap<object, string>();
const bySystem = new Map<string, string>();

/** Marks these messages as one side of one negotiation, so the provider can reuse its cache. */
export function inConversation<T extends ChatMessage[]>(messages: T, id: string): T {
	byMessages.set(messages, id);
	return messages;
}

function conversationOf(messages: ChatMessage[]): string {
	const known = byMessages.get(messages);
	if (known) return known;
	// Ask the Lab: its guard puts a random mark in the system text, one per conversation.
	const system = messages.find((m) => m.role === 'system')?.content;
	const key = typeof system === 'string' ? system : '';
	const id = bySystem.get(key) ?? crypto.randomUUID();
	bySystem.set(key, id);
	return id;
}

const failure = ({ message, status, code }: Failure) =>
	new WalletRequestError(message, status, undefined, isFailureCode(code) ? code : undefined);

export async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<Line> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let rest = '';
	try {
		for (;;) {
			const { done, value } = await reader.read();
			rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
			const parts = rest.split('\n');
			rest = done ? '' : (parts.pop() ?? '');
			for (const part of parts) if (part.trim()) yield JSON.parse(part) as Line;
			if (done) return;
		}
	} finally {
		await reader.cancel().catch(() => undefined);
	}
}

async function chat(
	params: WalletChatParams,
	onEvent?: OnEvent,
	signal?: AbortSignal
): Promise<SiteAnswer> {
	const { messages, tools, options } = params;
	// In a request of its own, which Stop does not end. During the question, Stop could lose the new
	// sign-in on its way back, and the old one can't be renewed twice.
	const ended = await unlessStopped(renew(), signal);
	if (ended) throw failure({ message: 'The sign-in has ended', status: 401, code: ended });
	let started = false;
	try {
		const body = JSON.stringify({
			messages,
			tools,
			options,
			conversation: conversationOf(messages)
		});
		const ask = () =>
			fetch('/api/ai/chat', {
				method: 'POST',
				signal: signal ?? null,
				headers: { 'content-type': 'application/json' },
				body
			});
		let response = await ask();
		if (response.status === 429) {
			// Right after Stop the server may still be closing the last answer. Give it a second.
			const refusal = (await response
				.clone()
				.json()
				.catch(() => null)) as { error?: Failure } | null;
			if (refusal?.error?.code === 'site_busy') {
				await new Promise((resolve) => setTimeout(resolve, 1000));
				signal?.throwIfAborted();
				response = await ask();
			}
		}
		if (!response.ok || !response.body) {
			const body = (await response.json().catch(() => null)) as { error?: Failure } | null;
			throw failure(body?.error ?? { message: 'The request was refused', status: response.status });
		}
		for await (const line of readLines(response.body)) {
			if ('error' in line) throw failure(line.error);
			if ('result' in line) return line.result;
			started = true;
			onEvent?.(line.event);
		}
		throw failure({ message: 'The answer ended early', status: 502, code: 'answer_interrupted' });
	} catch (error) {
		// A stopped request rejects with the signal's own reason, as the protocol asks.
		signal?.throwIfAborted();
		if (error instanceof WalletRequestError) {
			if (error.status === 401) await recheck();
			throw error;
		}
		throw failure({
			message: 'The connection was lost',
			status: 502,
			code: started ? 'answer_interrupted' : 'provider_unreachable'
		});
	}
}

/** Only the server can delete the cookie. False means it is still there. */
export const forgetAccount = async (): Promise<boolean> =>
	(await fetch('/api/accounts', { method: 'DELETE' }).catch(() => null))?.ok === true;

export const siteWallet: WalletProvider = Object.freeze<WalletProvider>({
	isAIWallet: true,
	async request(method, params, onEvent, signal) {
		switch (method) {
			case 'status':
				return link;
			case 'connect':
				if (!link.connected)
					throw failure({ message: 'Choose an account first', status: 403, code: 'no_account' });
				return link;
			case 'disconnect':
				if (!(await forgetAccount()))
					throw failure({ message: 'The account is still connected', status: 502 });
				setLink({ connected: false });
				return link;
			case 'chat':
				return chat(params as WalletChatParams, onEvent, signal);
			default:
				throw failure({ message: `Unknown method: ${method}`, status: 404 });
		}
	},
	onLink(listener) {
		listeners.add(listener);
		return () => listeners.delete(listener);
	}
});

const announce = () => {
	if (link.connected)
		window.dispatchEvent(new CustomEvent('aiwallet:announce', { detail: siteWallet }));
};
let listening = false;

/**
 * The wallet announces itself only once an account is connected. Announcing earlier would hide the
 * free answers and the web sign-ins, because AI Connect stops offering them when a wallet exists.
 */
export function setLink(next: WalletLink): void {
	link = next;
	if (!listening) {
		listening = true;
		window.addEventListener('aiwallet:request', announce);
	}
	for (const listener of listeners) listener(next);
	announce();
}

/** For visitors whose real AI Wallet already holds the wallet slot: call the site's account directly. */
export const siteSession = (model: string): ProviderSession => ({
	providerId: 'quiet-loss',
	model,
	chat: ({ messages, tools, options, signal, onStart, onText }) =>
		chat(
			{ messages, ...(tools ? { tools } : {}), ...(options ? { options } : {}) },
			(event) =>
				event.kind === 'start'
					? onStart?.({ providerName: event.providerName, model: event.model })
					: onText?.(event.delta),
			signal
		)
});
