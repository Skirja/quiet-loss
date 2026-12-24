export interface ServerEvent {
	event: string | null;
	data: string;
}

/** Turns bytes into server-sent events, wherever the network happens to cut them. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ServerEvent> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let event: string | null = null;
	let data: string[] = [];

	function* take(final: boolean): Generator<ServerEvent> {
		for (;;) {
			const at = buffer.search(/[\r\n]/);
			if (at < 0) break;
			// A lone \r at the very end may be the first half of \r\n.
			if (buffer[at] === '\r' && at === buffer.length - 1 && !final) break;
			const line = buffer.slice(0, at);
			buffer = buffer.slice(at + (buffer.startsWith('\r\n', at) ? 2 : 1));
			if (line === '') {
				if (data.length) yield { event, data: data.join('\n') };
				event = null;
				data = [];
			} else if (!line.startsWith(':')) {
				const colon = line.indexOf(':');
				const field = colon < 0 ? line : line.slice(0, colon);
				const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
				if (field === 'data') data.push(value);
				else if (field === 'event') event = value;
			}
		}
	}

	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			yield* take(false);
		}
		buffer += `${decoder.decode()}\n\n`;
		yield* take(true);
	} finally {
		// Also runs when the caller stops early, so the provider stops writing too.
		await reader.cancel().catch(() => undefined);
	}
}

export function parseJson(data: string): Record<string, unknown> | null {
	try {
		const value: unknown = JSON.parse(data);
		return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}
