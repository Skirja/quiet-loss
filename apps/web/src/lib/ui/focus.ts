import { tick } from 'svelte';

/**
 * A button that switches itself off while it works loses the focus. Call this first, and call what it
 * returns once the button is back, so a sheet opened next can give the focus back when it closes.
 */
export function holdFocus(): () => Promise<void> {
	const at = document.activeElement;
	return async () => {
		await tick();
		if (at instanceof HTMLElement && at.isConnected && document.activeElement === document.body)
			at.focus({ preventScroll: true });
	};
}
