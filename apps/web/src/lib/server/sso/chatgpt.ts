// Sign in with ChatGPT (ACCOUNTS section 5). Two modes share this code:
//   local   the visitor runs the site on 127.0.0.1; no approval needed
//   hosted  the public site; stays off until OpenAI has approved it
import { createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
import * as v from 'valibot';
import {
	CHATGPT_HOSTED_APPROVED,
	OPENAI_SIWC_CLIENT_ID,
	OPENAI_SIWC_CLIENT_SECRET,
	VERCEL
} from '$app/env/private';
import type { ChatGptInstall, Pending } from '../account-cookie.js';
import { outboundUrl, providerFetch } from '../outbound.js';
import { SignInError, type TokenSet } from './opencode.js';

const ISSUER = 'https://auth.openai.com';
const AUTHORIZE = `${ISSUER}/api/accounts/authorize`;
const TOKEN = `${ISSUER}/api/accounts/oauth/token`;
const REVOKE = `${ISSUER}/api/accounts/oauth/revoke`;
const JWKS = `${ISSUER}/.well-known/jwks.json`;
const RESOURCE = 'https://api.openai.com/v1';
const FIRST_CLIENT = 'dynamic_agent_client';
export const USE_SCOPE = 'chatgpt.tokens.use.direct';
const SCOPE = `openid profile email offline_access resource.invoke ${USE_SCOPE}`;
export const CALLBACK_PATH = '/api/accounts/chatgpt/callback';

export interface ChatGptConfig {
	vercel: boolean;
	approved: boolean;
	clientId: string;
	clientSecret: string;
}
export const chatGptConfig: ChatGptConfig = {
	vercel: VERCEL !== '',
	approved: CHATGPT_HOSTED_APPROVED === 'true',
	clientId: OPENAI_SIWC_CLIENT_ID,
	clientSecret: OPENAI_SIWC_CLIENT_SECRET
};

/**
 * `ways` means: not possible here, show the visitor the three other ways.
 * Local mode is refused on Vercel whatever the address looks like.
 */
export function chatGptMode(
	url: URL,
	config = chatGptConfig
): 'local' | 'local-move' | 'hosted' | 'ways' {
	if (!config.vercel && url.protocol === 'http:') {
		if (url.hostname === '127.0.0.1') return 'local';
		if (url.hostname === 'localhost') return 'local-move';
	}
	if (config.approved && config.clientId && url.protocol === 'https:') return 'hosted';
	return 'ways';
}

const token = () => randomBytes(32).toString('base64url');

export function beginChatGpt(
	url: URL,
	mode: 'local' | 'hosted',
	install: ChatGptInstall | null,
	back: string,
	config = chatGptConfig,
	now = Date.now()
) {
	const known: ChatGptInstall = install ?? { hostId: `urn:uuid:${randomUUID()}`, clientId: null };
	const clientId = mode === 'hosted' ? config.clientId : (known.clientId ?? FIRST_CLIENT);
	const pending: Extract<Pending, { kind: 'chatgpt' }> = {
		kind: 'chatgpt',
		state: token(),
		nonce: token(),
		verifier: token(),
		clientId,
		redirectUri: `${url.origin}${CALLBACK_PATH}`,
		back,
		expiresAt: now + 600_000
	};
	const target = new URL(outboundUrl(AUTHORIZE));
	const params: Record<string, string> = {
		client_id: clientId,
		response_type: 'code',
		redirect_uri: pending.redirectUri,
		scope: SCOPE,
		resource: RESOURCE,
		state: pending.state,
		nonce: pending.nonce,
		code_challenge_method: 'S256',
		code_challenge: createHash('sha256').update(pending.verifier).digest('base64url')
	};
	if (mode === 'local') {
		params.ext_agent_host_id = known.hostId;
		if (clientId === FIRST_CLIENT) params.agent_name_hint = 'Quiet Loss';
	}
	for (const [name, value] of Object.entries(params)) target.searchParams.set(name, value);
	return { location: target.href, pending, install: known };
}

const Tokens = v.object({
	access_token: v.pipe(v.string(), v.minLength(1)),
	refresh_token: v.optional(v.string()),
	id_token: v.optional(v.string()),
	expires_in: v.optional(v.pipe(v.number(), v.minValue(1)), 3600),
	scope: v.optional(v.string(), '')
});

async function form(
	url: string,
	fields: Record<string, string>,
	clientSecret = ''
): Promise<{ status: number; json: unknown }> {
	try {
		const response = await providerFetch(url, {
			method: 'POST',
			headers: {
				'content-type': 'application/x-www-form-urlencoded',
				...(clientSecret
					? {
							authorization: `Basic ${Buffer.from(`${encodeURIComponent(fields.client_id ?? '')}:${encodeURIComponent(clientSecret)}`).toString('base64')}`
						}
					: {})
			},
			body: new URLSearchParams(fields).toString(),
			redirect: 'error',
			signal: AbortSignal.timeout(15_000)
		});
		return { status: response.status, json: await response.json().catch(() => null) };
	} catch {
		throw new SignInError('unreachable');
	}
}

const part = (text: string | undefined) =>
	JSON.parse(Buffer.from(text ?? '', 'base64url').toString('utf8')) as Record<string, unknown>;

/** Proves the sign-in is really for us and for this attempt. Name and email are not kept. */
export async function checkIdToken(
	idToken: string,
	clientId: string,
	nonce: string,
	now = Date.now()
): Promise<void> {
	try {
		const [head, body, signature] = idToken.split('.');
		const header = part(head);
		const claims = part(body);
		const response = await providerFetch(JWKS, { signal: AbortSignal.timeout(15_000) });
		const { keys } = (await response.json()) as { keys: Record<string, unknown>[] };
		const jwk = keys.find((k) => k.kid === header.kid);
		const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
		const good =
			header.alg === 'RS256' &&
			jwk !== undefined &&
			verify(
				'RSA-SHA256',
				Buffer.from(`${head}.${body}`),
				createPublicKey({ key: jwk, format: 'jwk' }),
				Buffer.from(signature ?? '', 'base64url')
			) &&
			claims.iss === ISSUER &&
			audience.includes(clientId) &&
			claims.nonce === nonce &&
			typeof claims.exp === 'number' &&
			claims.exp * 1000 > now - 60_000;
		if (good) return;
	} catch {
		// Anything unreadable is refused below.
	}
	throw new SignInError('unexpected');
}

export type ChatGptPending = Extract<Pending, { kind: 'chatgpt' }>;

export async function finishChatGpt(
	query: URLSearchParams,
	pending: ChatGptPending,
	config = chatGptConfig,
	now = Date.now()
): Promise<{ tokens: TokenSet; clientId: string; canAnswer: boolean }> {
	if (query.get('state') !== pending.state) throw new SignInError('unexpected');
	if (query.get('error'))
		throw new SignInError(query.get('error') === 'access_denied' ? 'denied' : 'unexpected');
	const code = query.get('code');
	const issued = query.get('client_id');
	// A first sign-in must hand out our own client id. A later one must not swap it.
	const first = pending.clientId === FIRST_CLIENT;
	if (
		!code ||
		(first ? !issued || issued === FIRST_CLIENT : issued !== null && issued !== pending.clientId)
	)
		throw new SignInError('unexpected');
	const clientId = first ? (issued as string) : pending.clientId;
	const secret = clientId === config.clientId ? config.clientSecret : '';
	const { status, json } = await form(
		TOKEN,
		{
			grant_type: 'authorization_code',
			client_id: clientId,
			code,
			code_verifier: pending.verifier,
			redirect_uri: pending.redirectUri,
			resource: RESOURCE
		},
		secret
	);
	const parsed = v.safeParse(Tokens, json);
	if (status !== 200 || !parsed.success || !parsed.output.id_token)
		throw new SignInError(status >= 500 ? 'unreachable' : 'unexpected');
	const { access_token, refresh_token, id_token, expires_in, scope } = parsed.output;
	await checkIdToken(id_token, clientId, pending.nonce, now);
	return {
		clientId,
		tokens: {
			secret: access_token,
			expiresAt: now + expires_in * 1000,
			...(refresh_token ? { refresh: refresh_token } : {})
		},
		canAnswer: scope.split(' ').includes(USE_SCOPE)
	};
}

export async function refreshChatGpt(
	refresh: string,
	clientId: string,
	config = chatGptConfig,
	now = Date.now()
): Promise<TokenSet> {
	const { status, json } = await form(
		TOKEN,
		{
			grant_type: 'refresh_token',
			client_id: clientId,
			refresh_token: refresh,
			resource: RESOURCE
		},
		clientId === config.clientId ? config.clientSecret : ''
	);
	const parsed = v.safeParse(Tokens, json);
	if (status !== 200 || !parsed.success)
		throw new SignInError(status >= 500 || status === 429 ? 'unreachable' : 'signed_out');
	const { access_token, refresh_token, expires_in } = parsed.output;
	return {
		secret: access_token,
		expiresAt: now + expires_in * 1000,
		...(refresh_token ? { refresh: refresh_token } : {})
	};
}

export const revokeChatGpt = (
	refresh: string,
	clientId: string,
	config = chatGptConfig
): Promise<unknown> =>
	form(
		REVOKE,
		{ token: refresh, token_type_hint: 'refresh_token', client_id: clientId },
		clientId === config.clientId ? config.clientSecret : ''
	).catch(() => null);
