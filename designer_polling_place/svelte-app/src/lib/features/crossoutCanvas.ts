import { COLS, ROWS, canvasState, TILE_SIZE } from '$lib/state';
import { draw } from '$lib/features/draw';
import { annotations } from '$lib/features/annotations';

let overlayCanvas: HTMLCanvasElement | null = null;

export function clearCrossoutCanvas() {
	if (overlayCanvas && overlayCanvas.parentNode) {
		overlayCanvas.parentNode.removeChild(overlayCanvas);
	}
	overlayCanvas = null;
}

/**
 * Draw diagonal stripes over every tile NOT in the given layer index
 * @param layerIdx 0=ground,1=walls,2=equipment,3=markers
 */
export function crossoutLayer(layerIdx: number) {
	clearCrossoutCanvas();
	draw(true); 

	const gridEl = document.getElementById('gridlines');
	const mainCanvas = gridEl?.querySelector('canvas') as HTMLCanvasElement | null;
	if (!gridEl || !mainCanvas) return;

	// create overlay canvas
	overlayCanvas = document.createElement('canvas');
	const dpr = window.devicePixelRatio || 1;
	const tilePx = TILE_SIZE * dpr;

	// backing-store size (matches mainCanvas)
	overlayCanvas.width = mainCanvas.width;
	overlayCanvas.height = mainCanvas.height;

	// CSS display size (so overflow/scroll works)
	overlayCanvas.style.position = 'absolute';
	overlayCanvas.style.top = '0';
	overlayCanvas.style.left = '0';
	overlayCanvas.style.pointerEvents = 'none';
	overlayCanvas.style.zIndex = '10';
	overlayCanvas.style.width = mainCanvas.style.width || `${mainCanvas.width / dpr}px`;
	overlayCanvas.style.height = mainCanvas.style.height || `${mainCanvas.height / dpr}px`;

	gridEl.appendChild(overlayCanvas);

	const ctx = overlayCanvas.getContext('2d');
	if (!ctx) return;

	// build a hi-DPI diagonal stripe pattern
	const p = document.createElement('canvas');
	p.width = p.height = 8 * dpr; // TODO why 8?
	const pctx = p.getContext('2d')!;
	pctx.strokeStyle = 'rgba(255,0,0,0.7)';
	pctx.lineWidth = 2 * dpr;
	pctx.beginPath();
	pctx.moveTo(0, 8 * dpr);
	pctx.lineTo(8 * dpr, 0);
	pctx.stroke();
	const pattern = ctx.createPattern(p, 'repeat')!;

	// fill every cell not in the target layer
	ctx.fillStyle = pattern;
	for (let y = 0; y < ROWS; y++) {
		for (let x = 0; x < COLS; x++) {
			const key = `${x}-${y}`;
			if (!canvasState.layers[layerIdx][key]) {
				ctx.fillRect(x * tilePx, y * tilePx, tilePx, tilePx);
			}
		}
	}

	const rect = overlayCanvas.getBoundingClientRect();
	// "unfill" the hitboxes of the annotations
	annotations.forEach(a => {
		if (!a.width || !a.height) return;
		// convert annotation width&height relative to width and height of canvas (0-1)
		const normW = a.width  / rect.width;
		const normH = a.height / rect.height;
		// position & size (in canvas pixels)
		const pixelLeft = a.relX * overlayCanvas.width;
		const pixelTop = a.relY * overlayCanvas.height;
		const pixelWidth = normW * overlayCanvas.width;
		const pixelHeight = normH * overlayCanvas.height;
		// annotation stores relY as the top
		const pixelY = pixelTop - pixelHeight;
		// clear the hitbox
		ctx.clearRect(pixelLeft, pixelY, pixelWidth, pixelHeight);
	});
	// ensure parent is positioned for absolute children
	gridEl.style.position = gridEl.style.position || 'relative';
}
