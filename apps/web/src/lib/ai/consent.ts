/** Change this when the words in the sheet change: everyone is then asked again. */
export const CONSENT_VERSION = '1';
const KEY = 'ql:ai-consent';

export function hasConsent(): boolean {
	try {
		return localStorage.getItem(KEY) === CONSENT_VERSION;
	} catch {
		return false;
	}
}
export function giveConsent(): void {
	try {
		localStorage.setItem(KEY, CONSENT_VERSION);
	} catch {
		// Asked again next time.
	}
}
