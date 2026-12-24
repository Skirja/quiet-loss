import { QL_FAKE_PROVIDERS, VERCEL } from '$app/env/private';

/**
 * Tests replace every provider with one fake server. Only this machine can be named, and never on
 * the hosted site, so this can not send a visitor's key anywhere else.
 */
const fake =
	!VERCEL && /^http:\/\/127\.0\.0\.1:\d+$/.test(QL_FAKE_PROVIDERS) ? QL_FAKE_PROVIDERS : null;

export const outboundUrl = (url: string): string =>
	fake ? url.replace(/^https:\/\//, `${fake}/`) : url;

export const providerFetch = (url: string, init?: RequestInit): Promise<Response> =>
	fetch(outboundUrl(url), init);
