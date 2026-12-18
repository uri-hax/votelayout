
import { getCurrentTilesetIndex, stateUpdate, canvasState } from "$lib/state";
import { draw } from "$lib/features/draw";

/**
 * Draws a line on the canvas using Bresenham's algorithm.
 *
 * This function iterates over all the grid cells that the line from (x0, y0) to (x1, y1)
 * passes through. For each cell, it updates the current layer in the global state with the
 * tile selected in stateUpdate.selection (with a default scale of 1). Once all the cells
 * have been updated, it calls draw() to re-render the canvas.
 *
 * @param {number} x0 - starting x
 * @param {number} y0 - starting y
 * @param {number} x1 - ending x
 * @param {number} y1 - ending y
 * @returns {void}
 */

export function drawLine(x0: number, y0: number, x1: number, y1: number): void {
    //Calculate the differences
    let dx: number = Math.abs(x1 - x0);
    let dy: number = Math.abs(y1 - y0);
    
    //direction of steps x and y
    const sx: number = x0 < x1 ? 1 : -1;
    const sy: number = y0 < y1 ? 1 : -1;

    //the error term
    let err: number = dx - dy;

    //until we reach the end coordinate
    while (true) {
        const key: string = `${x0}-${y0}`;
        //layers[canvasState.currentLayer][key] = [stateUpdate.selection[0], stateUpdate.selection[1]];
        canvasState.layers[canvasState.currentLayer][key] = [
            stateUpdate.selection[0], 
            stateUpdate.selection[1], 
            1, 
            getCurrentTilesetIndex()
        ]; 

        if (x0 === x1 && y0 === y1) break; //the end point reached -> break
        const e2 = 2 * err; //double the error
        //adjust x
        if (e2 > -dy) {
            err -= dy;
            x0 += sx;
        }
        //adjust y
        if (e2 < dx) {
            err += dx;
            y0 += sy;
        }
    }
    draw(true);
}