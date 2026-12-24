// @tensorpass/aiconnect-elements ships no types.
declare module '@tensorpass/aiconnect-elements/aiconnect-elements.js';

declare namespace svelteHTML {
	interface IntrinsicElements {
		'aiconnect-chat': Record<string, string | undefined>;
	}
}
