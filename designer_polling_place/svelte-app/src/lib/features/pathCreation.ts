import {
	getIntersectionWithBox,
	findTile,
	getIntersectionWithBoxForCurve,
	checkCurveIntersection,
	solveQuadratic
} from './pathIntersection';
import { saveMap } from '$lib/backend/map';
import { adaCompliance, linePassesThroughPassages } from './pathAdaCompliance';

import { type Line, type Point, type pathState } from '$lib/pathTypes';
import { getCoords, getCoordsPath, getPathCanvas } from '$lib/dom';
import { COLS, ROWS, TILE_SIZE, TILE_SIZE_DEFAULT, canvasState, ToolMode,stateUpdate, googleSlidesPathActive, freehandPathActive, anchorPathActive} from '$lib/state';
import {get} from 'svelte/store';

let startX: null | number;
let startY: null | number;
let isDrawing = false;
let isBending = false;
let reachedBoundary = false;
let boundaryPoint: Point | null = null;
let anchorPointSelected = false;
let anchorPoint: Point | null = null;
let isExtending = false;
let isMouseOnStartEndPoint = false;
let isFreehandDrawing = false;
let isAnchorPathActive = false;
let currentStroke: Point[] = [];
let lastFreehandDirection: number | null = null;

let bendingLine: Line;
let extendingLine: Line;
let origBendingLine: Line;
let origExtendingLine: Line;
let prevLine: Line | null = null;
let currentFreehandPathId: number | null = null;

let pathCanvas: HTMLCanvasElement | null = null;
let pathCtx: CanvasRenderingContext2D | null = null;
let scale;

export function getIsDrawing() {
	return isDrawing;
}

export function setIsDrawing(value: boolean) {
	isDrawing = value;
}

export function setPrevLine(line: Line | null) {
	prevLine = line;
}

export function getPrevLine() {
	return prevLine;
}

export function setAnchorPoint(point: Point | null) {
	anchorPoint = point;
}
export function setAnchorPointFlag(value: boolean) {
	anchorPointSelected = value;
}
// MouseDown event is called when we click the mouse, record its position this is the starting point of the line
export function handleMouseDown(event: MouseEvent, pathCanvas: HTMLCanvasElement | null) {
	event.preventDefault();
	event.stopPropagation();
	if (pathCanvas) {
		pathCtx = pathCanvas.getContext('2d');
		const [x, y] = getCoordsPath(event);
		const mouseX = x * TILE_SIZE;
		const mouseY = y * TILE_SIZE;
		// Check if the point user clicked is on the line or on end points
		let closestDistance = Infinity;
		let closestLine: Line | null = null;
		let isMouseOnEndPoints = false;
		canvasState.pathSegments.forEach((line) => {
			// Click on end points means user wants to extend the line or move it
			// We check if the mouse is closer to the start point or end point to determine which one user is trying to move
			let endPointInfo = getEndPointDistances({ x: mouseX, y: mouseY }, line);
			if (endPointInfo) {
				// endPointInfo.min can not be more than 1 tile. 0.1 means 1 tile, 0.5 is half way, and 0.3 is approximately the size of the arrowhead
				if (endPointInfo.min < closestDistance && endPointInfo.min <= 0.3) {
					closestDistance = endPointInfo.min;
					closestLine = line;
					pathCanvas.style.cursor = 'crosshair';
					if (endPointInfo.isStartCloser) {
						isMouseOnStartEndPoint = true;
					} else {
						isMouseOnStartEndPoint = false;
					}
					isMouseOnEndPoints = true;
					isExtending = true;
					extendingLine = line;
					// make a copy of the extending line and save it for later use
					origExtendingLine = {
						startPt: { ...extendingLine.startPt },
						endPt: { ...extendingLine.endPt },
						bendPt: extendingLine.bendPt ? { ...extendingLine.bendPt } : null,
						pathMode: extendingLine.pathMode,
						freehandPathId: extendingLine.freehandPathId
					};
				}
			}
		});
		if (!isMouseOnEndPoints) {
			canvasState.pathSegments.forEach((line) => {
				// Click on line (but not end points) means user wants to bend the line
				if (isPointOnLine({ x: mouseX, y: mouseY }, line)) {
					pathCanvas.style.cursor = 'grab';
					isBending = true;
					bendingLine = line;
				}
			});
		}
		// is line arrary loop finishing before this part runs?
		// console.log(`currentTool: ${stateUpdate.currentTool}, isBending: ${isBending}, isExtending: ${isExtending}, googleSlidesPathActive: ${get(googleSlidesPathActive)}, freehandPathActive: ${get(freehandPathActive)}, anchorPathActive: ${get(anchorPathActive)}`);
		if ( (stateUpdate.currentTool === ToolMode.clickPath && !isBending && !isExtending ) ) {
			setIsDrawing(true);
			startX = mouseX;
			startY = mouseY;
		}
		if ( (stateUpdate.currentTool === ToolMode.anchorPath && !isBending && !isExtending ) ) {
			isAnchorPathActive = true;
			startX = mouseX;
			startY = mouseY;
			if(anchorPointSelected == false){
				anchorPoint = { x: mouseX, y: mouseY };
				anchorPointSelected = true;
			}
		}
		else if (stateUpdate.currentTool === ToolMode.pathGoogleSlide && get(googleSlidesPathActive) === true) {
			startX = mouseX;
			startY = mouseY;
		}
		else if(stateUpdate.currentTool === ToolMode.freehandPath && get(freehandPathActive) === true){
				isFreehandDrawing = true;
				currentStroke = [];
				currentStroke.push({ x: mouseX, y: mouseY });
				// grab the last freehandPathId from canvasState.paths and add 1 to it to get the new freehandPathId
				const lastId = Math.max(-1,...[...canvasState.paths.values()].filter(path => path.freehandPathId !==null).map(path => path.freehandPathId!));
        		currentFreehandPathId = lastId + 1;
				}
		}}

// MouseUp event is called when we release the mouse, record its position this is the ending point of the line
export async function handleMouseUp(event: MouseEvent, pathCanvas: HTMLCanvasElement | null) {
	const w = COLS * TILE_SIZE;
	const h = ROWS * TILE_SIZE;
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	event.preventDefault();
	event.stopPropagation();
	// no need to do anything if mouse is not pressed
	if (!getIsDrawing() && !isBending && !isExtending && !isFreehandDrawing && !get(googleSlidesPathActive) && !isAnchorPathActive) {
		return;
	}
	if (pathCanvas) {
		pathCtx = pathCanvas.getContext('2d');
		const [x, y] = getCoordsPath(event);
		let mouseX = x * TILE_SIZE;
		let mouseY = y * TILE_SIZE;
		if (isExtending) {
			adjustExtendingLine({ x: mouseX, y: mouseY });
		} else if (isBending) {
			if (bendingLine.bendPt != null) {
				let bendPt = bendingLine.bendPt;

				let newBend = findNewBendPoint(bendingLine.startPt, bendPt, bendingLine.endPt, {
					x: mouseX,
					y: mouseY
				});
				if (newBend) {
					// checkCurveIntersection(bendPt, bendingLine.startPt, newBend, bendingLine.endPt, box);
					adjustBendingLine(newBend, bendingLine.endPt);
				}
			} else {
				let bendPt = { x: mouseX, y: mouseY };
				adjustBendingLine(bendPt, bendingLine.endPt);
				// checkCurveIntersection(bendPt, bendingLine.startPt, bendPt, bendingLine.endPt, box);
			}
		} else if (getIsDrawing()) {
			let lineEndPt: Point;
			if (reachedBoundary && boundaryPoint) {
				lineEndPt = boundaryPoint;
				// setIsDrawing(false);
				// console.log(
				// 	`In mouseUp function, intersection with box, line end at intersection position: ${boundaryPoint.x}, ${boundaryPoint.y}\n and mouse position: ${mouseX}, ${mouseY}`
				// );
				boundaryPoint = null;
				reachedBoundary = false;
			} else {
				// console.log(
				// 	`In mouseUp function, no intersection with box, line end at mouse position: ${mouseX}, ${mouseY}`
				// );
				lineEndPt = { x: mouseX, y: mouseY };
			}
			console.log(`creating a new path segment from mouse down point to mouse up point`);
			if(startX && startY){
				let line = {
				startPt: { x: startX, y: startY },
				endPt: lineEndPt,
				bendPt: null as Point | null,
				pathMode: stateUpdate.currentTool,
				freehandPathId: null
			};
			canvasState.pathSegments.push(line);
			}
		// if the mouse is released at the same position as mouse down, then we consider it as a click instead of drawing a line, so we don't create a line and just select the anchor point for bending or extending
		// }else if (arePointsClose({ x: startX, y: startY }, { x: mouseX, y: mouseY })) {
		} else if (stateUpdate.currentTool === ToolMode.anchorPath) { 
			console.log(`the current mouse point and anchor/start pts are close`);
			// if the button exists continue path connecting from last line's end point to this point, otherwise just select this point as anchor point for next line
			if (document.querySelector('.canvas-button')) {
				if (prevLine != null) {
					let line = {
						startPt: { x: prevLine.endPt.x, y: prevLine.endPt.y },
						endPt: { x: mouseX, y: mouseY },
						bendPt: null as Point | null,
						pathMode: stateUpdate.currentTool,
						freehandPathId: null
					};
					canvasState.pathSegments.push(line);
					prevLine = line;
				// if there was an anchor point before then draw a line from that to this new anchor point
				} else if (anchorPoint) {
					anchorPointSelected = false;
					isAnchorPathActive = false;
					let line = {
						startPt: { x: anchorPoint.x, y: anchorPoint.y },
						endPt: { x: mouseX, y: mouseY },
						bendPt: null as Point | null,
						pathMode: stateUpdate.currentTool,
						freehandPathId: null
					};
					anchorPoint = null;

					canvasState.pathSegments.push(line);
					prevLine = line;
				}
			//  otherwise this is the first anchor point we are creating, and just select this point as anchor point for next line
			} else {
				anchorPointSelected = true;
				if(startX && startY){
					anchorPoint = { x: startX, y: startY };
				}
			}
		} else if (isFreehandDrawing) {
			if (pathCtx) {
				pathCtx.lineJoin = "round";
				pathCtx.lineCap = "round";
				// now that all strokes are stored, push them as individual line segments into the pathSegments array
				for (let i = 1; i < currentStroke.length; i++) {
					canvasState.pathSegments.push({
						startPt: currentStroke[i - 1],
						endPt: currentStroke[i],
						bendPt: null,
						pathMode: stateUpdate.currentTool,
						freehandPathId: currentFreehandPathId
					});
					// calculate how much the stroke has moved vertically and horizontally
					const dx = currentStroke[i].x - currentStroke[i - 1].x;
					const dy = currentStroke[i].y - currentStroke[i - 1].y;
					// if the stroke has moved more than 2 pixels in any direction, update the lastFreehandDirection variable to the angle of the stroke
					if (Math.hypot(dx, dy) > 2) {
						lastFreehandDirection = Math.atan2(dy, dx);
					}
				}
				currentStroke = [];
				isFreehandDrawing = false;
			}
		} else if (stateUpdate.currentTool === ToolMode.pathGoogleSlide && get(googleSlidesPathActive) === true) {
			// create a new fixed size path segment akin to Google Slides 
			if(startX && startY){
				let mouseX = startX + TILE_SIZE * 3
				let mouseY = startY - TILE_SIZE * 3;
				let line = {
						startPt: { x: startX, y: startY },
						endPt: { x: mouseX, y: mouseY },
						bendPt: null as Point | null,
						pathMode: stateUpdate.currentTool,
						freehandPathId: null
					};
				console.log(`creating a new path segment from mouse down point to mouse up point for Google Slide Path where start point is ${startX}, ${startY} and end point is ${mouseX}, ${mouseY}`);
				canvasState.pathSegments.push(line);
				startX = null;
				startY = null;
			}
		}
		setIsDrawing(false);
		isBending = false;
		pathCanvas.style.cursor = 'default';
		isExtending = false;
		isDrawing = false;
		
		canvasState.paths = createPaths(canvasState.pathSegments);
		drawPathLines();
		drawArrow();
		if (anchorPointSelected) {
			console.log(`Number of path segments: ${canvasState.pathSegments.length}`);
			drawButton({ x: mouseX, y: mouseY });
		}
		if (document.querySelector('.canvas-button')) {
			removeButton();
		}
		// for (const line of canvasState.pathSegments) {
		// 	if (linePassesThroughPassages(line, passage1, passage2)) {
		// 		const isCompliant = adaCompliance(passage1, passage2, 1);
		// 		// console.log('Line passes through passages.');
		// 		if (isCompliant) {
		// 			// showMessage('✅ Passage is ADA compliant. Wheelchair can pass');
		// 			// console.log('✅ Passage is ADA compliant. Wheelchair can pass');
		// 		} else {
		// 			// showMessage('❌ Passage is not ADA compliant. Wheelchair can not pass');
		// 			// console.log('❌ Passage is not ADA compliant. Wheelchair can not pass');
		// 		}
		// 		break;
		// 	}
		// }
		// console.log('Mouse released at:', mouseX, mouseY);
	}
}
// MouseMove event is called when we are moving the mouse, and draw line while the mouse is moving
export function handleMouseMove(event: MouseEvent, pathCanvas: HTMLCanvasElement | null) {
	const w = COLS * TILE_SIZE;
	const h = ROWS * TILE_SIZE;
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;

	event.preventDefault();
	event.stopPropagation();
	const [x, y] = getCoordsPath(event);
	const [canvasX, canvasY] = getCoords(event, event.clientX, event.clientY);
	const mouseX = x * TILE_SIZE;
	const mouseY = y * TILE_SIZE;

	let pathUnderCursor = findPathUnderCursor({ x: mouseX, y: mouseY });
	let pathSegUnderCursor = pathUnderCursor?.pathSegment;
	if (pathCanvas) {
		if (pathSegUnderCursor) {
			let isMouseOnEndPoints = false;
		// 	console.log('pathSeg found');
		// 	if(endpoint)
		// 	pathCanvas.style.cursor = 'crosshair';
		// } else {
		// 	pathCanvas.style.cursor = 'default';
		// }
			canvasState.pathSegments.forEach((line) => {
			let endPointInfo = getEndPointDistances({ x: mouseX, y: mouseY }, line);
				if (endPointInfo) {
					// endPointInfo.min can not be more than 1 tile. 0.1 means 1 tile, 0.5 is half way, and 0.3 is approximately the size of the arrowhead
					if (endPointInfo.min <= 0.3) {
						pathCanvas.style.cursor = 'crosshair';
						isMouseOnEndPoints = true;
					}
				}
			});
			if (!isMouseOnEndPoints) {
				pathCanvas.style.cursor = 'grab';
			}
		}
	}
	if (!getIsDrawing() || !isBending || !isExtending || !isFreehandDrawing || get(googleSlidesPathActive) || isAnchorPathActive ) {
		return;
	}
	if (isExtending) {
		if (pathCtx) {
			pathCtx.clearRect(0, 0, w, h);
			drawPathLines();
			drawArrow();
			if (isMouseOnStartEndPoint) {
				extendingLine.startPt = { x: mouseX, y: mouseY };
			} else if (!isMouseOnStartEndPoint) {
				extendingLine.endPt = { x: mouseX, y: mouseY };
			}
			// Draw temporary line, i.e. just so that it is visible to user while they are drawing the line
			pathCtx.strokeStyle = 'black';
			pathCtx.lineWidth = 2;
			pathCtx.beginPath();
			pathCtx.moveTo(extendingLine.startPt.x * scale, extendingLine.startPt.y * scale);
			if (extendingLine.bendPt != null) {
				pathCtx.quadraticCurveTo(
					extendingLine.bendPt.x * scale,
					extendingLine.bendPt.y * scale,
					extendingLine.endPt.x * scale,
					extendingLine.endPt.y * scale
				);
				pathCtx.stroke();
			} else {
				pathCtx.lineTo(extendingLine.endPt.x * scale, extendingLine.endPt.y * scale);
				pathCtx.stroke();
			}
		}
	} else if (isBending) {
		if (pathCtx && pathCanvas) {
			pathCtx.clearRect(0, 0, w, h);
			drawPathLines();
			drawArrow();
			let lineEndPt = bendingLine.endPt;
			let tempBendPt = { x: mouseX, y: mouseY };
			let startPt = bendingLine.startPt;
			// if the line is already bend then find its new bend point and update ctrlX and ctrlY points
			if (bendingLine.bendPt != null) {
				// const intersection = getIntersectionWithBoxForCurve(
				// 	startPt,
				// 	bendingLine.bendPt,
				// 	lineEndPt,
				// 	box
				// );
				// if (intersection) {
				// 	lineEndPt = intersection;
				// showMessage('Blocked — stopped at boundary');
				setIsDrawing(false);
				// }
				let bendPt = bendingLine.bendPt;
				// when user tries to move the curved line, then calculate new control point of the curve i.e. bend point
				let newBend = findNewBendPoint(startPt, bendPt, lineEndPt, tempBendPt);
				if (newBend) {
					if (pathCtx) {
						pathCtx.save();
						pathCtx.clearRect(0, 0, w, h);
						drawPathLines();
						drawArrow();
						pathCtx.beginPath();
						pathCtx.arc(newBend.x * scale, newBend.y * scale, 5, 0, Math.PI * 2);
						pathCtx.fillStyle = 'orange';
						pathCtx.fill();
						pathCtx.restore();
					}
					tempBendPt = newBend;
				}
			}
			// this is the temporary line

			pathCtx.strokeStyle = 'black';
			pathCtx.lineWidth = 1.5;
			pathCtx.beginPath();
			pathCtx.moveTo(startPt.x * scale, startPt.y * scale);
			pathCtx.quadraticCurveTo(
				tempBendPt.x * scale,
				tempBendPt.y * scale,
				lineEndPt.x * scale,
				lineEndPt.y * scale
			);
			pathCtx.stroke();
		}
	} else if (getIsDrawing()) {
		if (pathCtx) {
			pathCtx.clearRect(0, 0, w, h);
			drawPathLines();
			drawArrow();
			pathCtx.save();
			pathCtx.strokeStyle = '#d90a6a';
			pathCtx.lineWidth = 2;
			pathCtx.beginPath();
			if(startX && startY){
				pathCtx.moveTo(startX * scale, startY * scale);
			}

			// let foundTile = findTile({ x: canvasX, y: canvasY });
			// if (foundTile) {
			// 	console.log(`foundTile: ${foundTile}`);
			// 	const drawSize = TILE_SIZE * scale;
			// 	if(startX && startY){
			// 		const intersection = getIntersectionWithBox(
			// 			{ x: startX, y: startY },
			// 			{ x: mouseX, y: mouseY },
			// 			{ x: mouseX, y: mouseY, width: drawSize, height: drawSize }
			// 		);
			// 		console.log(
			// 			`handleMouseMove -> Intersection with box is: ${intersection?.x},${intersection?.y},`
			// 		);
			// 		if (intersection && !reachedBoundary) {
			// 			reachedBoundary = true;
			// 			boundaryPoint = intersection;
			// 			// pathCtx.lineTo(intersection.x, intersection.y);
			// 			// showMessage('Blocked — stopped at boundary');
			// 		}
			// 		if (reachedBoundary && boundaryPoint) {
			// 			pathCtx.lineTo(boundaryPoint.x * scale, boundaryPoint.y * scale);
			// 		}
			// 	}
			// } else {
				pathCtx.lineTo(mouseX * scale, mouseY * scale);
			// }
			pathCtx.stroke();
			pathCtx.restore();
		}
	}else if (isFreehandDrawing) {
		console.log('Freehand drawing is active, setting lineJoin and lineCap to round');
		currentStroke.push({ x: mouseX, y: mouseY });
		if(pathCtx) {
			pathCtx.beginPath();
			pathCtx.lineJoin = "round";
			pathCtx.lineCap = "round";
			pathCtx.moveTo(currentStroke[0].x * scale, currentStroke[0].y * scale);
			for (let i = 1; i < currentStroke.length; i++) {
				pathCtx.lineTo(currentStroke[i].x * scale,currentStroke[i].y * scale);
			}
			pathCtx.stroke();
			pathCtx.restore();
		}
    return;
	}
}

// MouseOut event is called when the mouse leaves the pathCanvas, record its position this is the ending point of the line
export function handleMouseOut(event: MouseEvent, pathCanvas: HTMLCanvasElement | null) {
	const w = COLS * TILE_SIZE;
	const h = ROWS * TILE_SIZE;
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	// if(stateUpdate.currentTool === ToolMode.pathGoogleSlide) {
	// 		console.log('In pathGoogleSlide mode, cannot draw line.');
	// 		// return; // Do not allow drawing in Google Slide Path mode
	// 		googleSlidesPathActive.set(false); // Reset the Google Slide Path active state on mouse up

	// 	}
	event.preventDefault();
	event.stopPropagation();
	// no need to do anything if mouse is not pressed
	if (!getIsDrawing() && !isBending && !isExtending && !isFreehandDrawing && !get(googleSlidesPathActive)) {
		return;
	}

	// If the user drags the mouse outside the pathCanvas without releasing it, the mouseup event will never fire on the pathCanvas.
	// So store this line to save their drawing
	if (pathCanvas) {
		pathCtx = pathCanvas.getContext('2d');
		let [x, y] = getCoordsPath(event);
		if (x < 0) {
			// console.log(`x coordinate ${x} less than 0, setting to 0`);
			x = 0;
		} else if (x > COLS) {
			x = COLS;
		}
		if (y < 0) {
			// console.log(`y coordinate ${y} less than 0, setting to 0`);
			y = 0;
		} else if (y > ROWS) {
			y = ROWS;
		}

		const mouseX = x * TILE_SIZE;
		const mouseY = y * TILE_SIZE;
		if (pathCtx) {
			pathCtx.beginPath();
			pathCtx.arc(mouseX, mouseY, 5, 0, Math.PI * 2);
			pathCtx.fillStyle = 'blue';
			pathCtx.fill();
			if (isExtending) {
				adjustExtendingLine({ x: mouseX, y: mouseY });
			} else if (isBending) {
				if (bendingLine.bendPt != null) {
					let bendPt = bendingLine.bendPt;

					let newBend = findNewBendPoint(bendingLine.startPt, bendPt, bendingLine.endPt, {
						x: mouseX,
						y: mouseY
					});
					if (newBend) {
						// checkCurveIntersection(bendPt, bendingLine.startPt, newBend, bendingLine.endPt, box);
						adjustBendingLine(newBend, bendingLine.endPt);
					}
				} else {
					let bendPt = { x: mouseX, y: mouseY };
					adjustBendingLine(bendPt, bendingLine.endPt);
					// checkCurveIntersection(bendPt, bendingLine.startPt, bendPt, bendingLine.endPt, box);
				}
			} else if (getIsDrawing()) {
				let lineEndPt: Point;
				// if (reachedBoundary && boundaryPoint) {
				// 	lineEndPt = boundaryPoint;
				// 	// setIsDrawing(false);
				// 	console.log(
				// 		`In mouseOut function, intersection with box, line end at intersection position: ${boundaryPoint.x}, ${boundaryPoint.y}\n and mouse position: ${mouseX}, ${mouseY}`
				// 	);
				// 	boundaryPoint = null;
				// 	reachedBoundary = false;
				// } else {
					console.log(
						`In mouseOut function, no intersection with box, line end at mouse position: ${mouseX}, ${mouseY}`
					);
					lineEndPt = { x: mouseX, y: mouseY };
				// }
				console.log(`creating a new path segment from mouse down point to mouse up point`);
				if(startX && startY){
					let line = {
						startPt: { x: startX, y: startY },
						endPt: lineEndPt,
						bendPt: null as Point | null,
						pathMode: stateUpdate.currentTool,
						freehandPathId: null
					};
					canvasState.pathSegments.push(line);
				}
			// if the mouse is released at the same position as mouse down, then we consider it as a click instead of drawing a line, so we don't create a line and just select the anchor point for bending or extending
			// }else if (arePointsClose({ x: startX, y: startY }, { x: mouseX, y: mouseY })) {
			} else if (stateUpdate.currentTool === ToolMode.anchorPath) { 
				console.log(`the current mouse point and anchor/start pts are close`);
				// if the button exists continue path connecting from last line's end point to this point, otherwise just select this point as anchor point for next line
				if (document.querySelector('.canvas-button')) {
					if (prevLine != null) {
						let line = {
							startPt: { x: prevLine.endPt.x, y: prevLine.endPt.y },
							endPt: { x: mouseX, y: mouseY },
							bendPt: null as Point | null,
							pathMode: stateUpdate.currentTool,
							freehandPathId: null
						};
						canvasState.pathSegments.push(line);
						prevLine = line;
					// if there was an anchor point before then draw a line from that to this new anchor point
					} else if (anchorPoint) {
						anchorPointSelected = false;
						isAnchorPathActive = false;
						let line = {
							startPt: { x: anchorPoint.x, y: anchorPoint.y },
							endPt: { x: mouseX, y: mouseY },
							bendPt: null as Point | null,
							pathMode: stateUpdate.currentTool,
							freehandPathId: null
						};
						anchorPoint = null;
						canvasState.pathSegments.push(line);
						prevLine = line;
					}
					//  otherwise just select this point as anchor point for next line
				} else {
					anchorPointSelected = true;
					if(startX && startY){
						anchorPoint = { x: startX, y: startY };
					}
				}
			} else if (isFreehandDrawing) {
				if (pathCtx) {
					pathCtx.lineJoin = "round";
					pathCtx.lineCap = "round";
					for (let i = 1; i < currentStroke.length; i++) {
						canvasState.pathSegments.push({
							startPt: currentStroke[i - 1],
							endPt: currentStroke[i],
							bendPt: null,
							pathMode: stateUpdate.currentTool,
							freehandPathId: currentFreehandPathId
						});
					}
					currentStroke = [];
					isFreehandDrawing = false;
				}
			} else if (stateUpdate.currentTool === ToolMode.pathGoogleSlide && get(googleSlidesPathActive) === true) {
				if(startX && startY){
					let mouseX = startX + TILE_SIZE * 3
					let mouseY = startY + TILE_SIZE * 3;
					let line = {
							startPt: { x: startX, y: startY },
							endPt: { x: mouseX, y: mouseY },
							bendPt: null as Point | null,
							pathMode: stateUpdate.currentTool,
							freehandPathId: null
						};
					startX = null;

					console.log(`creating a new path segment from mouse down point to mouse up point for Google Slide Path where start point is ${startX}, ${startY} and end point is ${mouseX}, ${mouseY}`);
					canvasState.pathSegments.push(line);
				}
			}
			// when out of the pathCanvas don't draw
			setIsDrawing(false);
			isBending = false;
			isExtending = false;
			isDrawing = false;
			canvasState.paths = createPaths(canvasState.pathSegments);
			drawPathLines();
			drawArrow();
			if (anchorPointSelected) {
				console.log(`Number of path segments: ${canvasState.pathSegments.length}`);
				drawButton({ x: mouseX, y: mouseY });
			}
			if (document.querySelector('.canvas-button')) {
				console.log(`button exists`);
				removeButton();
			}
		}
	}
}

export async function drawPathLines(updateMap = false) {
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	const w = COLS * TILE_SIZE;
	const h = ROWS * TILE_SIZE;

	pathCanvas = getPathCanvas();
	if (!pathCanvas) {
		console.log('In drawPathLines function Path Canvas not found!');
	}
	pathCtx = pathCanvas?.getContext('2d') || null;
	if (pathCtx && pathCanvas) {
		// reset transform and clear
		const dpr = window.devicePixelRatio || 1.0;
		const pathCanvasWidth = w * dpr;
		const pathCanvasHeight = h * dpr;
		pathCanvas.width = pathCanvasWidth;
		pathCanvas.height = pathCanvasHeight;
		const gridEl = document.getElementById('gridlines');
		const mainCanvas = gridEl?.querySelector('canvas') as HTMLCanvasElement | null;
		if (mainCanvas != null) {
			pathCanvas.style.width = mainCanvas.style.width || `${mainCanvas.width / dpr}px`;
			pathCanvas.style.height = mainCanvas.style.height || `${mainCanvas.height / dpr}px`;
		}

		pathCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
		pathCtx.clearRect(0, 0, w, h);
		if (anchorPoint) {
			pathCtx.save();
			pathCtx.beginPath();
			pathCtx.arc(anchorPoint.x, anchorPoint.y, 5, 0, Math.PI * 2);
			pathCtx.fillStyle = 'green';
			pathCtx.fill();
			pathCtx.restore();
		}
		let tempPaths = canvasState.paths;
		if (tempPaths) {
			if (canvasState.pathSegments.length == 0) {
				return;
			} else {
				tempPaths.forEach((tempPath, key) => {
					tempPath.lines.forEach((line) => {
						if (pathCtx && pathCanvas) {
							if (line.bendPt != null) {
								pathCtx.save();
								pathCtx.setLineDash([10, 5]);
								pathCtx.beginPath();
								pathCtx.strokeStyle = '#d54286';
								pathCtx.lineWidth = 2;
								if(isFreehandDrawing){
									pathCtx.lineJoin = "round";
									pathCtx.lineCap = "round";
								}
								pathCtx.moveTo(line.startPt.x * scale, line.startPt.y * scale);
								pathCtx.quadraticCurveTo(
									line.bendPt.x * scale,
									line.bendPt.y * scale,
									line.endPt.x * scale,
									line.endPt.y * scale
								);
								pathCtx.stroke();
								// Draw start, bend, and end point labels
								// pathCtx.fillText(
								// 	`(${line.startPt.x}, ${line.startPt.y})`,
								// 	line.startPt.x * scale + 10,
								// 	line.startPt.y * scale - 10
								// );
								pathCtx.fillStyle = 'blue';
								// pathCtx.fillText(
								// 	`(${line.bendPt.x}, ${line.bendPt.y})`,
								// 	line.bendPt.x * scale + 5,
								// 	line.bendPt.y * scale - 5
								// );
								pathCtx.fillStyle = 'black';
								// pathCtx.fillText(
								// 	`(${line.endPt.x}, ${line.endPt.y})`,
								// 	line.endPt.x * scale + 10,
								// 	line.endPt.y * scale - 10
								// );
								pathCtx.restore();
							} else {
								pathCtx.save();
								pathCtx.strokeStyle = '#d54286';
								pathCtx.lineWidth = 2;
								pathCtx.setLineDash([10, 5]);
								if(isFreehandDrawing){
									pathCtx.lineJoin = "round";
									pathCtx.lineCap = "round";
								}
								pathCtx.beginPath();

								pathCtx.moveTo(line.startPt.x * scale, line.startPt.y * scale);
								pathCtx.lineTo(line.endPt.x * scale, line.endPt.y * scale);
								pathCtx.stroke();
								// Draw start and end point labels
								// pathCtx.fillText(
								// 	`(${line.startPt.x}, ${line.startPt.y})`,
								// 	line.startPt.x * scale + 5,
								// 	line.startPt.y * scale - 5
								// );
								// pathCtx.fillText(
								// 	`(${line.endPt.x}, ${line.endPt.y})`,
								// 	line.endPt.x * scale + 5,
								// 	line.endPt.y * scale - 5
								// );
								pathCtx.restore();
							}
						}
					});
					if (tempPath.lines.length > 1) {
						let connections = findAllConnections(tempPath.lines);
						if (connections) {
							connections.forEach((connection) => {
								if (pathCtx && connection) {
									pathCtx.save();
									pathCtx.beginPath();
									pathCtx.arc(connection.x * scale, connection.y * scale, 5, 0, Math.PI * 2);
									pathCtx.fillStyle = '#c22222';
									pathCtx.fill();
									pathCtx.restore();
								}
							});
						} else {
							console.log(`No connections found for path ${key}`);
						}
					}
				});
			}
		}
	}
	if (updateMap) {
		saveMap();
	}
}

// bezier curve equation -> B(t) = (1 - t)^2 startPt + 2(1 - t)t bendPt + t^2 endPt
// Solving for t gives: B(t) = (startPt) + t ( -2 startPt + 2 bendPt ) + t^2 ( startPt - 2P1 + endPt )
function findNewBendPoint(startPt: Point, bendPt: Point, endPt: Point, mousePos: Point) {
	// a,b,c are the coefficients of t for the equation B(t)
	let ax = startPt.x - 2 * bendPt.x + endPt.x;
	let bx = 2 * (bendPt.x - startPt.x);
	let cx = startPt.x - mousePos.x;

	let ay = startPt.y - 2 * bendPt.y + endPt.y;
	let by = 2 * (bendPt.y - startPt.y);
	let cy = startPt.y - mousePos.y;

	// Now that we have the three coefficients, we need to solve for t and get the two roots -> (-b +-√(b^2-4ac)) / 2a
	let tx = solveQuadratic(ax, bx, cx);
	let ty = solveQuadratic(ay, by, cy);

	// now that we have tx and ty, we need the t that is in range of 0 & 1 as t is supposed to be in that range
	let t = tx.find((t) => t >= 0 && t <= 1) || ty.find((t) => t >= 0 && t <= 1);
	if (t === undefined) return null;

	// the new bend point using bendPt, startPt, and the mouse position.
	// the mouse position which is mousePos has to be part of the new curve i.e. B(t) = mousePos
	// mousePos = (startPt) + t ( -2 startPt + 2 bendPt ) + t^2 ( startPt - 2P1 + endPt )
	// Now we need to recalculate the new bend point s.t. bendPt = { mousePos - (startPt)(1-t)^2 - (endPt)t^2 }  / {2(1-t)t}
	let newBendPt = {
		x: (mousePos.x - (1 - t) * (1 - t) * startPt.x - t * t * endPt.x) / (2 * (1 - t) * t),
		y: (mousePos.y - (1 - t) * (1 - t) * startPt.y - t * t * endPt.y) / (2 * (1 - t) * t)
	};
	if (pathCanvas) {
		newBendPt.x = Math.max(0, Math.min(pathCanvas.width, newBendPt.x));
		newBendPt.y = Math.max(0, Math.min(pathCanvas.height, newBendPt.y));
	}

	return newBendPt;
}

function isPointOnLine(point: Point, line: Line) {
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	if (line.bendPt == null) {
		//  A = y2 - y1, B = x1 - x2, C = x2*y1 - x1*y2
		let a = line.endPt.y * scale - line.startPt.y * scale;
		let b = line.startPt.x * scale - line.endPt.x * scale;
		let c =
			line.endPt.x * scale * line.startPt.y * scale - line.startPt.x * scale * line.endPt.y * scale;
		let distance =
			Math.abs(a * point.x * scale + b * point.y * scale + c) /
			Math.sqrt(a ** 2 + b ** 2) /
			TILE_SIZE; //point to line formula
		// is the point on the line?
		// if mouse's distance from the line is <=5 and then mouse is on line
		return distance < 0.1 && withinSegment(point, line.startPt, line.endPt);
	} else {
		return isPointOnCurve(point, line);
	}
}

function isPointOnCurve(point: Point, line: Line) {
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	// B(t) = (1 - t)^2 P_0 + 2(1 - t)t P_1 + t^2 P_2, \quad 0<= t <=1
	// where  P_0  is the start point,  P_1  is the control point, and  P_2  is the end point.
	// In Bézier curves, t is a parameter that controls the interpolation where t=0 start point and t=1 is end point
	// Iterate over t values (0 to 1) and find the closest point on the curve to the mouse.
	let closestDistance = Infinity;
	if (line.bendPt != null) {
		for (let t = 0; t <= 1; t += 0.01) {
			//keeping the step of t small so that we can step through as many points on the curve as possible
			// x and y is the calculated coordinate on the curve
			let x =
				(1 - t) * (1 - t) * line.startPt.x * scale +
				2 * (1 - t) * t * line.bendPt.x * scale +
				t * t * line.endPt.x * scale;
			let y =
				(1 - t) * (1 - t) * line.startPt.y * scale +
				2 * (1 - t) * t * line.bendPt.y * scale +
				t * t * line.endPt.y * scale;
			// now find the distance between coordinate and the mouse
			let distance = Math.sqrt((x - point.x) ** 2 + (y - point.y) ** 2) / TILE_SIZE;
			closestDistance = Math.min(closestDistance, distance);
		}
	}
	return closestDistance < 1;
}

function getEndPointDistances(mousePos: Point, line: Line) {
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	// Calculate distance from mouse to both endpoints
	const distanceEndPointStart =
		Math.sqrt(
			Math.pow(mousePos.x * scale - line.startPt.x * scale, 2) +
				Math.pow(mousePos.y * scale - line.startPt.y * scale, 2)
		) / TILE_SIZE;
	const distanceEndPointEnd =
		Math.sqrt(
			Math.pow(mousePos.x * scale - line.endPt.x * scale, 2) +
				Math.pow(mousePos.y * scale - line.endPt.y * scale, 2)
		) / TILE_SIZE;

	return {
		start: distanceEndPointStart,
		end: distanceEndPointEnd,
		min: Math.min(distanceEndPointStart, distanceEndPointEnd),
		isStartCloser: distanceEndPointStart < distanceEndPointEnd
	};
}

export function adjustBendingLine(mousePos: Point, endPt: Point) {
	bendingLine.bendPt = mousePos;
	bendingLine.endPt = endPt;
	isBending = false;
	canvasState.pathSegments = canvasState.pathSegments.map((line) => {
		if (line === bendingLine) {
			line.bendPt = bendingLine.bendPt;
			line.endPt = bendingLine.endPt;
		}
		return line;
	});
}
function adjustExtendingLine(mousePos: Point) {
	if (isMouseOnStartEndPoint) {
		extendingLine.startPt = mousePos;
	} else {
		extendingLine.endPt = mousePos;
	}
	isExtending = false;
}
function findNearestPathId(pt: Point, tolerance = 5) {
	for (const [key, pathId] of canvasState.pointToPath) {
		let keyPoint = keyToPoint(key);
		if (Math.abs(keyPoint.x - pt.x) <= tolerance && Math.abs(keyPoint.y - pt.y) <= tolerance) {
			return { pathId, matchedPtKey: key };
		}
	}
	return undefined;
}
export function arePointsClose(point1: Point, point2: Point, threshold = 1) {
	let distance = Math.sqrt((point2.x - point1.x) ** 2 + (point2.y - point1.y) ** 2);
	distance = distance / TILE_SIZE; // convert to tile units
	return distance < threshold;
}
// Convert points to string keys for easier comparison and storage in sets/maps
export function pointKey(p: Point): string {
	// Round to 2 decimals so we don't have issues with floating point precision when comparing points
	return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
}
export function keyToPoint(key: string): Point {
	const [x, y] = key.split(',').map(Number);
	return { x, y };
}
function createPaths(lines: Line[]) {
	canvasState.pointToPath = new Map();

	let pathsMap = new Map<number, pathState>();
	let pathKey = 0;
	const freehandPaths = new Map<number, Line[]>();

	// Start by making each line start as its own path
	for (const line of lines) {
		if(line.pathMode === "freehandPath") {
			const id = line.freehandPathId;
			if (id == null) {
            	console.log("Freehand line has no path ID");
				continue;
			}
			// if the freehandPaths map doesn't have the id, create a new array for it
			if (!freehandPaths.has(id)) {
				freehandPaths.set(id, []);
			}
			// Add the line to the corresponding freehand path
        	freehandPaths.get(id)!.push(line);
        	continue;
        }
		pathsMap.set(pathKey++, {
			lines: [line],
			startKey: pointKey(line.startPt),
			endKey: pointKey(line.endPt),
			pathMode: line.pathMode,
			freehandPathId: null
		});
	}

	let mapChanged = true;
	// Keep trying to merge paths until we can't merge any more
	while (mapChanged) {
		console.log(`Merging paths, current total paths: ${pathsMap.size}, pathMode is ${stateUpdate.currentTool}`);
		let merged = false;
		mapChanged = false;

		// Try to merge any two paths together
		for (const [keyA, pathA] of pathsMap) {
			for (const [keyB, pathB] of pathsMap) {
				// if it's the same path, skip
				if (keyA === keyB) continue;
				// Grab the start and end points of both paths (as keys for easy comparison)
				const pathAStart = pointKey(pathA.lines[0].startPt);
				const pathAEnd = pointKey(pathA.lines[pathA.lines.length - 1].endPt);
				const pathBStart = pointKey(pathB.lines[0].startPt);
				const pathBEnd = pointKey(pathB.lines[pathB.lines.length - 1].endPt);

				// See if pathA and pathB end points connect, and in which orientation
				let mergedPaths: Line[] | null = null;

				if (arePointsClose(keyToPoint(pathAEnd), keyToPoint(pathBStart))) {
					// A----B
					mergedPaths = [...pathA.lines, ...pathB.lines];
				} else if (arePointsClose(keyToPoint(pathBEnd), keyToPoint(pathAStart))) {
					// B----A
					mergedPaths = [...pathB.lines, ...pathA.lines];
					// Both paths connect from their end end points, so we need to flip one of them before merging
				} else if (arePointsClose(keyToPoint(pathAEnd), keyToPoint(pathBEnd))) {
					// A----B
					const flippedB = [...pathB.lines].reverse().map((l) => ({
						...l,
						startPt: l.endPt,
						endPt: l.startPt
					}));
					mergedPaths = [...pathA.lines, ...flippedB];
					// Flip A before merging because A's start point and B's start connects
				} else if (arePointsClose(keyToPoint(pathAStart), keyToPoint(pathBStart))) {
					// reversed A----B
					const flippedA = [...pathA.lines].reverse().map((l) => ({
						...l,
						startPt: l.endPt,
						endPt: l.startPt
					}));
					mergedPaths = [...flippedA, ...pathB.lines];
				}

				if (mergedPaths) {
					// Replace pathA with the merged path, delete pathB
					pathsMap.set(keyA, {
						lines: mergedPaths,
						startKey: pointKey(mergedPaths[0].startPt),
						endKey: pointKey(mergedPaths[mergedPaths.length - 1].endPt),
						pathMode: pathA.pathMode,
						freehandPathId: pathA.freehandPathId
					});
					pathsMap.delete(keyB);
					mapChanged = true;
					merged = true;
					break; // Break inner loop to restart merging from the beginning since the map has changed
				}
			}
		}
	}

	// -----------------------------
    // Add freehand path to the pathsMap if there are any freehand lines
    // -----------------------------
console.log(`Adding freehand paths to pathsMap, total freehand paths: ${freehandPaths.size}`);	
   for (const [freehandPathId, freehandLines] of freehandPaths) {
    const freehandPath: pathState = {
        lines: freehandLines,
        startKey: pointKey(freehandLines[0].startPt),
        endKey: pointKey(
            freehandLines[freehandLines.length - 1].endPt
        ),
        pathMode: 'freehandPath',
		freehandPathId: freehandPathId
    };
    pathsMap.set(pathKey++, freehandPath);
	console.log(`Added freehand path with ID ${freehandPathId} to pathsMap with ${freehandLines.length} lines.`);

}

	// Rebuild pointToPath from the final merged paths
	canvasState.pointToPath = new Map();

	for (const [key, path] of pathsMap) {
		const connectionSet = new Set<string>();

		for (let i = 0; i < path.lines.length - 1; i++) {
			const pt = pointKey(path.lines[i].endPt);
			connectionSet.add(pt);
			if (!canvasState.pointToPath.has(pt)) {
				canvasState.pointToPath.set(pt, key);
			}
		}

		// }
	}
	// All Paths
	console.log(`Total Paths: ${pathsMap.size}`);
	pathsMap.forEach((value, key) => {
		console.log(
			`Path ${key}: ${value.lines
				.map(
					(line) => `{(${line.startPt.x}, ${line.startPt.y}), (${line.endPt.x},${line.endPt.y})}`
				)
				.join(' → ')}`
		);
	});
	return pathsMap;
}

function sortPaths() {
	// let connectionsSet = new Set(connections);
	canvasState.paths.forEach((path) => {
		let pathLines = path.lines;
		for (let i = 1; i < pathLines.length; i++) {
			let line = pathLines[i];
			// Swap start and end points
			[line.startPt.x, line.endPt.x] = [line.endPt.x, line.startPt.x];
			[line.startPt.y, line.endPt.y] = [line.endPt.y, line.startPt.y];
		}
	});
}
// Find connection between two lines
export function findConnection(line1: Line, line2: Line, connections: Point[]) {
	// Compare start-start, start-end, end-start, end-end
	if (arePointsClose(line1.startPt, line2.startPt)) {
		connections.push(line1.startPt);
	} else if (arePointsClose(line1.startPt, line2.endPt)) {
		connections.push(line1.startPt);
	} else if (arePointsClose(line1.endPt, line2.startPt)) {
		connections.push(line1.endPt);
	} else if (arePointsClose(line1.endPt, line2.endPt)) {
		connections.push(line1.endPt);
	}
	return connections;
}

// Find all Connections
function findAllConnections(lines: Line[]) {
	let connections: Point[] = [];
	for (let i = 0; i < lines.length; i++) {
		for (let j = i + 1; j < lines.length; j++) {
			if(!(lines[i].pathMode === "freehandPath" && lines[j].pathMode === "freehandPath")) {
				connections = findConnection(lines[i], lines[j], connections);
			}
		}
	}
	return connections;
}

export function drawArrow(updateMap = false) {
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	canvasState.paths.forEach((path) => {
		if (path.lines.length === 0) {
			return;
		}
		// get the last line of the path and draw arrowhead for that line
		let lastLine = path.lines[path.lines.length - 1];
		// no arrow for zero length line
		if (lastLine.startPt.x === lastLine.endPt.x && lastLine.startPt.y === lastLine.endPt.y && path.pathMode !== "freehandPath") {
			return;
		}
		// Arrowhead creation
		const headLength = 10; // Length of arrowhead
		let angle: number;
		if(path.pathMode === "freehandPath") {
			if(lastFreehandDirection === null) {
				console.log(`No last freehand direction, calculating angle from last line`);
				angle = Math.atan2(
				lastLine.endPt.y - lastLine.startPt.y,
				lastLine.endPt.x - lastLine.startPt.x
			);
			}else {
				console.log(`Using last freehand direction for arrowhead angle: ${lastFreehandDirection}`);
				angle = lastFreehandDirection;
			}
		}
		else if (lastLine.bendPt != null) {
			// Angle for curved line
			const tangentX = 2 * (lastLine.endPt.x - lastLine.bendPt.x);
			const tangentY = 2 * (lastLine.endPt.y - lastLine.bendPt.y);
			angle = Math.atan2(tangentY, tangentX);
		} else {
			// Angle of line
			angle = Math.atan2(
				lastLine.endPt.y - lastLine.startPt.y,
				lastLine.endPt.x - lastLine.startPt.x
			);
		}
		if (pathCtx) {
			pathCtx.save();
			pathCtx.strokeStyle = 'black';
			pathCtx.beginPath();
			pathCtx.moveTo(lastLine.endPt.x * scale, lastLine.endPt.y * scale);
			// the first wing of arrow that goes left to the endpoint of the main line
			pathCtx.lineTo(
				lastLine.endPt.x * scale - headLength * Math.cos(angle - Math.PI / 6),
				lastLine.endPt.y * scale - headLength * Math.sin(angle - Math.PI / 6)
			);
			// second wing of arrow that goes right to the endpoint of the main line
			pathCtx.lineTo(
				lastLine.endPt.x * scale - headLength * Math.cos(angle + Math.PI / 6),
				lastLine.endPt.y * scale - headLength * Math.sin(angle + Math.PI / 6)
			);
			//the tip of the arrow
			pathCtx.lineTo(lastLine.endPt.x * scale, lastLine.endPt.y * scale);
			pathCtx.fillStyle = '#d40707';
			pathCtx.fill();
			pathCtx.restore();
		}
	});
	if (updateMap) {
		saveMap();
	}
}
export function drawButton(mousePos: Point) {
	console.log('Drawing button at:', mousePos);
	if (!pathCanvas) return;
	// prevent duplicates
	if (document.querySelector('.canvas-button')) return;
	const rect = pathCanvas.getBoundingClientRect();
	const btn = document.createElement('button');
	btn.innerText = 'Path\nCreated?';
	btn.className = 'canvas-button';
	btn.style.position = 'absolute';
	btn.style.top = `${rect.top + mousePos.y + 5}px`;
	btn.style.left = `${rect.left + mousePos.x + 5}px`;
	btn.style.padding = '10px 5px';
	btn.style.backgroundColor = '#838787';
	btn.style.color = 'white';
	btn.style.border = 'none';
	btn.style.cursor = 'pointer';
	btn.style.zIndex = '9999';

	btn.addEventListener('mouseenter', () => {
		btn.style.backgroundColor = '#525454';
	});

	btn.addEventListener('mouseleave', () => {
		btn.style.backgroundColor = '#838787';
	});
	document.body.appendChild(btn);
}

export function removeButton() {
	console.log('Removing button');
	if (!pathCanvas) return;
	// prevent duplicates
	console.log('Button found, removing it');
	const btn = document.querySelector('.canvas-button') as HTMLButtonElement;
	btn.onclick = () => {
		btn.remove();
		console.log('Button clicked!');
		anchorPoint = null;
		anchorPointSelected = false;
		prevLine = null;
	};
}

export function findPathUnderCursor(cursorPt: Point) {
	for (let [key, path] of canvasState.paths) {
		for (let pathSegment of path.lines) {
			if (isPointOnLine(cursorPt, pathSegment)) {
				return { key, path, pathSegment }; // Return first matching path
			}
		}
	}
	return null;
}
export function dragPath(path: Array<Line>, displacementX: number, displacementY: number) {
	path.forEach((pathSegment) => {
		pathSegment.startPt.x = pathSegment.startPt.x + displacementX;
		pathSegment.startPt.y = pathSegment.startPt.y + displacementY;
		pathSegment.endPt.x = pathSegment.endPt.x + displacementX;
		pathSegment.endPt.y = pathSegment.endPt.y + displacementY;
		if (pathSegment.bendPt != null) {
			pathSegment.bendPt.x = pathSegment.bendPt.x + displacementX;
			pathSegment.bendPt.y = pathSegment.bendPt.y + displacementY;
		}
	});
}

export function withinSegment(point: Point, segPoint1: Point, segPoint2: Point) {
	let scale = TILE_SIZE / TILE_SIZE_DEFAULT;
	const minX = Math.min(segPoint1.x * scale, segPoint2.x * scale);
	const maxX = Math.max(segPoint1.x * scale, segPoint2.x * scale);
	const minY = Math.min(segPoint1.y * scale, segPoint2.y * scale);
	const maxY = Math.max(segPoint1.y * scale, segPoint2.y * scale);
	return (
		point.x * scale >= minX &&
		point.x * scale <= maxX &&
		point.y * scale >= minY &&
		point.y * scale <= maxY
	);
}

// export function showMessage(msg: string) {
// 	const el = document.getElementById('message');
// 	if (el) {
// 		el.textContent = msg;
// 		el.style.display = 'block';
// 		setTimeout(() => {
// 			el.style.display = 'none';
// 		}, 2000);
// 	}
// }

export function printPath(selectedPath: Line[]) {
	console.log(
		`Selected Path: ${selectedPath
			.map(
				(pathSegment) =>
					`{(${pathSegment.startPt.x}, ${pathSegment.startPt.y}), (${pathSegment.endPt.x},${pathSegment.endPt.y})}`
			)
			.join(' → ')}`
	);
}
