/** Codes AI Connect knows, so the same words reach the visitor whatever the account is. */
export type FailureCode =
	| 'account_key_invalid'
	| 'account_signed_out'
	| 'account_no_credit'
	| 'account_limit'
	| 'provider_refused'
	| 'provider_down'
	| 'provider_unreachable'
	| 'model_unavailable'
	| 'conversation_too_long'
	| 'answer_interrupted';

export class AiError extends Error {
	override readonly name = 'AiError';
	readonly status: number;
	readonly code: FailureCode;
	/** The provider's own error type, e.g. "EntitlementError". Safe to log: never the body. */
	readonly reason: string | null;
	readonly retryAfterMs: number | null;

	constructor(
		status: number,
		code: FailureCode,
		message: string,
		extra: { reason?: string | null; retryAfterMs?: number | null } = {}
	) {
		super(message);
		this.status = status;
		this.code = code;
		this.reason = extra.reason ?? null;
		this.retryAfterMs = extra.retryAfterMs ?? null;
	}
}

const MESSAGES: Record<FailureCode, string> = {
	account_key_invalid: 'The AI provider did not accept the key.',
	account_signed_out: 'The sign-in has expired.',
	account_no_credit: 'The AI account is out of credit.',
	account_limit: 'The AI account has reached its limit for now.',
	provider_refused: 'The AI provider refused the request.',
	provider_down: 'The AI provider is not answering.',
	provider_unreachable: 'The AI provider could not be reached.',
	model_unavailable: 'This model is not available.',
	conversation_too_long: 'The conversation is too long for this model.',
	answer_interrupted: 'The answer was cut off.'
};

export const failure = (
	status: number,
	code: FailureCode,
	extra?: { reason?: string | null; retryAfterMs?: number | null }
): AiError => new AiError(status, code, MESSAGES[code], extra);

/** `Retry-After` in seconds or as a date. */
export function retryAfter(header: string | null, now: number): number | null {
	if (!header) return null;
	const seconds = Number(header);
	if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
	const at = Date.parse(header);
	return Number.isNaN(at) ? null : Math.max(0, at - now);
}

/** Reads only the error's type or code. Provider messages may quote what a visitor wrote. */
export function reasonOf(body: string): string | null {
	try {
		const parsed = JSON.parse(body) as {
			error?: { type?: unknown; code?: unknown };
			type?: unknown;
		};
		const reason = parsed.error?.code ?? parsed.error?.type ?? parsed.type;
		return typeof reason === 'string' ? reason.slice(0, 80) : null;
	} catch {
		return null;
	}
}

/** Providers use one status for different troubles. Their own code tells them apart. */
const BY_REASON: Record<string, [number, FailureCode]> = {
	insufficient_quota: [402, 'account_no_credit'],
	credit_balance_exhausted: [402, 'account_no_credit'],
	context_length_exceeded: [413, 'conversation_too_long']
};

export function failureFor(
	status: number,
	signedIn: boolean,
	extra: { reason?: string | null; retryAfterMs?: number | null } = {}
): AiError {
	const known = BY_REASON[extra.reason ?? ''];
	if (known) return failure(...known, extra);
	if (status === 401)
		return failure(401, signedIn ? 'account_signed_out' : 'account_key_invalid', extra);
	if (status === 402) return failure(402, 'account_no_credit', extra);
	if (status === 403) return failure(403, 'provider_refused', extra);
	if (status === 404) return failure(404, 'model_unavailable', extra);
	if (status === 413) return failure(413, 'conversation_too_long', extra);
	if (status === 429) return failure(429, 'account_limit', extra);
	if (status >= 500) return failure(502, 'provider_down', extra);
	return failure(400, 'provider_refused', extra);
}

export const isAbort = (error: unknown, signal?: AbortSignal): boolean =>
	signal?.aborted === true || (error instanceof Error && error.name === 'AbortError');
