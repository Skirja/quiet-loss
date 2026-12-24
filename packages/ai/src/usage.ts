import { emptyUsage, type Usage } from './types.ts';

type Loose = Record<string, unknown> | null | undefined;
const num = (value: unknown): number | null =>
	typeof value === 'number' && Number.isFinite(value) ? value : null;
const obj = (value: unknown): Loose =>
	value && typeof value === 'object' ? (value as Record<string, unknown>) : null;

/** Total input minus the cached parts, when the provider counts them together. */
const fresh = (total: number | null, ...cached: (number | null)[]): number | null =>
	total === null ? null : Math.max(0, total - cached.reduce<number>((sum, n) => sum + (n ?? 0), 0));

/** Chat Completions usage. OpenCode adds its own, more precise block. */
export function chatUsage(raw: Loose): Usage {
	const usage = emptyUsage();
	if (!raw) return usage;
	const opencode = obj(raw.opencode);
	const tokens = obj(opencode?.tokens);
	if (tokens) {
		return {
			...usage,
			input: num(tokens.input),
			output: num(tokens.output),
			reasoning: num(tokens.reasoning),
			cache_read: num(tokens.cache_read),
			cache_write_5m: num(tokens.cache_write_5m),
			cache_write_1h: num(tokens.cache_write_1h),
			list_usd: num(opencode?.list_cost),
			billing: typeof opencode?.billing_source === 'string' ? opencode.billing_source : null
		};
	}
	const input = obj(raw.prompt_tokens_details);
	const output = obj(raw.completion_tokens_details);
	const cache_read = num(input?.cached_tokens);
	const cache_write_other = num(input?.cache_write_tokens);
	return {
		...usage,
		input: fresh(num(raw.prompt_tokens), cache_read, cache_write_other),
		output: num(raw.completion_tokens),
		reasoning: num(output?.reasoning_tokens),
		cache_read,
		cache_write_other
	};
}

export function responsesUsage(raw: Loose): Usage {
	const usage = emptyUsage();
	if (!raw) return usage;
	const input = obj(raw.input_tokens_details);
	const cache_read = num(input?.cached_tokens);
	const cache_write_other = num(input?.cache_write_tokens);
	return {
		...usage,
		input: fresh(num(raw.input_tokens), cache_read, cache_write_other),
		output: num(raw.output_tokens),
		reasoning: num(obj(raw.output_tokens_details)?.reasoning_tokens),
		cache_read,
		cache_write_other
	};
}

/** Anthropic sends input counts first and a running output count later. */
export function anthropicUsage(start: Loose, delta: Loose): Usage {
	const usage = emptyUsage();
	const all = {
		...start,
		...Object.fromEntries(Object.entries(delta ?? {}).filter(([, v]) => v !== null))
	};
	const writes = obj(all.cache_creation);
	return {
		...usage,
		input: num(all.input_tokens),
		output: num(all.output_tokens),
		reasoning: num(obj(all.output_tokens_details)?.thinking_tokens),
		cache_read: num(all.cache_read_input_tokens),
		cache_write_5m: num(writes?.ephemeral_5m_input_tokens),
		cache_write_1h: num(writes?.ephemeral_1h_input_tokens),
		cache_write_other: writes ? null : num(all.cache_creation_input_tokens)
	};
}

/** Everything the model read, the way AI Connect counts it. */
export function totalInput(usage: Usage): number | null {
	if (usage.input === null) return null;
	return (
		usage.input +
		(usage.cache_read ?? 0) +
		(usage.cache_write_5m ?? 0) +
		(usage.cache_write_1h ?? 0) +
		(usage.cache_write_other ?? 0)
	);
}

export function cacheWritten(usage: Usage): number | null {
	const parts = [usage.cache_write_5m, usage.cache_write_1h, usage.cache_write_other];
	return parts.every((p) => p === null) ? null : parts.reduce<number>((a, b) => a + (b ?? 0), 0);
}
