import type { Line, Box, Point } from '$lib/pathTypes';
import {
	// showMessage,
	adjustBendingLine,
	getIsDrawing,
	setIsDrawing,
	withinSegment
} from './pathCreation.js';
import { canvasState } from '$lib/state';

export function getLineIntersection(
	startPt: Point,
	bendPt: Point,
	x3: number,
	y3: number,
	x4: number,
	y4: number
) {
	// Intersection point of line A with line B
	// x = x1 + uA * (x2 - x1)
	// y = y1 + uA * (y2 - y1)
	// Intersection point of line B with line A
	// x = x3 + uB * (x4 - x3)
	// y = y3 + uB * (y4 - y3)
	//x1 + uA * (x2 - x1) == x3 + uB * (x4 - x3) => uA * dx1 - uB * dx2 = x3 - x1
	// y1 + uA * (y2 - y1) == y3 + uB * (y4 - y3) => uA * dy1 - uB * dy2 = y3 - y1

	// According to Crammers Rule:
	let determinant = (bendPt.x - startPt.x) * (y4 - y3) - (x4 - x3) * (bendPt.y - startPt.y);

	if (determinant === 0) {
		// lines are parallel or collinear
		return null;
	}
	let uA = ((x4 - x3) * (startPt.y - y3) - (y4 - y3) * (startPt.x - x3)) / determinant;
	let uB =
		((bendPt.x - startPt.x) * (startPt.y - y3) - (bendPt.y - startPt.y) * (startPt.x - x3)) /
		determinant;

	// uA & Ub tells us the percentage of how far the intersection is from the starting pt
	// if uA and uB are between 0-1, lines are colliding. 0 means collision is on start pt, 1 means collision at end, between means on the line somewhere
	if (uA >= 0 && uA <= 1 && uB >= 0 && uB <= 1) {
		// now to get intersection -> multiply the percentage of uA & uB with the change from start to end and then subtract that from start point.
		let intersectionX = startPt.x + uA * (bendPt.x - startPt.x);
		let intersectionY = startPt.y + uA * (bendPt.y - startPt.y);
		return { x: intersectionX, y: intersectionY };
	}
}

export function getIntersectionWithBox(startPt: Point, mousePos: Point, box: Box): Point | null {
	// edges of the box that blocks line
	const edges = [
		{ x1: box.x, y1: box.y, x2: box.x + box.width, y2: box.y }, // top edge
		{
			x1: box.x + box.width,
			y1: box.y,
			x2: box.x + box.width,
			y2: box.y + box.height
		}, // right edge
		{
			x1: box.x + box.width,
			y1: box.y + box.height,
			x2: box.x,
			y2: box.y + box.height
		}, // bottom edge
		{ x1: box.x, y1: box.y + box.height, x2: box.x, y2: box.y } // left edge
	];
	let closestIntersection = null;
	let minDist = Infinity;

	for (let edge of edges) {
		const pt = getLineIntersection(startPt, mousePos, edge.x1, edge.y1, edge.x2, edge.y2);
		// Collect all valid intersections
		if (pt) {
			const dx = pt.x - mousePos.x;
			const dy = pt.y - mousePos.y;
			const dist = dx * dx + dy * dy; // check which intersection pt has the shortest distance from line's start pt

			if (dist < minDist) {
				minDist = dist;
				closestIntersection = pt;
			}
		}
	}
	return closestIntersection;
}
export function getPointOnQuadraticCurve(t: number, startPt: Point, bendPt: Point, endPt: Point) {
	// Using the bezier curve formula, find the point on curve at a specific point on the curve
	const x = (1 - t) ** 2 * startPt.x + 2 * (1 - t) * t * bendPt.x + t ** 2 * endPt.x;
	const y = (1 - t) ** 2 * startPt.y + 2 * (1 - t) * t * bendPt.y + t ** 2 * endPt.y;
	return { x, y };
}

export function getIntersectionWithBoxForCurve(
	startPt: Point,
	bendPt: Point,
	endPt: Point,
	box: Box
): Point | null {
	const edges = [
		{ x1: box.x, y1: box.y, x2: box.x + box.width, y2: box.y }, // top
		{
			x1: box.x + box.width,
			y1: box.y,
			x2: box.x + box.width,
			y2: box.y + box.height
		}, // right
		{
			x1: box.x + box.width,
			y1: box.y + box.height,
			x2: box.x,
			y2: box.y + box.height
		}, // bottom
		{ x1: box.x, y1: box.y + box.height, x2: box.x, y2: box.y } // left
	];
	// The first point on the curve
	let prev = getPointOnQuadraticCurve(0, startPt, bendPt, endPt);
	// Now step through the curve and get each point
	for (let t = 0.01; t <= 1.0; t += 0.01) {
		const curr = getPointOnQuadraticCurve(t, startPt, bendPt, endPt);

		// For each point check if it intersects with the box's edges
		for (const edge of edges) {
			const pt = getLineIntersection(prev, curr, edge.x1, edge.y1, edge.x2, edge.y2);

			if (pt) {
				console.log(`Intersection found for curve: (${pt.x},${pt.y})`);
				return pt;
			}
		}

		prev = curr;
	}

	return null;
}
export function findTile(intersectingCoords: Point) {
	let tileFound = false;
	const key = `${intersectingCoords.x}-${intersectingCoords.y}`;
	for (let layer = 0; layer < canvasState.layers.length; layer++) {
		if (canvasState.layers[layer][key]) {
			tileFound = true;
			break;
		}
	}
	return tileFound;
}
export function checkCurveIntersection(
	tempBendPt: Point,
	startPt: Point,
	bendPt: Point,
	endPt: Point,
	box: Box
) {
	let lineEndPt = endPt;
	const intersection = getIntersectionWithBoxForCurve(startPt, bendPt, endPt, box);
	console.log(`handleMouseUp -> Intersection with curve is: ${intersection},`);
	if (intersection) {
		// showMessage('Blocked — stopped at boundary');
		setIsDrawing(false);
		const t = estimateTForPointOnQuadraticCurve(intersection, startPt, bendPt, endPt);
		const [newStart, newClippedBend, newClippedEnd] = clipBezierAtT(startPt, bendPt, endPt, t);
		tempBendPt = newClippedBend;
		lineEndPt = newClippedEnd;
	} else {
		tempBendPt = bendPt;
	}
	adjustBendingLine(tempBendPt, lineEndPt);
}

// Find the T on curve where it intersects the box (how far along are we on the curve where intersection happens)
export function estimateTForPointOnQuadraticCurve(
	intersection: Point,
	start: Point,
	bend: Point,
	end: Point,
	steps: number = 100
) {
	let closestT = 0;
	let minDist = Infinity;

	// step through t values to see which one gives us a point that has shortest distance with intersection pt
	for (let i = 0; i <= steps; i++) {
		const t = i / steps; // division because t can only be between 0 and 1
		const pt = getPointOnQuadraticCurve(t, start, bend, end);
		const dist = Math.hypot(pt.x - intersection.x, pt.y - intersection.y);
		if (dist < minDist) {
			minDist = dist;
			closestT = t;
		}
	}
	return closestT;
}
// Use De Casteljau's to find the point where we should clip the curve
export function clipBezierAtT(P0: Point, P1: Point, P2: Point, t: number): [Point, Point, Point] {
	// lerp means Linear interpolation
	const lerp = (a: Point, b: Point, t: number): Point => ({
		x: a.x + (b.x - a.x) * t,
		y: a.y + (b.y - a.y) * t
	});

	// De Casteljau's
	const q0 = lerp(P0, P1, t); // find the point between start and bend which is at t% from start using interpolation. This is the new bend point now.
	const q1 = lerp(P1, P2, t); // find the point between bend and end which is at t% from bend using interpolation.
	const r = lerp(q0, q1, t); // find the point between q0 and q1 which is at t% from q0 using interpolation. This is the actual point at t

	return [P0, q0, r]; // New curve from start -> q0 - > r
}

export function solveQuadratic(a: number, b: number, c: number) {
	let discriminant = b * b - 4 * a * c;
	if (discriminant < 0) return []; // if there are no real solutions return empty array
	let sqrtD = Math.sqrt(discriminant);
	return [(-b + sqrtD) / (2 * a), (-b - sqrtD) / (2 * a)];
}
// Detect collision with other objects and ask user to bend it
// use shortest path if there are collisions
export function detectCollision(line1: Line, lines: Line[]) {
	for (const line2 of lines) {
		let slope1 = (line1.endPt.y - line1.startPt.y) / (line1.endPt.x - line1.startPt.x);
		let slope2 = (line2.endPt.y - line2.startPt.y) / (line2.endPt.x - line2.startPt.x);

		if (slope1 === slope2) continue; // parallel lines

		let intercept1 = line1.endPt.y - slope1 * line1.endPt.x;
		let intercept2 = line2.endPt.x - slope2 * line2.endPt.x;

		let x = (intercept2 - intercept1) / (slope1 - slope2);
		let y = slope1 * x + intercept1;

		if (
			withinSegment({ x, y }, line1.startPt, line1.endPt) &&
			withinSegment({ x, y }, line2.startPt, line2.endPt)
		) {
			return {
				intersectingLine: line2,
				intersectionPt: { x, y }
			};
		}
	}

	return null;
}
