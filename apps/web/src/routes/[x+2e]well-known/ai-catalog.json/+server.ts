import type { RequestHandler } from './$types';

export const prerender = false;

export const GET: RequestHandler = ({ url }) =>
	Response.json(
		{
			specVersion: '1.0',
			entries: [
				{
					identifier: `urn:air:${url.hostname}:mcp:quiet-loss`,
					type: 'application/mcp-server-card+json',
					url: '/mcp/server-card'
				}
			]
		},
		{
			headers: {
				'content-type': 'application/ai-catalog+json',
				'access-control-allow-origin': '*',
				'cache-control': 'public, max-age=3600'
			}
		}
	);
