/* An ink annotation's position, and the size it must stay under.
 *
 * Zotero refuses to sync an annotation whose position, as JSON, is longer
 * than Zotero.Annotations.ANNOTATION_POSITION_MAX_SIZE (65000 characters); it
 * splits such an annotation itself before syncing, into pieces that no longer
 * move together. Better to split here, at path boundaries, with room to spare.
 */
import { Point } from "./vec";

export type InkPosition = { pageIndex: number; width: number; paths: number[][] };

export const POSITION_BUDGET = 60000;

/** Two decimals: a hundredth of a point is far below anything visible. */
const round = (v: number) => Math.round(v * 100) / 100;

export function flatten(path: Point[]): number[] {
	const out: number[] = [];
	for (const [x, y] of path) out.push(round(x), round(y));
	return out;
}

/** The positions these paths make, as few as fit the budget. */
export function positions(pageIndex: number, width: number, paths: Point[][], budget = POSITION_BUDGET): InkPosition[] {
	const empty = (): InkPosition => ({ pageIndex, width: round(width), paths: [] });
	const out: InkPosition[] = [];
	let current = empty();
	let size = JSON.stringify(current).length;
	// Any piece must fit into an empty position.
	const room = budget - size - 16;
	for (const path of paths) {
		// A single path too long for any position is cut into pieces that share
		// an end point, so the line stays unbroken.
		for (const piece of chunk(flatten(path), room)) {
			const cost = JSON.stringify(piece).length + 1;
			if (current.paths.length && size + cost > budget) {
				out.push(current);
				current = empty();
				size = JSON.stringify(current).length;
			}
			current.paths.push(piece);
			size += cost;
		}
	}
	if (current.paths.length) out.push(current);
	return out;
}

function chunk(flat: number[], room: number): number[][] {
	if (JSON.stringify(flat).length <= room) return [flat];
	// Points are at most ~20 characters each as JSON.
	const per = Math.max(2, Math.floor(room / 20)) * 2;
	const pieces: number[][] = [];
	for (let i = 0; i < flat.length - 2; i += per - 2) pieces.push(flat.slice(i, i + per));
	return pieces;
}
