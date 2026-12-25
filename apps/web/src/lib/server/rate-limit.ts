const HOUR_MS = 3_600_000;
const hours = new Map<string, { hits: number; until: number }>();

/**
 * Counts one hit and says whether it is still allowed this hour. Best effort: each server instance only
 * knows its own, and nothing is ever written down.
 */
export function allowed(what: string, who: string, limit: number): boolean {
	const now = Date.now();
	// Every hour is equally long, so the oldest ones stand in front.
	for (const [key, { until }] of hours) {
		if (until > now) break;
		hours.delete(key);
	}
	const key = `${what}|${who}`;
	const hour = hours.get(key) ?? { hits: 0, until: now + HOUR_MS };
	hours.set(key, hour);
	return ++hour.hits <= limit;
}
