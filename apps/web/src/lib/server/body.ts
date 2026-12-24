import { error } from '@sveltejs/kit';
import * as v from 'valibot';

/** Reads and checks a JSON body. Refuses before parsing when it is too big. */
export async function readBody<S extends v.GenericSchema>(
	request: Request,
	schema: S,
	maxBytes: number
): Promise<v.InferOutput<S>> {
	if (Number(request.headers.get('content-length') ?? 0) > maxBytes) error(413, 'Too large');
	const bytes = await request.arrayBuffer();
	if (bytes.byteLength > maxBytes) error(413, 'Too large');
	let json: unknown;
	try {
		json = JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		error(400, 'Not valid JSON');
	}
	const parsed = v.safeParse(schema, json);
	if (!parsed.success) error(400, 'Not a valid request');
	return parsed.output;
}
