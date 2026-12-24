import { checkAccount } from '@quiet-loss/ai';
import * as v from 'valibot';
import { accountsEnabled, writeAccount } from '#lib/server/account-cookie.js';
import { chosenModel, errorResponse, newAccount, viewOf } from '#lib/server/accounts.js';
import { readBody } from '#lib/server/body.js';
import { providerFetch } from '#lib/server/outbound.js';
import { allowed } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

const Body = v.strictObject({
	provider: v.picklist(['opencode-go', 'openai', 'gemini', 'anthropic']),
	// Printable ASCII only, so a key can never break out of its header.
	key: v.pipe(v.string(), v.trim(), v.regex(/^[\x21-\x7e]{8,400}$/))
});

export const POST: RequestHandler = async ({ request, cookies, url, getClientAddress }) => {
	if (!accountsEnabled)
		return Response.json({ message: 'Accounts are switched off here' }, { status: 503 });
	const { provider, key } = await readBody(request, Body, 2048);
	if (!(await allowed('key', getClientAddress(), 20, 3600)))
		return Response.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
	const account = newAccount({ provider, kind: 'key', secret: key });
	try {
		await checkAccount({ provider, secret: key }, { fetch: providerFetch });
		const choice = await chosenModel(account);
		writeAccount(cookies, url, { ...account, model: choice.model.id });
		return Response.json({ account: viewOf(account, choice) });
	} catch (error) {
		return errorResponse(error);
	}
};
