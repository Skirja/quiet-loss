import { createHmac, randomUUID } from 'node:crypto';
import { ACCOUNT_COOKIE_SECRET } from '$app/env/private';
import type { Cookies } from '@sveltejs/kit';
import {
	AiError,
	checkAccount,
	defaultModel,
	failure,
	listModels,
	PROVIDERS,
	type Account,
	type ModelInfo,
	type ProviderId
} from '@quiet-loss/ai';
import { writeAccount, type StoredAccount } from './account-cookie.js';
import { providerFetch } from './outbound.js';
import { refreshChatGpt, revokeChatGpt } from './sso/chatgpt.js';
import { refreshOpenCode, revokeOpenCode, SignInError, type TokenSet } from './sso/opencode.js';

const MODELS_MS = 10 * 60_000;
const modelCache = new Map<string, { at: number; models: ModelInfo[] }>();

/** OpenCode publishes one list for everyone. Other lists can differ per account. */
const cacheKey = (account: StoredAccount) =>
	account.provider === 'opencode-go' ? 'opencode-go' : account.id;

export async function modelsFor(account: StoredAccount, now = Date.now()): Promise<ModelInfo[]> {
	const hit = modelCache.get(cacheKey(account));
	if (hit && now - hit.at < MODELS_MS) return hit.models;
	const models = await listModels(asAccount(account), { fetch: providerFetch });
	if (modelCache.size > 200) modelCache.clear();
	modelCache.set(cacheKey(account), { at: now, models });
	return models;
}

export const asAccount = ({ provider, secret, kind }: StoredAccount): Account => ({
	provider,
	secret,
	signedIn: kind === 'sso'
});

export interface Choice {
	model: ModelInfo;
	/** Set when the visitor's model left the list and another one took its place. */
	replaced: string | null;
}

export async function chosenModel(account: StoredAccount): Promise<Choice> {
	const models = await modelsFor(account);
	const wanted = models.find((m) => m.id === account.model);
	if (wanted) return { model: wanted, replaced: null };
	const model = defaultModel(account.provider, models);
	if (!model) throw failure(404, 'model_unavailable');
	return { model, replaced: account.model };
}

/** The refresh token was used up. Here or by another copy of this server, nobody can tell. */
export const REFRESH_REFUSED = 'refresh_refused';
const refreshing = new Map<string, Promise<TokenSet>>();

/** When a sign-in should be renewed: five minutes early, or halfway for a very short one. */
const renewAt = (account: StoredAccount): number | null => {
	if (account.kind !== 'sso' || !account.expiresAt || !account.refresh) return null;
	const life = account.expiresAt - account.createdAt;
	return account.expiresAt - Math.min(5 * 60_000, Math.max(life, 0) / 2);
};
const needsRefresh = (account: StoredAccount, now: number) =>
	account.expiresAt !== undefined && now > (renewAt(account) ?? account.expiresAt - 1);
/** How long a renewed sign-in is still handed to requests that carry the old cookie. In memory only. */
const REMEMBER_MS = 10 * 60_000;

/**
 * Hands back an account whose token still works, and saves a new one in the cookie. A refresh
 * token works only once, so two requests at the same moment share one refresh. Another copy of this
 * server knows nothing of that. When the provider says the refresh token is used up, the new sign-in
 * may therefore be on its way in another reply: nothing here deletes the cookie, and the old token
 * goes on being used while it lasts. GET /api/accounts is what ends a dead account.
 */
export async function freshAccount(
	account: StoredAccount,
	cookies: Cookies,
	url: URL,
	now = Date.now()
): Promise<StoredAccount> {
	if (account.kind !== 'sso' || !needsRefresh(account, now)) return account;
	const { refresh } = account;
	if (!refresh) {
		if ((account.expiresAt ?? 0) > now) return account;
		throw failure(401, 'account_signed_out');
	}
	let job = refreshing.get(refresh);
	if (!job) {
		job =
			account.provider === 'chatgpt'
				? refreshChatGpt(refresh, account.clientId ?? '')
				: refreshOpenCode(refresh);
		refreshing.set(refresh, job);
		// Kept for a while: when Stop or a lost connection swallows the reply with the new cookie, the
		// next request still carries the old one and must get the same answer.
		const forget = () => refreshing.delete(refresh);
		const later = () => setTimeout(forget, REMEMBER_MS).unref();
		// A provider that did not answer is asked again by the next request, not minutes later.
		job.then(later, (error: unknown) =>
			error instanceof SignInError && error.code === 'unreachable' ? forget() : later()
		);
	}
	try {
		const next = { ...account, ...(await job) };
		writeAccount(cookies, url, next, now);
		return next;
	} catch (error) {
		if ((account.expiresAt ?? 0) > now) return account;
		if (error instanceof SignInError && error.code === 'signed_out')
			throw failure(401, 'account_signed_out', { reason: REFRESH_REFUSED });
		throw failure(502, 'provider_unreachable');
	}
}

/**
 * The name an account has in our limits. Connecting the same key again must not start a fresh
 * allowance. It is scrambled with our secret, and `allowed` scrambles it once more.
 */
export const limitName = (account: StoredAccount): string =>
	account.kind === 'key'
		? createHmac('sha256', ACCOUNT_COOKIE_SECRET)
				.update(`limit|${account.provider}|${account.secret}`)
				.digest('hex')
		: account.id;

export const newAccount = (
	input: { provider: ProviderId; kind: 'key' | 'sso'; clientId?: string } & Partial<TokenSet> & {
			secret: string;
		},
	now = Date.now()
): StoredAccount => ({
	id: randomUUID(),
	model: null,
	createdAt: now,
	...input
});

/** Asks the provider itself. Go shows its model list to anyone, so that proves nothing. */
export const stillWorks = (account: StoredAccount): Promise<void> =>
	checkAccount(asAccount(account), { fetch: providerFetch });

export async function forgetAccount(account: StoredAccount): Promise<void> {
	if (account.kind !== 'sso' || !account.refresh) return;
	for (const [old, job] of refreshing)
		if ((await job.catch(() => null))?.refresh === account.refresh) refreshing.delete(old);
	if (account.provider === 'chatgpt') await revokeChatGpt(account.refresh, account.clientId ?? '');
	else await revokeOpenCode(account.refresh);
}

export interface AccountView {
	provider: ProviderId;
	providerName: string;
	kind: 'key' | 'sso';
	model: { id: string; name: string } | null;
	replaced: string | null;
	renewAt: number | null;
}

/** What the page may know. Never the key, the token or the id. */
export const viewOf = (account: StoredAccount, choice: Choice | null): AccountView => ({
	provider: account.provider,
	providerName: PROVIDERS[account.provider].name,
	kind: account.kind,
	model: choice && { id: choice.model.id, name: choice.model.name },
	replaced: choice?.replaced ?? null,
	renewAt: renewAt(account)
});

export const errorResponse = (error: unknown): Response => {
	const { status, code, message } =
		error instanceof AiError ? error : failure(502, 'provider_down');
	return Response.json({ error: { status, code, message } }, { status });
};
