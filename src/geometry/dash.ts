/* Dashed and dotted lines, as separate short strokes.
 *
 * The pattern is stretched a little so that it fits the path exactly: an open
 * path starts and ends on a dash, and a closed one has a whole number of them,
 * centred on its first point, so a rectangle's dashes turn its corners evenly.
 * A dot is a dash of no length, which a round line cap draws as a disc.
 */
import { dist, lerp, Point } from "./vec";

export function dashPath(path: Point[], closed: boolean, on: number, off: number): Point[][] {
	const line = closed ? [...path, path[0]] : path;
	const cumulative = [0];
	for (let i = 1; i < line.length; i++) cumulative.push(cumulative[i - 1] + dist(line[i - 1], line[i]));
	const length = cumulative[cumulative.length - 1];
	if (!(length > 0) || !(on + off > 0)) return [path.slice()];

	const period = on + off;
	const dashes: Array<[number, number]> = [];
	if (closed) {
		const n = Math.max(1, Math.round(length / period));
		const k = length / (n * period);
		for (let i = 0; i < n; i++) {
			const start = i * period * k - (on * k) / 2;
			dashes.push([start, start + on * k]);
		}
	} else {
		// n dashes and n - 1 gaps between them.
		const n = Math.max(1, Math.round((length + off) / period));
		if (n === 1) return [path.slice()];
		const k = length / (n * on + (n - 1) * off);
		for (let i = 0; i < n; i++) dashes.push([i * period * k, i * period * k + on * k]);
	}

	return dashes.map(([s0, s1]) => {
		const piece = closed ? sliceRing(line, cumulative, length, s0, s1) : slice(line, cumulative, s0, s1);
		const end = piece[piece.length - 1];
		if (piece.length < 2 || dist(piece[0], end) < 0.01) return [piece[0], [piece[0][0] + 0.01, piece[0][1]]];
		return piece;
	});
}

function sliceRing(line: Point[], cumulative: number[], length: number, s0: number, s1: number): Point[] {
	if (s0 < 0) {
		const head = slice(line, cumulative, s0 + length, length);
		return [...head, ...slice(line, cumulative, 0, s1).slice(1)];
	}
	return slice(line, cumulative, s0, s1);
}

/** The part of a polyline between two distances along it. */
export function slice(line: Point[], cumulative: number[], s0: number, s1: number): Point[] {
	const at = (s: number): Point => {
		let i = 1;
		while (i < line.length - 1 && cumulative[i] < s) i++;
		const span = cumulative[i] - cumulative[i - 1];
		return lerp(line[i - 1], line[i], span ? (s - cumulative[i - 1]) / span : 0);
	};
	const out: Point[] = [at(s0)];
	for (let i = 1; i < line.length - 1; i++) {
		if (cumulative[i] > s0 && cumulative[i] < s1) out.push(line[i]);
	}
	out.push(at(s1));
	return out;
}
