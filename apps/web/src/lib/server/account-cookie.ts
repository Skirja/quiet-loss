import type { Cookies } from '@sveltejs/kit';
import type { ProviderId } from '@quiet-loss/ai';
import { ACCOUNT_COOKIE_SECRET } from '$app/env/private';
import { Sealer } from './seal.js';

export const ACCOUNT_HOURS = 12;
const MAX_CHUNK = 3500;
const MAX_CHUNKS = 5;

export interface StoredAccount {
	/** Random, unrelated to the key. Names the account for limits and logs. */
	id: string;
	provider: ProviderId;
	kind: 'key' | 'sso';
	secret: string;
	refresh?: string;
	/** Epoch ms when `secret` stops working. */
	expiresAt?: number;
	/** ChatGPT issues one client id per account. */
	clientId?: string;
	model: string | null;
	createdAt: number;
}

export type Pending =
	| { kind: 'opencode'; deviceCode: string; interval: number; expiresAt: number }
	| {
			kind: 'chatgpt';
			state: string;
			nonce: string;
			verifier: string;
			clientId: string;
			redirectUri: string;
			back: string;
			expiresAt: number;
	  };

/** Not secret, but it must outlive the account: ChatGPT ties a sign-in to this install and client. */
export interface ChatGptInstall {
	hostId: string;
	clientId: string | null;
}

export const accountsEnabled = ACCOUNT_COOKIE_SECRET.length >= 32;
const sealer = (purpose: string) => new Sealer(ACCOUNT_COOKIE_SECRET, purpose);

const options = (secure: boolean, maxAge: number) =>
	({ path: '/', httpOnly: true, secure, sameSite: 'lax', maxAge }) as const;
/** Browsers accept the __Host- prefix only on secure cookies, which plain http has not. */
const named = (name: string, secure: boolean) => (secure ? `__Host-${name}` : name);
const isSecure = (url: URL) => url.protocol === 'https:';

function read(cookies: Cookies, url: URL, name: string, purpose: string): unknown {
	if (!accountsEnabled) return null;
	const base = named(name, isSecure(url));
	let text = '';
	for (let i = 0; i < MAX_CHUNKS; i++) {
		const part = cookies.get(`${base}.${i}`);
		if (!part) break;
		text += part;
	}
	return text ? sealer(purpose).open(text) : null;
}

function write(
	cookies: Cookies,
	url: URL,
	name: string,
	purpose: string,
	value: unknown,
	seconds: number
): void {
	const secure = isSecure(url);
	const base = named(name, secure);
	const text = value === null ? '' : sealer(purpose).seal(value);
	if (text.length > MAX_CHUNK * MAX_CHUNKS) throw new Error('The account does not fit in cookies');
	for (let i = 0; i < MAX_CHUNKS; i++) {
		const part = text.slice(i * MAX_CHUNK, (i + 1) * MAX_CHUNK);
		if (part) cookies.set(`${base}.${i}`, part, options(secure, seconds));
		else if (cookies.get(`${base}.${i}`)) cookies.set(`${base}.${i}`, '', options(secure, 0));
	}
}

export function readAccount(cookies: Cookies, url: URL, now = Date.now()): StoredAccount | null {
	const account = read(cookies, url, 'ql_account', 'account') as StoredAccount | null;
	// The age is checked here too: a browser may keep a cookie longer than it was told to.
	if (!account || now - account.createdAt >= ACCOUNT_HOURS * 3_600_000) return null;
	return account;
}

export function writeAccount(
	cookies: Cookies,
	url: URL,
	account: StoredAccount | null,
	now = Date.now()
): void {
	const left = account
		? Math.max(1, Math.floor((account.createdAt - now) / 1000) + ACCOUNT_HOURS * 3600)
		: 0;
	write(cookies, url, 'ql_account', 'account', account, left);
}

export function readPending(cookies: Cookies, url: URL, now = Date.now()): Pending | null {
	const pending = read(cookies, url, 'ql_pending', 'pending') as Pending | null;
	return pending && pending.expiresAt > now ? pending : null;
}

export const writePending = (cookies: Cookies, url: URL, pending: Pending | null): void =>
	write(cookies, url, 'ql_pending', 'pending', pending, 900);

export const readInstall = (cookies: Cookies, url: URL): ChatGptInstall | null =>
	read(cookies, url, 'ql_chatgpt', 'chatgpt-install') as ChatGptInstall | null;

export const writeInstall = (cookies: Cookies, url: URL, install: ChatGptInstall): void =>
	write(cookies, url, 'ql_chatgpt', 'chatgpt-install', install, 30 * 86_400);
