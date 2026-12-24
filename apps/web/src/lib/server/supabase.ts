import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_SECRET_KEY, SUPABASE_URL } from '$app/env/private';
import type { Database } from './database.types.js';

let client: SupabaseClient<Database> | null = null;

/** null when no database is configured. Callers must have an answer for that. */
export function database(): SupabaseClient<Database> | null {
	if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) return null;
	return (client ??= createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, {
		auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
	}));
}
