import { redirect } from '@sveltejs/kit';
import {
	accountsEnabled,
	readInstall,
	writeInstall,
	writePending
} from '#lib/server/account-cookie.js';
import { beginChatGpt, chatGptMode } from '#lib/server/sso/chatgpt.js';
import type { RequestHandler } from './$types';

/** Only pages of this site that can connect an AI account. */
const backTo = (path: string | null) =>
	path && /^\/(talk-down|market|market\/room|lab|how-to-play)?$/.test(path) ? path : '/talk-down';

export const GET: RequestHandler = ({ cookies, url }) => {
	const back = backTo(url.searchParams.get('back'));
	const mode = chatGptMode(url);
	if (!accountsEnabled || mode === 'ways') redirect(303, `${back}?chatgpt=ways`);
	if (mode === 'local-move') {
		// OpenAI only returns to 127.0.0.1, and cookies do not cross over from localhost.
		const moved = new URL(url);
		moved.hostname = '127.0.0.1';
		redirect(303, moved, { external: true });
	}
	const { location, pending, install } = beginChatGpt(url, mode, readInstall(cookies, url), back);
	writePending(cookies, url, pending);
	writeInstall(cookies, url, install);
	redirect(303, location, { external: true });
};
