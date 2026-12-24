import { AiError, PROVIDERS } from '@quiet-loss/ai';
import {
	accountsEnabled,
	readAccount,
	writeAccount,
	writePending
} from '#lib/server/account-cookie.js';
import {
	chosenModel,
	forgetAccount,
	freshAccount,
	REFRESH_REFUSED,
	stillWorks,
	viewOf
} from '#lib/server/accounts.js';
import { chatGptMode } from '#lib/server/sso/chatgpt.js';
import type { RequestHandler } from './$types';

/** A provider that is slow to revoke must not keep the reply back: only that reply deletes the cookie. */
const REVOKE_MS = 1500;

/**
 * Who is connected and which ways in exist here. Never the key. `?check` also asks the provider, for a
 * page whose question was just refused, and `?sure` that the page has waited for a newer cookie.
 */
export const GET: RequestHandler = async ({ cookies, url }) => {
	const ways = {
		enabled: accountsEnabled,
		chatgpt: chatGptMode(url),
		keyPages: Object.fromEntries(Object.entries(PROVIDERS).map(([id, p]) => [id, p.keyPage]))
	};
	const stored = readAccount(cookies, url);
	if (!stored) return Response.json({ account: null, ways });
	try {
		const account = await freshAccount(stored, cookies, url);
		if (url.searchParams.has('check')) await stillWorks(account);
		const choice = await chosenModel(account);
		if (account.model !== choice.model.id)
			writeAccount(cookies, url, { ...account, model: choice.model.id });
		return Response.json({ account: viewOf(account, choice), ways });
	} catch (error) {
		if (error instanceof AiError && error.status === 401) {
			// Another tab may have renewed the sign-in a moment ago. Deleting the cookie now could delete
			// the new one, so the page asks once more before that.
			if (error.reason === REFRESH_REFUSED && !url.searchParams.has('sure'))
				return Response.json({ account: null, ways, ended: error.code, unsure: true });
			writeAccount(cookies, url, null);
			return Response.json({ account: null, ways, ended: error.code });
		}
		// The provider is down, not the account: keep it.
		return Response.json({ account: viewOf(stored, null), ways });
	}
};

export const DELETE: RequestHandler = async ({ cookies, url }) => {
	const account = readAccount(cookies, url);
	writeAccount(cookies, url, null);
	writePending(cookies, url, null);
	if (account)
		await Promise.race([
			forgetAccount(account),
			new Promise((resolve) => setTimeout(resolve, REVOKE_MS))
		]);
	return Response.json({ account: null });
};
