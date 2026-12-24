import { AiError, readAllowance } from '@quiet-loss/ai';
import { readPending, writeAccount, writePending } from '#lib/server/account-cookie.js';
import { asAccount, chosenModel, forgetAccount, newAccount, viewOf } from '#lib/server/accounts.js';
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
		const choice = await readAllowance(asAccount(account), { fetch: providerFetch })
			.then(() => chosenModel(account))
			.catch((error: unknown) => (error instanceof AiError ? error : null));
		if (choice instanceof AiError && choice.status === 403) {
			await forgetAccount(account);
			return Response.json({ status: 'no_plan' });
		}
		if (choice instanceof AiError && choice.status === 401) {
			// Go does not take this sign-in at all. Keeping it would look connected and never answer.
			await forgetAccount(account);
			return Response.json({ status: 'unexpected' });
		}
		// The token works only once from here on. Keep it even when the plan can't be read right now.
		const known = choice instanceof AiError ? null : choice;
		writeAccount(cookies, url, { ...account, model: known?.model.id ?? null });
		return Response.json({ status: 'done', account: viewOf(account, known) });
	} catch (error) {
		const code = error instanceof SignInError ? error.code : 'unreachable';
		// A hiccup is not the end of a sign-in. Everything else is.
		if (code === 'unreachable' && readPending(cookies, url))
			return Response.json({ status: 'pending', interval: pending.interval });
		writePending(cookies, url, null);
		return Response.json({ status: code });
	}
};
