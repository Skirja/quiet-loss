import { accountsEnabled, writePending } from '#lib/server/account-cookie.js';
import { allowed } from '#lib/server/rate-limit.js';
import { SignInError, startDeviceSignIn } from '#lib/server/sso/opencode.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, url, getClientAddress }) => {
	if (!accountsEnabled) return Response.json({ status: 'unexpected' }, { status: 503 });
	if (!(await allowed('opencode', getClientAddress(), 20, 3600)))
		return Response.json({ status: 'unexpected' }, { status: 429 });
	try {
		const { deviceCode, userCode, url: open, interval, expiresAt } = await startDeviceSignIn();
		// The device code is as good as a password while it lasts. It stays in the sealed cookie.
		writePending(cookies, url, { kind: 'opencode', deviceCode, interval, expiresAt });
		return Response.json({
			userCode,
			url: open,
			interval,
			secondsLeft: Math.round((expiresAt - Date.now()) / 1000)
		});
	} catch (error) {
		return Response.json(
			{ status: error instanceof SignInError ? error.code : 'unexpected' },
			{ status: 502 }
		);
	}
};
