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

interface Left {
	path: string;
	hash: string;
	/** A room was waiting for this sign-in. */
	waiting: boolean;
}

/**
 * Call it right before a sign-in may leave the page. The part of the address after the # never reaches a
 * server, so a sign-in can't bring it back.
 */
export const leaving = (waiting: boolean): void =>
	saveDraft('left', { path: location.pathname, hash: location.hash, waiting } satisfies Left);
/** The sign-in stayed in its own window after all, or is over. */
export const stayed = (): void => saveDraft('left', null);

/**
 * Whether a sign-in that a room was waiting for has just come back to this page. Only then may the room go
 * on with what was pressed. A reload, a sign-in from the header or a later visit only gets its choices back.
 */
export function cameBack(): boolean {
	const left = readDraft<Left>('left');
	stayed();
	const query = new URLSearchParams(location.search);
	const answered = query.has('chatgpt') || query.has('code') || query.has('error');
	if (!left || !answered || left.path !== location.pathname) return false;
	if (left.hash && !location.hash)
		history.replaceState(history.state, '', `${location.search}${left.hash}`);
	return left.waiting;
}
