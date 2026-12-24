// The only file that knows AI Connect. Rooms see one state and one way to ask a question.
import type { ProviderId } from '@quiet-loss/ai';
import type {
	AiConnect,
	ChatMessage,
	ConnectionState,
	ProviderSession,
	WebAccountId
} from '@tensorpass/aiconnect';
import { PUBLIC_TENSORPASS_SITE_KEY } from '$app/env/public';
import type { AnswerMeta } from './site-wallet.js';

export type AiStatus = 'checking' | 'none' | 'ready' | 'busy' | 'ended' | 'error';
export type ChatGptWay = 'local' | 'local-move' | 'hosted' | 'ways';

export interface SiteAccount {
	provider: ProviderId;
	providerName: string;
	kind: 'key' | 'sso';
	model: { id: string; name: string } | null;
	replaced: string | null;
}
export interface Ways {
	enabled: boolean;
	chatgpt: ChatGptWay;
	keyPages: Record<string, string | null>;
}
export interface Answer {
	text: string;
	model: string;
	providerName: string;
	usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number } | null;
	meta: AnswerMeta | null;
}
export interface Ask {
	messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
	conversation: string;
	schema: Record<string, unknown>;
	signal: AbortSignal;
}

const CALLBACK = '/aiconnect/callback';
type Sdk = typeof import('@tensorpass/aiconnect');
type Wallet = typeof import('./site-wallet.js');

class Connection {
	#sdk: Sdk | null = null;
	#wallet: Wallet | null = null;
	#client: AiConnect | null = null;
	#starting: Promise<void> | null = null;
	#state = $state.raw<ConnectionState>({ status: 'checking' });
	#loaded = $state(false);
	#asking = $state(false);
	/** The account behind our own server, if any. */
	account = $state.raw<SiteAccount | null>(null);
	ways = $state.raw<Ways>({ enabled: false, chatgpt: 'ways', keyPages: {} });
	/** Why the last account went away, as an AI Connect code. */
	endedBecause = $state<string | null>(null);
	/** Set when a real AI Wallet holds the slot and the visitor chose the site's account instead. */
	#preferSite = $state(false);
	lastUsage = $state.raw<Answer | null>(null);

	/** Loads the SDK. Called only by rooms that use an AI, and only after the visitor said yes. */
	start(): Promise<void> {
		return (this.#starting ??= this.#start());
	}

	async #start(): Promise<void> {
		const [sdk, wallet] = await Promise.all([
			import('@tensorpass/aiconnect'),
			import('./site-wallet.js')
		]);
		this.#sdk = sdk;
		this.#wallet = wallet;
		await this.refresh();
		const client = new sdk.AiConnect({
			signInCallback: CALLBACK,
			...(PUBLIC_TENSORPASS_SITE_KEY ? { siteKey: PUBLIC_TENSORPASS_SITE_KEY } : {})
		});
		this.#client = client;
		client.subscribe((state) => (this.#state = state));
		this.#state = client.state;
		this.#loaded = true;
		await client.settledState().catch(() => undefined);
	}

	/** Asks our server which account is connected, and tells the wallet. */
	async refresh(): Promise<void> {
		const response = await fetch('/api/accounts').catch(() => null);
		if (!response?.ok) return;
		const body = (await response.json()) as {
			account: SiteAccount | null;
			ways: Ways;
			ended?: string;
		};
		this.ways = body.ways;
		if (body.ended) this.endedBecause = body.ended;
		this.use(body.account);
	}

	use(account: SiteAccount | null): void {
		this.account = account;
		if (account) {
			this.endedBecause = null;
			this.#wallet?.setLink({
				connected: true,
				providerName: account.providerName,
				...(account.model ? { model: account.model.id } : {})
			});
			this.#preferSite = this.hasRealWallet;
		} else {
			this.#wallet?.setLink({ connected: false });
			this.#preferSite = false;
		}
	}

	get hasRealWallet(): boolean {
		void this.#state;
		if (typeof window === 'undefined') return false;
		const wallet = (window as { aiwallet?: unknown }).aiwallet;
		return wallet !== undefined && wallet !== this.#wallet?.siteWallet;
	}

	get #answering() {
		return this.#sdk ? this.#sdk.answeringState(this.#state) : null;
	}

	/** Which session answers right now. Read again before every turn: sessions end. */
	get #session(): ProviderSession | null {
		if (this.#preferSite && this.account && this.#wallet)
			return this.#wallet.siteSession(this.account.model?.id ?? '');
		return this.#answering?.session ?? null;
	}

	get status(): AiStatus {
		if (this.#asking) return 'busy';
		if (!this.#loaded) return 'checking';
		if (this.#session) return 'ready';
		if (
			this.#state.status === 'checking' ||
			this.#state.status === 'connecting' ||
			this.#state.status === 'signingIn'
		)
			return 'checking';
		if (this.#state.status === 'error') return 'error';
		if (this.#state.status === 'noWallet' && this.#state.free?.ended) return 'ended';
		return 'none';
	}

	get signingIn(): boolean {
		return this.#state.status === 'signingIn' || this.#state.status === 'connecting';
	}

	/** "free" when TensorPass's free answers would reply. They suit three tries, not a whole game. */
	get source(): 'free' | 'site' | 'wallet' | 'web' | null {
		if (!this.#session) return null;
		if (
			this.#preferSite ||
			(this.account && this.#state.status === 'connected' && !this.#state.account)
		)
			return 'site';
		if (this.#state.status === 'noWallet') return 'free';
		return this.#state.status === 'connected' && this.#state.account ? 'web' : 'wallet';
	}

	/** null until the first free answer has been given. */
	get freeLeft(): number | null {
		return this.#state.status === 'noWallet' ? (this.#state.free?.left ?? null) : null;
	}
	get freeEnded(): string | null {
		return this.#state.status === 'noWallet' ? (this.#state.free?.ended ?? null) : null;
	}

	get name(): string {
		if (this.source === 'site' && this.account)
			return `${this.account.providerName}, ${this.account.model?.name ?? 'default model'}`;
		const state = this.#answering;
		return state ? [state.providerName, state.model].filter(Boolean).join(', ') : '';
	}

	get error(): { code: string | null; message: string } | null {
		if (this.#state.status === 'error')
			return { code: this.#state.code ?? null, message: this.#state.message };
		if (
			this.#state.status === 'noWallet' &&
			this.#state.signInFailure &&
			this.#state.signInFailure.reason !== 'declined'
		)
			return { code: null, message: this.#state.signInFailure.message };
		return null;
	}

	/** Where the visitor can delete an OpenRouter key for good. Signing out only forgets it here. */
	get keyPage(): string | null {
		return this.#state.status === 'noWallet' ? (this.#state.activeKey?.url ?? null) : null;
	}

	get webAccounts(): WebAccountId[] {
		return this.#client?.webAccounts ?? [];
	}

	/** Must run straight from a click: the browser only allows the window then. */
	signIn(account: WebAccountId): void {
		void this.#client?.signIn(account);
	}
	cancelSignIn(): void {
		this.#client?.cancelSignIn();
	}
	async connectWallet(): Promise<void> {
		this.#preferSite = false;
		await this.#client?.connect();
	}

	async disconnect(): Promise<void> {
		if (this.source === 'site' || this.account) {
			await fetch('/api/accounts', { method: 'DELETE' }).catch(() => undefined);
			this.use(null);
		}
		if (this.#state.status === 'connected') await this.#client?.disconnect().catch(() => undefined);
	}

	async ask({ messages, conversation, schema, signal }: Ask): Promise<Answer> {
		const session = this.#session;
		if (!session || !this.#wallet) throw new Error('No AI account is connected');
		const sent = this.#wallet.inConversation<ChatMessage[]>(
			messages.map((m) => ({ ...m })),
			conversation
		);
		let providerName = '';
		this.#asking = true;
		try {
			const response = await session.chat({
				messages: sent,
				options: {
					maxTokens: 700,
					responseFormat: { type: 'json', schema, name: 'move', strict: true }
				},
				signal,
				onStart: (start) => (providerName = start.providerName)
			});
			const answer: Answer = {
				text: response.message.content,
				model: response.model,
				providerName: providerName || (this.#answering?.providerName ?? ''),
				usage: response.usage ?? null,
				meta: (response as { meta?: AnswerMeta }).meta ?? null
			};
			this.lastUsage = answer;
			return answer;
		} catch (error) {
			if (signal.aborted) throw error;
			const code = this.codeOf(error);
			if (
				this.source === 'site' &&
				(code === 'account_signed_out' || code === 'account_key_invalid')
			) {
				this.endedBecause = code;
				this.use(null);
			}
			throw error;
		} finally {
			this.#asking = false;
		}
	}

	codeOf(error: unknown): string | null {
		return this.#sdk?.failureCodeOf(error) ?? null;
	}
}

export const ai = new Connection();
