import { writable } from 'svelte/store';

export interface AnnotationInputState {
    visible: boolean;
    x: number;
    y: number;
    relX: number;
    relY: number;
    fontSize: number;
    editingIndex: number; // -1 if creating new, otherwise index of annotation being edited
}

export const annotationInput = writable<AnnotationInputState>({
    visible: false,
    x: 0,
    y: 0,
    relX: 0,
    relY: 0,
    fontSize: 16,
    editingIndex: -1
});