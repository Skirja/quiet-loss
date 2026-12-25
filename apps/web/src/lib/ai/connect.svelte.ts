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
import { giveConsent } from './consent.js';
import type { AnswerMeta } from './site-wallet.js';

export type AiStatus = 'checking' | 'none' | 'ready' | 'busy' | 'error';
export type ChatGptWay = 'local' | 'local-move' | 'hosted' | 'ways';

export interface SiteAccount {
	provider: ProviderId;
	providerName: string;
	kind: 'key' | 'sso';
	model: { id: string; name: string } | null;
	replaced: string | null;
	/** Epoch ms from when the sign-in should be renewed, or null when it never needs to be. */
	renewAt: number | null;
}
/** One way to AI Wallet from this browser: a page to open, or the TensorPass app on Android. */
export interface WalletDoor {
	label: string;
	/** null: call `openApp` from the click. */
	url: string | null;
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

/** The SDK is only for browsers. Saying so here keeps it out of the server's bundle. */
const loadSdk = import.meta.env.SSR
	? null
	: () => Promise.all([import('@tensorpass/aiconnect'), import('./site-wallet.js')]);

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
	/** False until our server has said which accounts exist. The defaults above are only a guess. */
	#known = false;
	/** Why the last account went away, as an AI Connect code. */
	endedBecause = $state<string | null>(null);
	/** Set when a real AI Wallet holds the slot and the visitor chose the site's account instead. */
	#preferSite = $state(false);
	lastUsage = $state.raw<Answer | null>(null);

	/**
	 * A room's main button was pressed. True when an AI can answer now. An installed AI Wallet asks the
	 * visitor in its own window, so nothing of ours stands in between. False means: open the sheet.
	 */
	async prepare(): Promise<boolean> {
		await this.start();
		await this.settled();
		if (!this.connected && this.hasRealWallet && !this.signingIn) await this.connectWallet();
		if (!this.connected) return false;
		giveConsent();
		return true;
	}

	/** A new account reaches AI Connect as a wallet, which it first asks for its status. */
	async settled(): Promise<void> {
		if (this.#state.status === 'checking')
			await this.#client?.settledState().catch(() => undefined);
	}

	/**
	 * Loads the SDK. Called only after the visitor pressed something that needs an AI. True when
	 * everything answered. A failure is not kept: the next call tries again.
	 */
	async start(): Promise<boolean> {
		this.#starting ??= this.#start().catch((error: unknown) => {
			this.#starting = null;
			throw error;
		});
		try {
			await this.#starting;
		} catch {
			return false;
		}
		if (!this.#known) await this.refresh();
		return this.#known;
	}

	async #start(): Promise<void> {
		if (!loadSdk) return;
		const [sdk, wallet] = await loadSdk();
		this.#sdk = sdk;
		this.#wallet = wallet;
		wallet.onRefused(() => this.refresh(true));
		wallet.beforeAsking(() => this.#renew());
		await this.refresh();
		const client = new sdk.AiConnect({
			signInCallback: CALLBACK,
			// The owner's decision: every visitor plays on an AI plan of their own.
			freeAnswers: false,
			...(PUBLIC_TENSORPASS_SITE_KEY ? { siteKey: PUBLIC_TENSORPASS_SITE_KEY } : {})
		});
		this.#client = client;
		client.subscribe((state) => (this.#state = state));
		this.#state = client.state;
		this.#loaded = true;
		await client.settledState().catch(() => undefined);
	}

	/**
	 * Asks our server which account is connected, and tells the wallet. `check` also asks the provider
	 * whether the account still works, after it refused one of our questions.
	 */
	async refresh(check = false): Promise<void> {
		const ask = async (query: string) => {
			const response = await fetch(`/api/accounts${query}`).catch(() => null);
			return (response?.ok ? await response.json().catch(() => null) : null) as {
				account: SiteAccount | null;
				ways: Ways;
				ended?: string;
				/** Another tab may have just renewed this sign-in. The browser then has it in a moment. */
				unsure?: boolean;
			} | null;
		};
		let body = await ask(check ? '?check=1' : '');
		if (body?.unsure) {
			await new Promise((resolve) => setTimeout(resolve, 1000));
			body = await ask('?sure=1');
		}
		if (!body) return;
		this.#known = true;
		this.ways = body.ways;
		if (body.ended) this.endedBecause = body.ended;
		this.use(body.account);
	}

	#renewing: Promise<void> | null = null;
	#renewTried = 0;
	async #renew(): Promise<string | null> {
		const at = this.account?.renewAt;
		// A renewal that failed is not worth another wait before every single question.
		if (!at || Date.now() <= at || Date.now() - this.#renewTried < 60_000) return null;
		this.#renewing ??= this.refresh().finally(() => {
			this.#renewing = null;
			this.#renewTried = (this.account?.renewAt ?? Infinity) > Date.now() ? 0 : Date.now();
		});
		await this.#renewing;
		return this.account ? null : (this.endedBecause ?? 'account_signed_out');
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
		// On Android the TensorPass app answers over a local connection, without that object.
		const host = this.#client?.walletHost;
		if (host === 'local' || host === 'app') return true;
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
			(this.#state.status === 'connecting' && !this.#left) ||
			this.#state.status === 'signingIn'
		)
			return 'checking';
		if (this.#state.status === 'error') return 'error';
		return 'none';
	}
	get connected(): boolean {
		return this.status === 'ready' || this.status === 'busy';
	}

	get signingIn(): boolean {
		return (
			this.#state.status === 'signingIn' || (this.#state.status === 'connecting' && !this.#left)
		);
	}

	get source(): 'site' | 'wallet' | 'web' | null {
		if (!this.#session) return null;
		if (
			this.#preferSite ||
			(this.account && this.#state.status === 'connected' && !this.#state.account)
		)
			return 'site';
		return this.#state.status === 'connected' && this.#state.account ? 'web' : 'wallet';
	}

	get name(): string {
		if (this.source === 'site' && this.account)
			return `${this.account.providerName}, ${this.account.model?.name ?? 'default model'}`;
		const state = this.#answering;
		return state ? [state.providerName, state.model].filter(Boolean).join(', ') : '';
	}

	/** `declined` is also true when the visitor closed AI Wallet's window without an answer. */
	get error(): { code: string | null; declined: boolean } | null {
		if (this.#state.status === 'error')
			return { code: this.#state.code ?? null, declined: this.#state.reason !== undefined };
		if (
			this.#state.status === 'noWallet' &&
			this.#state.signInFailure &&
			this.#state.signInFailure.reason !== 'declined'
		)
			return { code: null, declined: false };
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
		this.endedBecause = null;
		void this.#client?.signIn(account);
	}
	cancelSignIn(): void {
		this.#client?.cancelSignIn();
	}

	/** The visitor went on without answering in AI Wallet's window. */
	#left = $state(false);
	#leave: (() => void) | null = null;
	async connectWallet(): Promise<void> {
		this.endedBecause = null;
		this.#preferSite = false;
		this.#left = false;
		await Promise.race([
			this.#client?.connect(),
			new Promise<void>((resolve) => (this.#leave = resolve))
		]);
		this.#leave = null;
	}
	/** Whoever lost the wallet's window must not be stuck waiting for it. */
	leaveWallet(): void {
		if (!this.#leave) return;
		this.#left = true;
		this.#leave();
	}

	/** How this browser gets AI Wallet, best way first. Empty until the SDK is here. */
	get walletDoors(): WalletDoor[] {
		void this.#state;
		const route = this.#client?.walletRoute;
		if (!route) return [];
		if (route.kind === 'androidApp') return [{ label: 'Use the TensorPass app', url: null }];
		if (route.kind === 'install') return [{ label: 'Get AI Wallet', url: route.url }];
		const app = { label: 'Get the TensorPass app', url: route.appUrl };
		if (route.kind === 'iphoneSafari')
			return route.appBrowserUrl
				? [app, { label: 'Open in the TensorPass app', url: route.appBrowserUrl }]
				: [app];
		const open = { label: 'Open in the TensorPass app', url: route.appUrl };
		return route.safariUrl ? [{ label: 'Open in Safari', url: route.safariUrl }, open] : [open];
	}
	/** Must run straight from a click: Android opens an app only then, and comes back to a new page. */
	openApp(): void {
		giveConsent();
		void this.#client?.handOverToApp();
	}

	/** False when our server did not delete the account's cookie. The account then stays on screen. */
	async disconnect(): Promise<boolean> {
		if (this.source === 'site' || this.account) {
			if (!(await this.#wallet?.forgetAccount())) return false;
			this.use(null);
		}
		this.endedBecause = null;
		if (this.#state.status === 'connected') await this.#client?.disconnect().catch(() => undefined);
		return true;
	}

	async ask({ messages, conversation, schema, signal }: Ask): Promise<Answer> {
		const session = this.#session;
		if (!session || !this.#wallet) {
			const code = this.endedBecause;
			if (this.#sdk?.isFailureCode(code))
				throw new this.#sdk.WalletRequestError('The account has ended', 401, undefined, code);
			throw new Error('No AI account is connected');
		}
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
		} finally {
			this.#asking = false;
		}
	}

	codeOf(error: unknown): string | null {
		return this.#sdk?.failureCodeOf(error) ?? null;
	}
}

export const ai = new Connection();
