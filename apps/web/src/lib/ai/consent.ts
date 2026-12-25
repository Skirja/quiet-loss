/**
 * Remembers that the visitor connected an AI here, after reading what happens with it. Rooms then look
 * for that AI on their own. Change the version when those words change.
 */
export const CONSENT_VERSION = '2';
const KEY = 'ql:ai-consent';
/** Browsers may refuse to store anything. A yes then holds for as long as the page is open. */
let given = false;

export function hasConsent(): boolean {
	if (given) return true;
	try {
		return localStorage.getItem(KEY) === CONSENT_VERSION;
	} catch {
		return false;
	}
}
export function giveConsent(): void {
	given = true;
	try {
		localStorage.setItem(KEY, CONSENT_VERSION);
	} catch {
		// Asked again on the next visit.
	}
}
