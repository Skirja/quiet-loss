import { AiError, readAllowance } from '@quiet-loss/ai';
import { readPending, writeAccount, writePending } from '#lib/server/account-cookie.js';
import { chosenModel, newAccount, viewOf } from '#lib/server/accounts.js';
import { providerFetch } from '#lib/server/outbound.js';
import { pollDeviceSignIn, SignInError } from '#lib/server/sso/opencode.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, url }) => {
	const pending = readPending(cookies, url);
	if (pending?.kind !== 'opencode') return Response.json({ status: 'expired' });
	try {
		const result = await pollDeviceSignIn(pending.deviceCode);
		if (result.kind === 'pending')
			return Response.json({ status: 'pending', interval: pending.interval });
		if (result.kind === 'slow_down') {
			// The longer pause stays for the rest of this sign-in.
			const interval = pending.interval + 5;
			writePending(cookies, url, { ...pending, interval });
			return Response.json({ status: 'pending', interval });
		}
		writePending(cookies, url, null);
		const account = newAccount({ provider: 'opencode-go', kind: 'sso', ...result.tokens });
		try {
			await readAllowance(
				{ provider: 'opencode-go', secret: account.secret },
				{ fetch: providerFetch }
			);
		} catch (error) {
			if (error instanceof AiError && error.status === 403)
				return Response.json({ status: 'no_plan' });
			throw error;
		}
		const choice = await chosenModel(account);
		writeAccount(cookies, url, { ...account, model: choice.model.id });
		return Response.json({ status: 'done', account: viewOf(account, choice) });
	} catch (error) {
		const code = error instanceof SignInError ? error.code : 'unreachable';
		// A hiccup is not the end of a sign-in. Everything else is.
		if (code === 'unreachable' && readPending(cookies, url))
			return Response.json({ status: 'pending', interval: pending.interval });
		writePending(cookies, url, null);
		return Response.json({ status: code });
	}
};
