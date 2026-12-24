import { redirect } from '@sveltejs/kit';
import {
	readInstall,
	readPending,
	writeAccount,
	writeInstall,
	writePending
} from '#lib/server/account-cookie.js';
import { newAccount } from '#lib/server/accounts.js';
import { chatGptMode, finishChatGpt } from '#lib/server/sso/chatgpt.js';
import { SignInError } from '#lib/server/sso/opencode.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const pending = readPending(cookies, url);
	const mode = chatGptMode(url);
	if (pending?.kind !== 'chatgpt' || (mode !== 'local' && mode !== 'hosted'))
		redirect(303, '/talk-down?chatgpt=expired');
	writePending(cookies, url, null);
	let outcome: string;
	try {
		const { tokens, clientId, canAnswer } = await finishChatGpt(url.searchParams, pending);
		if (mode === 'local') {
			const install = readInstall(cookies, url);
			if (install) writeInstall(cookies, url, { ...install, clientId });
		}
		if (canAnswer)
			writeAccount(
				cookies,
				url,
				newAccount({ provider: 'chatgpt', kind: 'sso', clientId, ...tokens })
			);
		outcome = canAnswer ? 'done' : 'no_answers';
	} catch (error) {
		outcome = error instanceof SignInError ? error.code : 'unexpected';
	}
	// The code and state must not stay in the address bar or the history.
	redirect(303, `${pending.back}?chatgpt=${outcome}`);
};
