/* Snapping: to the points of what is already drawn, and to angles. */
import { dist, Point } from "./vec";

/** `p` turned about `anchor` to the nearest multiple of `step` degrees. */
export function snapAngle(anchor: Point, p: Point, step = 15): Point {
	const dx = p[0] - anchor[0];
	const dy = p[1] - anchor[1];
	const length = Math.hypot(dx, dy);
	if (!length) return p;
	const unit = (step * Math.PI) / 180;
	const angle = Math.round(Math.atan2(dy, dx) / unit) * unit;
	return [anchor[0] + length * Math.cos(angle), anchor[1] + length * Math.sin(angle)];
}

/** The corner opposite `anchor` of the square that `p` drags out. */
export function squareCorner(anchor: Point, p: Point): Point {
	const dx = p[0] - anchor[0];
	const dy = p[1] - anchor[1];
	const side = Math.max(Math.abs(dx), Math.abs(dy));
	return [anchor[0] + side * (Math.sign(dx) || 1), anchor[1] + side * (Math.sign(dy) || 1)];
}

/** The closest of `targets` to `p`, if one is within `tolerance`. */
export function nearest(p: Point, targets: Iterable<Point>, tolerance: number): Point | null {
	let best: Point | null = null;
	let bestDist = tolerance;
	for (const target of targets) {
		const d = dist(p, target);
		if (d <= bestDist) {
			best = target;
			bestDist = d;
		}
	}
	return best;
}

/* The points of an ink annotation worth snapping to: where each stroke starts
 * and ends, and every corner of a stroke with few enough points to have been
 * drawn as corners — a polyline, not a freehand scribble, whose hundreds of
 * points would make everything near it sticky. */
export function snapTargets(paths: number[][], maxCorners = 12): Point[] {
	const targets: Point[] = [];
	for (const flat of paths) {
		const count = flat.length / 2;
		if (count < 1) continue;
		if (count <= maxCorners) {
			for (let i = 0; i + 1 < flat.length; i += 2) targets.push([flat[i], flat[i + 1]]);
		} else {
			targets.push([flat[0], flat[1]], [flat[flat.length - 2], flat[flat.length - 1]]);
		}
	}
	return targets;
}
