import { failure, failureFor, isAbort, AiError, reasonOf } from './errors.ts';
import { authHeaders, GO_USAGE_URL, PROVIDERS, USER_AGENT } from './providers/info.ts';
import type { Account, CallOptions, ProviderId } from './types.ts';

/** US$ per million tokens. null means the provider's list does not say. */
export interface Price {
	input: number | null;
	cacheRead: number | null;
	cacheWrite: number | null;
	output: number | null;
}

export interface ModelInfo {
	id: string;
	name: string;
	price: Price | null;
	/** Whether the list says the model supports structured output. */
	json: boolean | null;
	/** Lowest reasoning effort to ask for, or null to send nothing. */
	effort: string | null;
	/** Reasons before every answer, whatever we ask. Needs extra output room. */
	thinks: boolean;
	canDisableThinking: boolean;
	/** What a month of the Go plan covers for this model, in US$. */
	monthlyUsd: number | null;
}

/** Good and cheap choices. The first one is the default. */
export const CHEAP_MODELS = [
	'hy4-flash',
	'deepseek-v4.1-flash',
	'muse-ember-1.1',
	'kimi-k3.2-flash'
] as const;

const DEFAULTS: Record<ProviderId, readonly RegExp[]> = {
	'opencode-go': [/^hy4-flash$/],
	openai: [/^gpt-[\d.]+-nano$/, /^gpt-[\d.]+-mini$/, /^gpt-/],
	chatgpt: [/mini/, /^gpt-/],
	gemini: [/helium/, /flash-lite/, /flash/, /^gemini-/],
	anthropic: [/^claude-haiku-/, /^claude-sonnet-/, /^claude-/]
};

type Loose = Record<string, unknown>;
const obj = (value: unknown): Loose => (value && typeof value === 'object' ? (value as Loose) : {});
const num = (value: unknown): number | null => (typeof value === 'number' ? value : null);
const str = (value: unknown): string => (typeof value === 'string' ? value : '');

const EFFORTS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
export function lowestEffort(list: unknown): string | null {
	if (!Array.isArray(list)) return null;
	return EFFORTS.find((effort) => list.includes(effort)) ?? null;
}

function fromGo(row: Loose): ModelInfo | null {
	if (row.type !== 'chat') return null;
	const capabilities = obj(row.capabilities);
	const text = obj(obj(row.cost).text);
	const input = obj(text.input);
	const cache = obj(input.cache);
	// Kimi lists a write price, others do not. A missing price stays null.
	const effort = lowestEffort(obj(capabilities.reasoning).effort);
	return {
		id: str(row.id),
		name: str(row.name) || str(row.id),
		price: {
			input: num(input.price),
			cacheRead: num(cache.read),
			cacheWrite: num(cache.write),
			output: num(obj(text.output).price)
		},
		json:
			typeof capabilities.structured_output === 'boolean' ? capabilities.structured_output : null,
		effort,
		thinks: obj(capabilities.reasoning).supported === true && effort !== 'none',
		canDisableThinking: true,
		monthlyUsd: num(obj(obj(row.go).monthly_usage).go)
	};
}

const plain = (id: string, name: string, extra: Partial<ModelInfo> = {}): ModelInfo => ({
	id,
	name,
	price: null,
	json: null,
	effort: null,
	thinks: false,
	canDisableThinking: true,
	monthlyUsd: null,
	...extra
});

export function parseModels(provider: ProviderId, body: unknown): ModelInfo[] {
	const root = obj(body);
	const rows = (
		Array.isArray(root.data) ? root.data : Array.isArray(root.models) ? root.models : []
	).map(obj);
	const models = rows.flatMap((row): ModelInfo[] => {
		const id = str(row.id).replace(/^models\//, '');
		switch (provider) {
			case 'opencode-go': {
				const model = fromGo(row);
				return model ? [model] : [];
			}
			case 'chatgpt':
				return row.visibility === 'list'
					? [
							plain(str(row.slug), str(row.display_name) || str(row.slug), {
								json: true,
								thinks: true
							})
						]
					: [];
			case 'openai':
				// The list mixes in speech, image and embedding models. The pro models refuse a low effort and
				// can think for minutes, and the chat-latest ones take no effort at all.
				return /^gpt-\d/.test(id) &&
					!/audio|realtime|image|tts|transcribe|search|instruct|-pro\b|chat-latest/.test(id)
					? [
							plain(id, id, {
								json: true,
								effort: /^gpt-[5-9]/.test(id) ? 'low' : null,
								thinks: /^gpt-[5-9]/.test(id)
							})
						]
					: [];
			case 'gemini':
				return /^gemini-/.test(id) && !/embedding|image|tts|audio|live/.test(id)
					? [plain(id, id, { json: true, effort: 'low', thinks: true })]
					: [];
			case 'anthropic': {
				const disabled = obj(obj(obj(obj(row.capabilities).thinking).types).disabled).supported;
				return [
					plain(id, str(row.display_name) || id, {
						canDisableThinking: disabled !== false,
						thinks: disabled === false
					})
				];
			}
		}
	});
	return models.filter((m) => m.id);
}

export function defaultModel(provider: ProviderId, models: ModelInfo[]): ModelInfo | null {
	for (const pattern of DEFAULTS[provider]) {
		const found = models.find((m) => pattern.test(m.id));
		if (found) return found;
	}
	return models[0] ?? null;
}

async function getJson(url: string, account: Account, options: CallOptions): Promise<unknown> {
	try {
		const response = await (options.fetch ?? fetch)(url, {
			headers: {
				...(account.secret ? authHeaders(account) : {}),
				accept: 'application/json',
				'user-agent': USER_AGENT
			},
			redirect: 'error',
			signal: options.signal ?? AbortSignal.timeout(15_000)
		});
		if (!response.ok)
			throw failureFor(response.status, account.signedIn ?? account.provider === 'chatgpt', {
				reason: reasonOf((await response.text().catch(() => '')).slice(0, 4000))
			});
		return await response.json();
	} catch (error) {
		if (error instanceof AiError || isAbort(error, options.signal)) throw error;
		throw failure(502, 'provider_unreachable');
	}
}

export const listModels = async (
	account: Account,
	options: CallOptions = {}
): Promise<ModelInfo[]> =>
	parseModels(
		account.provider,
		await getJson(options.baseUrl ?? PROVIDERS[account.provider].modelsUrl, account, options)
	);

export interface Window {
	status: string;
	percent: number;
	resetsAt: string | null;
}
export type Allowance = Record<'rolling' | 'weekly' | 'monthly', Window>;

/** The raw model rows of the public list, for the lab's fingerprints. */
export async function goCatalog(options: CallOptions = {}): Promise<Record<string, unknown>[]> {
	const body = obj(
		await getJson(
			options.baseUrl ?? PROVIDERS['opencode-go'].modelsUrl,
			{ provider: 'opencode-go', secret: '' },
			options
		)
	);
	return Array.isArray(body.data) ? body.data.map(obj) : [];
}

/** How much of the Go plan is used. A wrong key fails here, unlike in the model list. */
export async function readAllowance(
	account: Account,
	options: CallOptions = {}
): Promise<Allowance> {
	const usage = obj(obj(await getJson(options.baseUrl ?? GO_USAGE_URL, account, options)).usage);
	const window = (name: string): Window => {
		const row = obj(usage[name]);
		const percent = num(row.percent);
		if (percent === null)
			throw failure(502, 'provider_down', { reason: 'unexpected usage format' });
		return { status: str(row.status) || 'ok', percent, resetsAt: str(row.resetsAt) || null };
	};
	return { rolling: window('rolling'), weekly: window('weekly'), monthly: window('monthly') };
}

/** Proves that a key works without spending anything. */
export async function checkAccount(account: Account, options: CallOptions = {}): Promise<void> {
	if (account.provider === 'opencode-go') await readAllowance(account, options);
	else await listModels(account, options);
}
