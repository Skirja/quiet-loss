import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createMcpServer } from '#lib/server/mcp.js';
import { allowed } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

// Open to every origin: the tools only read published data and use no cookies.
const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'POST, OPTIONS',
	'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-session-id',
	'access-control-expose-headers': 'mcp-protocol-version'
};

export const prerender = false;

const MAX_BODY = 64 * 1024;
const refuse = (status: number, message: string) =>
	Response.json(
		{ jsonrpc: '2.0', error: { code: -32600, message }, id: null },
		{ status, headers: CORS }
	);

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	if (!(await allowed('mcp', getClientAddress(), 600, 3600)))
		return refuse(429, 'Too many requests');
	const body = await request.arrayBuffer();
	if (body.byteLength > MAX_BODY) return refuse(413, 'Too large');
	let parsedBody: unknown;
	try {
		parsedBody = JSON.parse(new TextDecoder().decode(body));
	} catch {
		return refuse(400, 'Not valid JSON');
	}
	// The protocol versions we serve have no batches. One that cancels its own call would never end.
	if (Array.isArray(parsedBody)) return refuse(400, 'Batches are not supported');

	// No sessions: a new server and transport for every request.
	const server = createMcpServer();
	const transport = new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
		enableJsonResponse: true
	});
	await server.connect(transport);
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		const response = await Promise.race([
			transport.handleRequest(request, { parsedBody }),
			new Promise<Response>((resolve) => {
				timer = setTimeout(() => resolve(refuse(503, 'Took too long')), 10_000);
			})
		]);
		for (const [name, value] of Object.entries(CORS)) response.headers.set(name, value);
		return response;
	} finally {
		clearTimeout(timer);
		await server.close();
	}
};

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });

const notAllowed: RequestHandler = () =>
	Response.json(
		{ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null },
		{ status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } }
	);
export const GET = notAllowed;
export const DELETE = notAllowed;
