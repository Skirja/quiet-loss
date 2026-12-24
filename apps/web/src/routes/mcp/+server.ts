import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createMcpServer } from '#lib/server/mcp.js';
import type { RequestHandler } from './$types';

// Open to every origin: the tools only read published data and use no cookies.
const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'POST, OPTIONS',
	'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-session-id',
	'access-control-expose-headers': 'mcp-protocol-version'
};

export const prerender = false;

export const POST: RequestHandler = async ({ request }) => {
	// No sessions: a new server and transport for every request.
	const server = createMcpServer();
	const transport = new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
		enableJsonResponse: true
	});
	if (Number(request.headers.get('content-length') ?? 0) > 64 * 1024)
		return new Response('Too large', { status: 413, headers: CORS });
	await server.connect(transport);
	try {
		const response = await transport.handleRequest(request);
		for (const [name, value] of Object.entries(CORS)) response.headers.set(name, value);
		return response;
	} finally {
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
