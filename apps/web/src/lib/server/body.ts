import { error } from '@sveltejs/kit';
import * as v from 'valibot';

/**
 * Reads and checks a JSON body. Refuses before parsing when it is too big. `limitFor` can set a lower
 * limit once it is clear what the body is.
 */
export async function readBody<S extends v.GenericSchema>(
	request: Request,
	schema: S,
	maxBytes: number,
	limitFor?: (body: v.InferOutput<S>) => number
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
	if (limitFor && bytes.byteLength > limitFor(parsed.output)) error(413, 'Too large');
	return parsed.output;
}
