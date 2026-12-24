// OpenCode sign-in with the device flow (ACCOUNTS section 4). No callback address, so it works on
// any host, and it uses our own name.
import * as v from 'valibot';
import { providerFetch } from '../outbound.js';

const BASE = 'https://opencode.ai/console/';
const CLIENT_ID = 'quiet-loss';
const DEVICE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code';

export class SignInError extends Error {
	override readonly name = 'SignInError';
	readonly code: 'denied' | 'expired' | 'unreachable' | 'unexpected' | 'signed_out';
	constructor(code: SignInError['code']) {
		super(`Sign-in failed: ${code}`);
		this.code = code;
	}
}

const post = async (path: string, body: object): Promise<{ status: number; json: unknown }> => {
	try {
		const response = await providerFetch(new URL(path, BASE).href, {
			method: 'POST',
			headers: {
				accept: 'application/json',
				'content-type': 'application/json',
				'user-agent': 'quiet-loss/0.1.0'
			},
			body: JSON.stringify(body),
			redirect: 'error',
			signal: AbortSignal.timeout(15_000)
		});
		return { status: response.status, json: await response.json().catch(() => null) };
	} catch {
		throw new SignInError('unreachable');
	}
};

const DeviceCode = v.object({
	device_code: v.pipe(v.string(), v.minLength(1), v.maxLength(2000)),
	user_code: v.pipe(v.string(), v.minLength(1), v.maxLength(40)),
	verification_uri: v.optional(v.string()),
	verification_uri_complete: v.optional(v.string()),
	expires_in: v.pipe(v.number(), v.minValue(1), v.maxValue(3600)),
	interval: v.optional(v.pipe(v.number(), v.minValue(1), v.maxValue(60)), 5)
});

const Tokens = v.object({
	access_token: v.pipe(v.string(), v.minLength(1)),
	refresh_token: v.optional(v.string()),
	expires_in: v.optional(v.pipe(v.number(), v.minValue(1)), 3600)
});
export interface TokenSet {
	secret: string;
	refresh?: string;
	expiresAt: number;
}

const toTokens = (json: unknown, now: number): TokenSet => {
	const parsed = v.safeParse(Tokens, json);
	if (!parsed.success) throw new SignInError('unexpected');
	const { access_token, refresh_token, expires_in } = parsed.output;
	return {
		secret: access_token,
		expiresAt: now + expires_in * 1000,
		...(refresh_token ? { refresh: refresh_token } : {})
	};
};

/** Only a page on opencode.ai may be opened for the visitor. */
export function verificationUrl(raw: string | undefined): string {
	let url: URL;
	try {
		url = new URL(raw ?? '', BASE);
	} catch {
		throw new SignInError('unexpected');
	}
	if (!raw || url.origin !== 'https://opencode.ai' || url.username || url.password)
		throw new SignInError('unexpected');
	return url.href;
}

export async function startDeviceSignIn(now = Date.now()) {
	const { status, json } = await post('auth/device/code', {
		client_id: CLIENT_ID,
		supports_org_scope: true
	});
	const parsed = v.safeParse(DeviceCode, json);
	if (status !== 200 || !parsed.success)
		throw new SignInError(status >= 500 ? 'unreachable' : 'unexpected');
	const code = parsed.output;
	return {
		deviceCode: code.device_code,
		userCode: code.user_code,
		url: verificationUrl(code.verification_uri_complete ?? code.verification_uri),
		interval: code.interval,
		expiresAt: now + code.expires_in * 1000
	};
}

export type PollResult =
	{ kind: 'pending' } | { kind: 'slow_down' } | { kind: 'done'; tokens: TokenSet };

export async function pollDeviceSignIn(deviceCode: string, now = Date.now()): Promise<PollResult> {
	const { status, json } = await post('auth/device/token', {
		client_id: CLIENT_ID,
		grant_type: DEVICE_GRANT,
		device_code: deviceCode
	});
	if (status === 200) return { kind: 'done', tokens: toTokens(json, now) };
	switch ((json as { error?: unknown } | null)?.error) {
		case 'authorization_pending':
			return { kind: 'pending' };
		case 'slow_down':
			return { kind: 'slow_down' };
		case 'access_denied':
			throw new SignInError('denied');
		case 'expired_token':
			throw new SignInError('expired');
		default:
			// 429 is a busy service, not the end of a sign-in somebody is still confirming.
			throw new SignInError(status >= 500 || status === 429 ? 'unreachable' : 'unexpected');
	}
}

export async function refreshOpenCode(refresh: string, now = Date.now()): Promise<TokenSet> {
	const { status, json } = await post('auth/device/token', {
		client_id: CLIENT_ID,
		grant_type: 'refresh_token',
		refresh_token: refresh
	});
	if (status === 200) return toTokens(json, now);
	// 429 is a busy service, not a dead sign-in.
	throw new SignInError(status >= 500 || status === 429 ? 'unreachable' : 'signed_out');
}

/** Best effort: the cookie is gone either way. */
export const revokeOpenCode = (refresh: string): Promise<unknown> =>
	post('auth/oauth/revoke', {
		client_id: CLIENT_ID,
		token: refresh,
		token_type_hint: 'refresh_token'
	}).catch(() => null);
