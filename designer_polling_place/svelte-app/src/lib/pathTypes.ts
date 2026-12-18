export interface pathState {
	lines: Line[];
	startKey: string;
	endKey: string;
	pathMode: string;
	freehandPathId: number | null;
}
export let paths: Map<number, pathState> = new Map();
export let pathSegments: Array<Line> = [];
export let pointToPath: Map<string, number> = new Map();

export interface Line {
	startPt: Point;
	endPt: Point;
	bendPt: Point | null;
	pathMode: string;
	freehandPathId: number | null;
}
export interface Point {
	x: number;
	y: number;
}
export interface Box {
	x: number;
	y: number;
	width: number;
	height: number;
}
