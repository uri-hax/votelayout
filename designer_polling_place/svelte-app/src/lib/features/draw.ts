import { saveMap } from '$lib/backend/map';
import { getAnnotationCanvas, getCanvas } from '$lib/dom';
import { COLS, ROWS, canvasState, stateUpdate, TILE_SIZE, type Layer, globalVisibility } from '$lib/state';
import { toasts, ToastType } from '$lib/stores/toast';
import { allTilesets } from '$lib/tileset';
import { getTilesetIndex } from '$lib/state';
import { annotations } from '$lib/features/annotations';
import { annotationInput } from '$lib/stores/annotationInput';
import { get } from 'svelte/store'
import { tileZoom } from '$lib/stores/items.svelte';

function isTileOffScreen(x: number, y: number, scale: number, canvas: HTMLCanvasElement) {
	// get canvas viewport (what the user can actually see)
	const canvasRect = canvas.getBoundingClientRect(); // x/y relative to viewport
	const viewLeft = 0;
	const viewTop = 0;
	const viewRight = window.innerWidth;
	const viewBottom = window.innerHeight;
	const destX = x * TILE_SIZE;
	const destY = y * TILE_SIZE;
	const drawWidth = TILE_SIZE * scale;
	const drawHeight = TILE_SIZE * scale;
	const renderOffset: number = TILE_SIZE * 5; // in pixels

	// compute the new tile's canvas position in the viewport space
	const screenX = canvasRect.x + destX;
	const screenY = canvasRect.y + destY;

	// check if tile should be on screen: skip tile if completely offscreen
	if (
		screenX + drawWidth < viewLeft - renderOffset || // too far left
		screenX > viewRight + renderOffset || // too far right
		screenY + drawHeight < viewTop - renderOffset || // too far up
		screenY > viewBottom + renderOffset // too far down
	) {
		return true;
	}
	return false;
}

// Preload all tileset images
let allTilesetImages: HTMLImageElement[] = [];
if (typeof window !== 'undefined') {
	allTilesetImages = allTilesets.map((ts) => {
		const img = new window.Image();
		img.src = ts.imageUrl;
		return img;
	});
}

// sw should be faster with reduce DOM calls inside loops
export async function draw(updateMap = false): Promise<void> {
	const canvas = getCanvas();
	if (!canvas) return;
	const annCanvas = getAnnotationCanvas();
	if(!annCanvas) return;

	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	const annCtx = annCanvas.getContext('2d');
	if (!annCtx) return;
	
	// old singular tileset
	//const tilesetImg = document.getElementById('tileset-source') as HTMLImageElement;
	//if (!tilesetImg) return;

	const dpr = window.devicePixelRatio || 1.0;
	const w = COLS * TILE_SIZE;
	const h = ROWS * TILE_SIZE;
	const canvasWidth = w * dpr;
	const canvasHeight = h * dpr;
	checkMaxCanvasPixels(canvasWidth, canvasHeight);

	// avoiding style recalculation multiple times ;)
	canvas.style.cssText = `width:${w}px; height:${h}px;`;
	canvas.width = canvasWidth;
	canvas.height = canvasHeight;
	annCanvas.width = canvasWidth;
	annCanvas.height = canvasHeight;

	// reset transform and clear
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, w, h);
	annCtx.setTransform(1, 0, 0, 1, 0, 0);
	annCtx.clearRect(0, 0, w, h);

	//console.log(tilesetImg.width, tilesetImg.height); // true image dimensions	// re-render canvas
	for (const layer of canvasState.layers) {
		for (const [key, tileData] of Object.entries(layer)) {
			if (tileData[0] === 'ghost') continue;

			// original render strategy
			const [x, y] = key.split('-').map(Number);
			const [sheetX, sheetY] = tileData;
			const scale = (tileData as any[])[2] || 1.0; // zoom scale
			const size = TILE_SIZE * (96.0 / TILE_SIZE); // 96px is what the asset img was created at
			const drawSize = TILE_SIZE * scale;

			// check if tile should be on screen: skip tile if completely offscreen
			/*
			if (isTileOffScreen(x,y,scale,canvas)) {
				//console.log(`Tile Off Screen at: (${x},${y})`);
				continue;
			} else {
				// final step draw one tile on the canvas
				ctx.drawImage(
					tilesetImg,     // source image
					sheetX * size,  // source x (where to start cropping in the tileset)
					sheetY * size,  // source y
					size,           // source width (how much to crop)
					size,           // source height
					x * TILE_SIZE,  // destination x (where to draw on canvas)
					y * TILE_SIZE,  // destination y
					drawSize,       // destination width (how big to draw)
					drawSize        // destination height
				);
			}
			*/

			// Get the correct tileset image for the tile
			const tilesetIdx = getTilesetIndex(tileData);
			const tilesetImg = allTilesetImages[tilesetIdx] || allTilesetImages[0];
			if (!tilesetImg || !tilesetImg.complete) continue;

			// final step draw one tile on the canvas
			ctx.drawImage(
				tilesetImg, // source image
				sheetX * size, // source x (where to start cropping in the tileset)
				sheetY * size, // source y
				size, // source width (how much to crop)
				size, // source height
				x * TILE_SIZE, // destination x (where to draw on canvas)
				y * TILE_SIZE, // destination y
				drawSize, // destination width (how big to draw)
				drawSize // destination height
			);
		}
	}

	// so the grid lines show up top
	setGridLines(w,h,ctx);

	//Draw annotations
	if(get(globalVisibility)[4]){
		const BASE_TILE = 32;
		const inputState = get(annotationInput);
		for(let i = 0; i < annotations.length; i++){
			// Skip drawing the annotation that's currently being edited
			if(inputState.visible && inputState.editingIndex === i){
				continue;
			}
			
			const annotation = annotations[i];
			const fontSize = (annotation.size || 16) * (TILE_SIZE / BASE_TILE);

			annCtx.font = `${fontSize}px Arial`;

			const drawX = annotation.relX * w;
  			const drawY = annotation.relY * h;
			//For hitbox
			const metrics = annCtx.measureText(annotation.text);
			annotation.width = metrics.width;
			annotation.height = fontSize * 1.2;
			annCtx.fillStyle = '#737373';
			annCtx.fillText(annotation.text, drawX, drawY);
			//Debug Draw HitBox
			//ctx.strokeStyle = 'rgba(0, 100, 255, 0.6)'; // semi-transparent blue
			//ctx.lineWidth = 1.5;
			//ctx.strokeRect(
			//annotation.x,
			//annotation.y - annotation.height,
			//annotation.width,
			//annotation.height
		//);
		}
	}

	// effectively autosave
	if (updateMap) {
		saveMap();
	}
}

function checkMaxCanvasPixels(canvasWidth: number, canvasHeight: number) {
	const totalPixelArea = canvasWidth * canvasHeight;

	// max canvas area
	// https://jhildenbiddle.github.io/canvas-size/#/?id=test-results
	if (totalPixelArea > 268435456) {
		const errMsg = `We are so sorry the drawing canvas is too large to display on your device / browser. Try decreasing the Tile Zoom in the notes Panel or decreasing your browser's zoom level.`;
		toasts.addToast(errMsg, ToastType.ERROR, 10000);
		console.error(errMsg);
		console.error(totalPixelArea);
	}
}

function setGridLines(w: number, h: number, ctx: CanvasRenderingContext2D) {
	// only call if showing grid
	if (stateUpdate.showGrid) {
		ctx.save();
		ctx.strokeStyle = '#ccc';
		ctx.lineWidth = 1;
		ctx.beginPath();
		for (let i = 0; i <= COLS; i++) {
			const x = i * TILE_SIZE + 0.5;
			ctx.moveTo(x, 0);
			ctx.lineTo(x, h);
		}
		for (let j = 0; j <= ROWS; j++) {
			const y = j * TILE_SIZE + 0.5;
			ctx.moveTo(0, y);
			ctx.lineTo(w, y);
		}
		ctx.stroke();
		ctx.restore();
	}

	const grid = document.getElementById('gridlines');
	if (grid) {
		grid.style.cssText = `width:${w}px; height:${h}px;`;
	}
}

//TODO: I can make this part of draw. (add an argument fullmap=false as default), call draw(false,true) from PDF
export async function drawFullMap(): Promise<void> {
	const canvas = getCanvas();
	if (!canvas) return;

	const ctx = canvas.getContext('2d');
	if (!ctx) return;

	//const tilesetImg = document.getElementById('tileset-source') as HTMLImageElement;
	//if (!tilesetImg) return;

	const dpr = window.devicePixelRatio || 1.0;
	const w = COLS * TILE_SIZE;
	const h = ROWS * TILE_SIZE;
	const canvasWidth = w * dpr;
	const canvasHeight = h * dpr;

	checkMaxCanvasPixels(canvasWidth, canvasHeight);

	// avoiding style recalculation multiple times ;)
	canvas.style.cssText = `width:${w}px; height:${h}px;`;
	canvas.width = canvasWidth;
	canvas.height = canvasHeight;

	// reset transform and clear
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, w, h);

	// setGridLines(w,h,ctx); // not needed for final img export

	//console.log(tilesetImg.width, tilesetImg.height); // true image dimensions

	// re-render canvas
	for (const layer of canvasState.layers) {
		for (const [key, tileData] of Object.entries(layer)) {
			if (tileData[0] === 'ghost') continue;

			// original render strategy
			const [x, y] = key.split('-').map(Number);
			const [sheetX, sheetY] = tileData;
			const scale = (tileData as any[])[2] || 1.0; // zoom scale
			const size = TILE_SIZE * (96.0 / TILE_SIZE); // 96px is what the asset img was created at
			const drawSize = TILE_SIZE * scale;

			const tilesetIdx = getTilesetIndex(tileData);
			const tilesetImg = allTilesetImages[tilesetIdx] || allTilesetImages[0];
			if (!tilesetImg || !tilesetImg.complete) continue;

			// final step draw one tile on the canvas
			ctx.drawImage(
				tilesetImg, // source image
				sheetX * size, // source x (where to start cropping in the tileset)
				sheetY * size, // source y
				size, // source width (how much to crop)
				size, // source height
				x * TILE_SIZE, // destination x (where to draw on canvas)
				y * TILE_SIZE, // destination y
				drawSize, // destination width (how big to draw)
				drawSize // destination height
			);
		}
	}

	// Draw annotations directly onto export canvas so PDF includes them
	if (get(globalVisibility)[4]) {
		const BASE_TILE = 32;
		const inputState = get(annotationInput);
		for (let i = 0; i < annotations.length; i++) {
			// Skip annotation currently being edited
			if (inputState.visible && inputState.editingIndex === i) {
				continue;
			}

			const annotation = annotations[i];
			const fontSize = (annotation.size || 16) * (TILE_SIZE / BASE_TILE);
			ctx.font = `${fontSize}px Arial`;
			ctx.fillStyle = '#737373';

			const drawX = annotation.relX * w;
			const drawY = annotation.relY * h;
			const metrics = ctx.measureText(annotation.text);
			annotation.width = metrics.width;
			annotation.height = fontSize * 1.2;
			ctx.fillText(annotation.text, drawX, drawY);
		}
	}

}