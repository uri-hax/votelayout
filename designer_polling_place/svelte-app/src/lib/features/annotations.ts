	export interface Annotation{
		text: string;
		relX: number; //0-1, how far across the canvas 
		relY: number; //0-1, how down the canvas 
		size?: number;
		width?: number;
		height?: number;
	}

	export const annotations: Annotation[] = [];