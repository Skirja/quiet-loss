import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const handle: Handle = async ({ event, resolve }) => {
	const { request, url, route } = event;
	// SvelteKit checks Origin only for form-like bodies, and only in production. We check every
	// write. /mcp is open on purpose: it is read-only, uses no cookies, and its clients send no Origin.
	if (
		UNSAFE.has(request.method) &&
		(route.id as string | null) !== '/mcp' &&
		request.headers.get('origin') !== url.origin
	)
		return Response.json({ message: 'Cross-origin request refused' }, { status: 403 });

	const response = await resolve(event);
	// Prerendered pages never pass through here. They get these from vercel.json.
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'no-referrer');
	response.headers.set('x-frame-options', 'DENY');
	if (url.pathname.startsWith('/api/') && !response.headers.has('cache-control'))
		response.headers.set('cache-control', 'no-store');
	return response;
};

export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind !== 'unknown') return;
	// Never log bodies, cookies, headers or messages: they may hold a visitor's words or key.
	console.error(
		JSON.stringify({
			failed: event.route.id,
			error: error instanceof Error ? error.name : 'unknown'
		})
	);
	return { message: 'Something went wrong' };
};
