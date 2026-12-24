/* A shape and its style, turned into what an ink annotation can hold: paths
 * of points, all drawn in one colour at one width.
 *
 * Usually that is one annotation. A fill in a colour of its own, or under an
 * outline it cannot hide behind, is a second one: an annotation has a single
 * colour and a single width.
 */
import { ellipse, rectangle, roundedRectangle, smoothCurve } from "./curves";
import { dashPath, slice } from "./dash";
import { fillRings } from "./fill";
import { add, dist, normal, pathLength, Point, scale, sub, unit } from "./vec";

export type ShapeKind = "line" | "arrow" | "polyline" | "curve" | "rect" | "ellipse";

export type Shape = {
	kind: ShapeKind;
	/** line, arrow, rect, ellipse: two corners. polyline, curve: every vertex. */
	points: Point[];
	closed?: boolean;
};

export type Dash = "solid" | "dashed" | "dotted";
export type Heads = "none" | "end" | "both";

export type Style = {
	color: string;
	/** Of the outline, in points; 0 for none. */
	width: number;
	dash: Dash;
	/** Fill colour, or null. Only closed shapes are filled. */
	fill: string | null;
	/** Arrowheads, on open shapes (polyline/curve; arrow tool always has end or both). */
	heads: Heads;
	/** Rounded corners on rectangles. */
	rounded?: boolean;
};

export type InkPart = { color: string; width: number; paths: Point[][] };

/** The path a shape traces, and whether it closes on itself. */
export function trace(shape: Shape, style?: Pick<Style, "rounded">): { path: Point[]; closed: boolean } {
	const [a, b] = shape.points;
	switch (shape.kind) {
		case "line":
		case "arrow":
			return { path: [a, b], closed: false };
		case "rect":
			return { path: style?.rounded ? roundedRectangle(a, b) : rectangle(a, b), closed: true };
		case "ellipse":
			return { path: ellipse(a, b), closed: true };
		case "polyline":
			return { path: shape.points.slice(), closed: !!shape.closed };
		case "curve":
			return { path: smoothCurve(shape.points, !!shape.closed), closed: !!shape.closed };
	}
}

/** Dash and gap lengths for a stroke `width` wide. */
export function dashPattern(dash: Dash, width: number): [number, number] | null {
	if (dash === "dashed") return [Math.max(4 * width, 2.5), Math.max(2.5 * width, 2)];
	if (dash === "dotted") return [0, Math.max(2.5 * width, 1.5)];
	return null;
}

export function toInk(shape: Shape, style: Style): InkPart[] {
	const { path, closed } = trace(shape, style);
	if (path.length < 2) return [];
	const parts: InkPart[] = [];
	const stroke: Point[][] = [];
	const w = style.width;

	if (closed && style.fill) {
		const [x0, y0, x1, y1] = bounds(path);
		const smallest = Math.min(x1 - x0, y1 - y0);
		if (w > 0 && style.fill === style.color && style.dash === "solid") {
			// Under an outline of its own colour, which covers its overhang.
			stroke.push(...fillRings([path], w, false));
		} else {
			// Alone, so it has to stay inside; its width is free, and wider
			// strokes take fewer points.
			const fw = Math.min(3, Math.max(0.3, smallest / 4));
			const strokes = fillRings([path], fw, true);
			if (strokes.length) parts.push({ color: style.fill, width: fw, paths: strokes });
		}
	}

	if (w > 0) {
		let line = path;
		const effectiveHeads: Heads =
			shape.kind === "arrow"
				? (style.heads === "both" ? "both" : "end")
				: shape.kind === "line"
					? style.heads
					: style.heads;
		if (!closed && effectiveHeads !== "none") {
			const h = headLength(w);
			const ends = effectiveHeads === "both" ? [true, false] : [true];
			// Too short for its heads: draw it plain.
			if (pathLength(line) > 0.7 * h * ends.length + w) {
				for (const atEnd of ends) {
					const { ring, trim } = arrowhead(line, atEnd, w);
					stroke.push(...fillRings([ring], w, false), [...ring, ring[0]]);
					line = trimEnd(line, atEnd, trim);
				}
			}
		}
		const pattern = dashPattern(style.dash, w);
		if (pattern) stroke.push(...dashPath(line, closed, pattern[0], pattern[1]));
		else stroke.push(closed ? [...line, line[0]] : line);
	}

	if (stroke.length) parts.push({ color: style.color, width: w, paths: stroke });
	return parts;
}

export const headLength = (width: number) => 3 * width + 4;

/* A filled triangle at one end of the line. A round-joined outline pokes w/2
 * past each corner, so the triangle is set back by that much to put the point
 * where the line ends. The line itself is cut short to end inside it. */
function arrowhead(line: Point[], atEnd: boolean, w: number): { ring: Point[]; trim: number } {
	const h = headLength(w);
	const ordered = atEnd ? line : line.slice().reverse();
	const tip = ordered[ordered.length - 1];
	// Aim along the last stretch of the line, not its last tiny chord, so a
	// curve's arrow points the way the curve is going.
	let back = ordered[0];
	for (let i = ordered.length - 2; i >= 0; i--) {
		back = ordered[i];
		if (dist(back, tip) >= h * 0.6) break;
	}
	const d = unit(sub(tip, back));
	const n = normal(d);
	const apex = sub(tip, scale(d, w / 2));
	const base = sub(apex, scale(d, h));
	const half = h * 0.42;
	return { ring: [apex, add(base, scale(n, half)), sub(base, scale(n, half))], trim: 0.7 * h };
}

function trimEnd(line: Point[], atEnd: boolean, by: number): Point[] {
	const ordered = atEnd ? line : line.slice().reverse();
	const cumulative = [0];
	for (let i = 1; i < ordered.length; i++) cumulative.push(cumulative[i - 1] + dist(ordered[i - 1], ordered[i]));
	const kept = slice(ordered, cumulative, 0, cumulative[cumulative.length - 1] - by);
	return atEnd ? kept : kept.reverse();
}

export function bounds(points: Point[]): [number, number, number, number] {
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const [x, y] of points) {
		x0 = Math.min(x0, x);
		y0 = Math.min(y0, y);
		x1 = Math.max(x1, x);
		y1 = Math.max(y1, y);
	}
	return [x0, y0, x1, y1];
}
