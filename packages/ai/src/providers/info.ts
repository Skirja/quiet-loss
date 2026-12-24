import type { Account, ProviderId } from '../types.ts';

export const USER_AGENT = 'quiet-loss/0.1.0';

export interface ProviderInfo {
	name: string;
	/** Fixed on purpose. A visitor who could choose this could aim our server at any address. */
	baseUrl: string;
	modelsUrl: string;
	wire: 'chat' | 'responses' | 'anthropic';
	keyPage: string | null;
	signIn: boolean;
}

const OPENCODE = 'https://opencode.ai/inference/go';
export const GO_USAGE_URL = `${OPENCODE}/v1/usage`;

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
	'opencode-go': {
		name: 'OpenCode Go',
		baseUrl: `${OPENCODE}/openai/v1`,
		modelsUrl: `${OPENCODE}/v1/models`,
		wire: 'chat',
		keyPage: 'https://opencode.ai/console',
		signIn: true
	},
	openai: {
		name: 'OpenAI',
		baseUrl: 'https://api.openai.com/v1',
		modelsUrl: 'https://api.openai.com/v1/models',
		wire: 'responses',
		keyPage: 'https://platform.openai.com/api-keys',
		signIn: false
	},
	chatgpt: {
		name: 'ChatGPT',
		baseUrl: 'https://api.openai.com/v1',
		modelsUrl: 'https://api.openai.com/v1/models',
		wire: 'responses',
		keyPage: null,
		signIn: true
	},
	gemini: {
		name: 'Gemini',
		baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
		modelsUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/models',
		wire: 'chat',
		keyPage: 'https://aistudio.google.com/apikey',
		signIn: false
	},
	anthropic: {
		name: 'Anthropic',
		baseUrl: 'https://api.anthropic.com/v1',
		modelsUrl: 'https://api.anthropic.com/v1/models?limit=1000',
		wire: 'anthropic',
		keyPage: 'https://platform.claude.com/settings/keys',
		signIn: false
	}
};

export function authHeaders(account: Account): Record<string, string> {
	return account.provider === 'anthropic'
		? { 'x-api-key': account.secret, 'anthropic-version': '2026-10-21' }
		: { authorization: `Bearer ${account.secret}` };
}
