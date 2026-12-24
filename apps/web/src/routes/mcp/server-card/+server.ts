import type { RequestHandler } from './$types';

export const prerender = false;

/** MCP Server Card, so other apps can find the tools. */
export const GET: RequestHandler = ({ url }) =>
	Response.json(
		{
			$schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
			name: `${url.hostname.split('.').reverse().join('.')}/quiet-loss`,
			version: '1.0.0',
			title: 'Quiet Loss',
			description:
				'Read-only findings, replays and methods of the Quiet Loss negotiation experiments',
			remotes: [
				{
					type: 'streamable-http',
					url: `${url.origin}/mcp`,
					supportedProtocolVersions: ['2025-11-25', '2025-06-18']
				}
			]
		},
		{
			headers: {
				'content-type': 'application/mcp-server-card+json',
				'access-control-allow-origin': '*',
				'cache-control': 'public, max-age=3600'
			}
		}
	);
