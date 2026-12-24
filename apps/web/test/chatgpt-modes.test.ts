// C8: which ChatGPT sign-in is allowed where. The configuration is passed in, so no environment
// variable has to be switched on to test the approved site.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import type { ChatGptConfig } from '../src/lib/server/sso/chatgpt.js';

let lib: typeof import('../src/lib/server/sso/chatgpt.js');
beforeAll(async () => {
	vi.doMock('$app/env/private', () => ({
		ACCOUNT_COOKIE_SECRET: '',
		CHATGPT_HOSTED_APPROVED: '',
		OPENAI_SIWC_CLIENT_ID: '',
		OPENAI_SIWC_CLIENT_SECRET: '',
		VERCEL: '',
		QL_FAKE_PROVIDERS: ''
	}));
	lib = await import('../src/lib/server/sso/chatgpt.js');
});

const config = (over: Partial<ChatGptConfig> = {}): ChatGptConfig => ({
	vercel: false,
	approved: false,
	clientId: '',
	clientSecret: '',
	...over
});
const approved = { approved: true, clientId: 'siwc_fixture' };
const LOCAL = 'http://127.0.0.1:5173/market';
const LOCALHOST = 'http://localhost:5173/market';
const PUBLIC = 'https://quiet-loss.test/market';

test.each<[string, string, Partial<ChatGptConfig>, string]>([
	['own computer', LOCAL, {}, 'local'],
	['own computer, whatever the approval says', LOCAL, approved, 'local'],
	['localhost', LOCALHOST, {}, 'local-move'],
	['public and approved', PUBLIC, { ...approved, vercel: true }, 'hosted'],
	['public, not approved', PUBLIC, { vercel: true }, 'ways'],
	['public, a client id but no approval', PUBLIC, { vercel: true, clientId: 'x' }, 'ways'],
	['public, approval but no client id', PUBLIC, { vercel: true, approved: true }, 'ways'],
	['127.0.0.1 on Vercel', LOCAL, { vercel: true }, 'ways'],
	['127.0.0.1 on Vercel, approved', LOCAL, { ...approved, vercel: true }, 'ways'],
	['localhost on Vercel', LOCALHOST, { vercel: true }, 'ways'],
	['a public address without https', 'http://quiet-loss.test/', approved, 'ways'],
	['another address of this computer', 'http://192.168.1.4:5173/', {}, 'ways'],
	['a host that only starts like ours', 'http://127.0.0.1.example.invalid/', {}, 'ways']
])('%s', (_, url, over, mode) => {
	expect(lib.chatGptMode(new URL(url), config(over))).toBe(mode);
});

describe('beginChatGpt', () => {
	const query = (location: string) => Object.fromEntries(new URL(location).searchParams);

	test('goes to OpenAI over https, with nothing secret in the address', () => {
		const { location, pending } = lib.beginChatGpt(new URL(LOCAL), 'local', null, '/lab', config());
		expect(location).toMatch(/^https:\/\/auth\.openai\.com\/api\/accounts\/authorize\?/);
		expect(location).not.toContain(pending.verifier);
		expect(pending.verifier.length).toBeGreaterThanOrEqual(43);
		expect(new Set([pending.state, pending.nonce, pending.verifier]).size).toBe(3);
	});

	test('the hosted client never borrows the local one', () => {
		const install = { hostId: 'urn:uuid:fixture', clientId: 'oaiapp_local' };
		const { location } = lib.beginChatGpt(
			new URL(PUBLIC),
			'hosted',
			install,
			'/lab',
			config({ ...approved, clientSecret: 'FIXTURE hosted secret' })
		);
		expect(query(location)).toMatchObject({
			client_id: 'siwc_fixture',
			redirect_uri: 'https://quiet-loss.test/api/accounts/chatgpt/callback'
		});
		expect(location).not.toMatch(/ext_agent_host_id|agent_name_hint|oaiapp_local|FIXTURE/);
	});
});
