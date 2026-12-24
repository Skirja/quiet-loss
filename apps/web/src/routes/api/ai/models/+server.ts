import { CHEAP_MODELS, failure } from '@quiet-loss/ai';
import { readAccount } from '#lib/server/account-cookie.js';
import { errorResponse, freshAccount, modelsFor } from '#lib/server/accounts.js';
import type { RequestHandler } from './$types';

/** The longest game: 8 answers of about 1,000 tokens in and 120 out (RESEARCH section 12). */
const GAME = { in: 8000, out: 960 };

export const GET: RequestHandler = async ({ cookies, url }) => {
	const stored = readAccount(cookies, url);
	if (!stored) return errorResponse(failure(401, 'account_signed_out'));
	try {
		const account = await freshAccount(stored, cookies, url);
		const models = (await modelsFor(account)).map(({ id, name, price, json, monthlyUsd }) => {
			const usd =
				price && price.input !== null && price.output !== null
					? (GAME.in * price.input + GAME.out * price.output) / 1e6
					: null;
			return {
				id,
				name,
				price,
				json,
				gameUsd: usd,
				/** Part of a month of the Go plan that one long game uses, in percent. */
				gamePercent: usd !== null && monthlyUsd ? (usd / monthlyUsd) * 100 : null,
				cheap:
					account.provider === 'opencode-go' && (CHEAP_MODELS as readonly string[]).includes(id)
			};
		});
		return Response.json({ models, chosen: account.model });
	} catch (error) {
		return errorResponse(error);
	}
};
