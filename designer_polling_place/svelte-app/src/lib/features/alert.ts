import { writable } from 'svelte/store';

export interface AlertData {
	message: string;
	//callback when alert is dismissed
	resolve: () => void;
}

//null when no alert is shown
export const alertStore = writable<AlertData | null>(null);

/**
 * Shows a custom alert.
 * Returns a promise that resolves when the alert is dismissed.
 */
export function customAlert(message: string): Promise<void> {
	return new Promise((resolve) => {
		alertStore.set({ message: message, resolve });
	});
}

/**
 * Clears the alert.
 */
export function clearAlert() {
	alertStore.set(null);
}
