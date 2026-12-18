import { canvasState } from '$lib/state';
import { draw } from '$lib/features/draw';
import { resetRecentTileSelection } from '$lib/stores/mouse';

/**
 * Sets the active drawing layer and updates the UI accordingly.
 *
 * It updates the global state => canvasState.currentLayer
 *
 *
 * @param newLayer - new active layer
 * @returns void
 */
export const setLayer = (newLayer: number): void => {
	//Auto-Line Feature
	resetRecentTileSelection();
	//draw(); // necessary?

	//Update the layer
	canvasState.currentLayer = newLayer;
	//Update the UI to show updated layer
	const oldActiveLayer = document.querySelector('.layer.active') as HTMLElement | null;
	const oldActiveIcon = document.querySelector('.pen-icon.active') as HTMLElement | null;

	//active layer exists? -> remove active class from both
	if (oldActiveLayer) {
		oldActiveLayer.classList.remove('active');
		oldActiveIcon?.classList.remove('active');
	}
	//active class to new layer
	document.querySelector(`[tile-layer="${canvasState.currentLayer}"]`)?.classList.add('active');
	document.querySelector(`[tile1-layer="${canvasState.currentLayer}"]`)?.classList.add('active');
};
