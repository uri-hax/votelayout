import { writable } from "svelte/store";

/** 
 * Toast Types
 */
export enum ToastType {
	SUCCESS = 'success',
	WARNING = 'warning',
	ERROR = 'error'
}

/**
 * Represents a toast notification.
 * @property id - Unique toast ID
 * @property message - Text to display
 * @property type - Toast style/type (success, warning, error)
 * @property duration - Time in ms before auto-dismissal
 */
export type Toast = {
    id: number;
    message: string;
    type?: ToastType;
    duration?: number; 
};

/**
 * Creates a Svelte store for managing toast notifications.
 * Allows adding new toast notifications with a message, type and duration,
 * Keep track of the current toasts and removes the oldest one once MAX_TOASTS+1 is reached.
 * @returns A Svelte store for managing toast notifications.
 */
function createToastStore() {
    const { subscribe, update } = writable<Toast[]>([]);
    let id = 0;
    const MAX_TOASTS = 4;

    function addToast(message: string, type: Toast['type'] = ToastType.WARNING, duration = 5000) {
        let skipAdd = false;
        update((toasts) => {
            // check for duplicate message
            if (toasts.some(t => t.message === message)) {
                skipAdd = true;
                return toasts;
            }

            const toast: Toast = { id: ++id, message, type, duration };
            let newToasts = toasts;
            if (toasts.length >= MAX_TOASTS) {
                newToasts = toasts.slice(1);
            }
            setTimeout(() => removeToast(toast.id), duration);
            return [...newToasts, toast];
        });
        // was the toast was added?
        return !skipAdd;
    }

    function removeToast(id: number) {
        update((toasts) => toasts.filter((t) => t.id !== id));
    }

    return {
        subscribe,
        addToast,
        removeToast,
    };
}

export const toasts = createToastStore();
