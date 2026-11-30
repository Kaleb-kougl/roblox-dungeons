/**
 * The web build's UV frame math (source `src/theme/pack.ts` `frameUV`, commit `42897e2`), kept for parity: only
 * specs read it (the renderer works in pixel rects, shared/theme core `frameRect`).
 *
 * @module
 */
import type { PixelRect } from "../core";

/** UV rectangle of one frame, origin BOTTOM-left (the web build's three.js convention): offset (u, v), size (w, h). */
export interface FrameUV {
	u: number;
	v: number;
	w: number;
	h: number;
}

/** UV rect of the cell at (col, row), rows counted from the top of the sheet (source `frameUV`, kept for parity). */
export function frameUV(
	sheetW: number,
	sheetH: number,
	frameW: number,
	frameH: number,
	col: number,
	row: number,
): FrameUV {
	const w = frameW / sheetW;
	const h = frameH / sheetH;
	return { u: col * w, v: 1 - (row + 1) * h, w, h };
}

/** Bottom-left UV (web) -> top-left pixel rect (Roblox): flips v. */
export function uvToPixelRect(uv: FrameUV, sheetW: number, sheetH: number): PixelRect {
	return { x: uv.u * sheetW, y: (1 - uv.v - uv.h) * sheetH, w: uv.w * sheetW, h: uv.h * sheetH };
}
