// What a visitor was about to do when they had to connect an AI first. It lives in the tab, because a
// ChatGPT sign-in leaves the page and comes back to a new one.

const keyOf = (room: string) => `ql:draft:${room}`;

export function saveDraft(room: string, draft: object | null): void {
	try {
		if (draft) sessionStorage.setItem(keyOf(room), JSON.stringify(draft));
		else sessionStorage.removeItem(keyOf(room));
	} catch {
		// Then only a sign-in that leaves the page forgets it.
	}
}

export function readDraft<T>(room: string): T | null {
	try {
		return JSON.parse(sessionStorage.getItem(keyOf(room)) ?? 'null') as T | null;
	} catch {
		return null;
	}
}

/** The part of the address after the #. It never reaches a server, so a sign-in can't bring it back. */
export const keepHash = (): void =>
	saveDraft('hash', location.hash ? { path: location.pathname, hash: location.hash } : null);

export function restoreHash(): void {
	const kept = readDraft<{ path: string; hash: string }>('hash');
	saveDraft('hash', null);
	if (kept && kept.path === location.pathname && !location.hash)
		history.replaceState(history.state, '', `${location.search}${kept.hash}`);
}
