import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';

export const POLL_MS = 4000;
let client: Promise<SupabaseClient> | undefined;

// Loaded on demand: supabase-js is as big as the rest of a room.
const connect = () =>
	(client ??= import('@supabase/supabase-js').then(({ createClient }) =>
		createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
			auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
		})
	));

/** Calls `refresh` whenever the room may have changed. Returns a function that stops it. */
export function listenToRoom(topic: string, refresh: () => void): () => void {
	let stopped = false;
	let channel: RealtimeChannel | undefined;
	let timer: ReturnType<typeof setInterval> | undefined;
	const poll = (on: boolean) => {
		clearInterval(timer);
		timer = on && !stopped ? setInterval(refresh, POLL_MS) : undefined;
	};
	// Ask every few seconds until the bell has proven that it works, and again when it stops.
	poll(true);
	if (PUBLIC_SUPABASE_URL && PUBLIC_SUPABASE_PUBLISHABLE_KEY)
		connect()
			.then((supabase) => {
				if (stopped) return;
				channel = supabase
					.channel(`room:${topic}`, {
						config: { private: false, broadcast: { replication_ready: true } }
					})
					// Only a bell. Anyone who knows the topic could ring it, so what it says is ignored.
					.on('broadcast', { event: 'changed' }, () => refresh())
					.on('system', {}, (payload: { extension?: string; status?: string }) => {
						if (payload.extension !== 'system') return;
						poll(payload.status !== 'ok');
						refresh();
					})
					.subscribe((status) => {
						if (!stopped && String(status) !== 'SUBSCRIBED') poll(true);
					});
			})
			.catch(() => poll(true));
	return () => {
		stopped = true;
		poll(false);
		if (channel)
			void client?.then((supabase) => supabase.removeChannel(channel as RealtimeChannel));
	};
}
