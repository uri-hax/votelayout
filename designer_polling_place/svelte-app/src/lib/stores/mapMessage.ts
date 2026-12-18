import { writable } from "svelte/store";

export const mapMessage = writable<string | null>(null);
