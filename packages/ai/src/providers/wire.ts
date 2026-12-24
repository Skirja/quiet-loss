import type { ChatRequest, ChatResult } from '../types.ts';

export interface Sink {
	model(name: string): void;
	text(delta: string): void;
}

/** One provider's dialect: how to ask, and how to read the answer back. */
export interface Wire {
	path: string;
	/** `room` is extra output for hidden reasoning. */
	body(request: ChatRequest, room: number, signedIn: boolean): Record<string, unknown>;
	read(
		body: ReadableStream<Uint8Array>,
		sink: Sink
	): Promise<Pick<ChatResult, 'toolCalls' | 'finishReason' | 'usage'>>;
}
