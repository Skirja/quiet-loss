export interface ToolCall {
	id: string;
	name: string;
	arguments: Record<string, unknown>;
	/** What the provider wants back with the call, untouched. Gemini signs its calls this way. */
	extraContent?: Record<string, unknown>;
}

export interface ToolDefinition {
	name: string;
	description: string;
	inputSchema: Record<string, unknown>;
}

export type Message =
	| { role: 'system' | 'user'; content: string }
	| { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
	| { role: 'tool'; toolCallId: string; name: string; content: string };

export type ProviderId = 'opencode-go' | 'openai' | 'chatgpt' | 'gemini' | 'anthropic';

export interface Account {
	provider: ProviderId;
	/** An API key or an access token. Never logged, never sent back to the page. */
	secret: string;
	/** True when `secret` came from a sign-in. A 401 then means "sign in again", not "wrong key". */
	signedIn?: boolean;
}

export interface ChatRequest {
	model: string;
	messages: Message[];
	/** What the visitor may read. Room for hidden reasoning is added on top when it is needed. */
	maxTokens: number;
	/** Stable for one side of one negotiation. Providers route and cache by it. */
	conversation: string;
	/** Lowest effort the model supports, or null to send nothing. */
	effort: string | null;
	/** True when the model reasons before it answers and cannot be told not to. */
	thinks?: boolean;
	jsonSchema?: Record<string, unknown> | null;
	tools?: ToolDefinition[];
	/** Anthropic only: false when the model refuses to run without thinking. */
	canDisableThinking?: boolean;
}

export type ChatEvent =
	{ kind: 'start'; providerName: string; model: string } | { kind: 'text'; delta: string };

/** Tokens as the provider reported them. null means "not reported", which is not the same as 0. */
export interface Usage {
	/** Fresh input, without cache reads and writes. */
	input: number | null;
	/** Includes reasoning. */
	output: number | null;
	reasoning: number | null;
	cache_read: number | null;
	cache_write_5m: number | null;
	cache_write_1h: number | null;
	/** Writes whose lifetime the provider does not say. */
	cache_write_other: number | null;
	/** List price in US$, when the provider reports it. */
	list_usd: number | null;
	/** Which pocket paid: "go", "balance", ... OpenCode only. */
	billing: string | null;
}

export interface ChatResult {
	text: string;
	toolCalls: ToolCall[];
	finishReason: 'stop' | 'length' | 'toolCalls' | 'contentFilter';
	model: string;
	providerName: string;
	usage: Usage;
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface CallOptions {
	fetch?: Fetch;
	signal?: AbortSignal;
	onEvent?: (event: ChatEvent) => void;
	/** Tests point this at a fake server. Visitors can never choose an address. */
	baseUrl?: string;
}

export const emptyUsage = (): Usage => ({
	input: null,
	output: null,
	reasoning: null,
	cache_read: null,
	cache_write_5m: null,
	cache_write_1h: null,
	cache_write_other: null,
	list_usd: null,
	billing: null
});
