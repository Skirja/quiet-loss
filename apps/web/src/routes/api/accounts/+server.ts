import { AiError, PROVIDERS } from '@quiet-loss/ai';
import {
	accountsEnabled,
	readAccount,
	writeAccount,
	writePending
} from '#lib/server/account-cookie.js';
import { chosenModel, forgetAccount, freshAccount, viewOf } from '#lib/server/accounts.js';
import { chatGptMode } from '#lib/server/sso/chatgpt.js';
import type { RequestHandler } from './$types';

/** Who is connected and which ways in exist here. Never the key. */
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
		const choice = await chosenModel(account);
		if (account.model !== choice.model.id)
			writeAccount(cookies, url, { ...account, model: choice.model.id });
		return Response.json({ account: viewOf(account, choice), ways });
	} catch (error) {
		if (error instanceof AiError && error.status === 401) {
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
	if (account) await forgetAccount(account);
	return Response.json({ account: null });
};
