import { failure } from '@quiet-loss/ai';
import * as v from 'valibot';
import { readAccount, writeAccount } from '#lib/server/account-cookie.js';
import { errorResponse, freshAccount, modelsFor, viewOf } from '#lib/server/accounts.js';
import { readBody } from '#lib/server/body.js';
import type { RequestHandler } from './$types';

const Body = v.strictObject({ model: v.pipe(v.string(), v.minLength(1), v.maxLength(200)) });

export const PUT: RequestHandler = async ({ request, cookies, url }) => {
	const { model: id } = await readBody(request, Body, 1024);
	const stored = readAccount(cookies, url);
	if (!stored) return errorResponse(failure(401, 'account_signed_out'));
	try {
		const account = await freshAccount(stored, cookies, url);
		// Only a model from the provider's own list, never free text.
		const model = (await modelsFor(account)).find((m) => m.id === id);
		if (!model) return errorResponse(failure(404, 'model_unavailable'));
		writeAccount(cookies, url, { ...account, model: id });
		return Response.json({ account: viewOf(account, { model, replaced: null }) });
	} catch (error) {
		return errorResponse(error);
	}
};
