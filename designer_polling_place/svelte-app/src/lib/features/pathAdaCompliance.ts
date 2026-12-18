import type { Line, Box, Point } from '$lib/pathTypes';
export function adaCompliance(passage1: Box, passage2: Box, scale: number) {
	// Determine which passage is above
	const abovePassage = passage1.y < passage2.y ? passage1 : passage2;
	const belowPassage = passage1.y < passage2.y ? passage2 : passage1;

	// Distance between the two passages
	const passageDistancePixels = belowPassage.y - (abovePassage.y + abovePassage.height);
	const passageDistanceInches = passageDistancePixels * scale;

	// console.log(`passageDistanceInches:${passageDistanceInches}`);

	// Compute minimum passage width (both passages must meet this)
	const minPassageWidthInches = Math.min(passage1.width, passage2.width) * scale;

	// ADA Rules In Inches
	const adaMinPassageWidth = 24;
	const adaTempMinPassageDistance = 32;
	const adaMinPassageDistance = 36;
	const adaTurnMinPassageWidth = 36;

	if (passageDistanceInches < adaMinPassageDistance) {
		if (
			minPassageWidthInches <= adaMinPassageWidth &&
			passageDistanceInches >= adaTempMinPassageDistance
		) {
			return true;
		} else {
			return false;
		}
	} else {
		return true;
	}
}

export function linePassesThroughPassages(line: Line, passage1: Box, passage2: Box) {
	// Get the min and max X of the passage so we can get the horizontal boundaries of the passages
	const minX = Math.min(passage1.x, passage2.x);
	const maxX = Math.max(passage1.x + passage1.width, passage2.x + passage2.width);
	// vertical gap area
	const minY = Math.min(passage1.y + passage1.height, passage2.y);
	// console.log(`Vertical gap area is: ${minY}`);

	// Get the bounding box of the line to see how wide and tall the line is
	const lineMinX = Math.min(line.startPt.x, line.endPt.x);
	const lineMaxX = Math.max(line.startPt.x, line.endPt.x);
	const lineMinY = Math.min(line.startPt.y, line.endPt.y);
	const lineMaxY = Math.max(line.startPt.y, line.endPt.y);

	// Does the line cross the left-right range of the passages?
	const horizontalOverlap = !(lineMaxX < minX || lineMinX > maxX);
	//   Does the line enter the vertical gap between the two passages?
	const verticalOverlap = !(lineMaxY < minY || lineMinY > passage2.y);

	return horizontalOverlap && verticalOverlap;
}
