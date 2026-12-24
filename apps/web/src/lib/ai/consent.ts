/** Change this when the words in the sheet change: everyone is then asked again. */
export const CONSENT_VERSION = '1';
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
