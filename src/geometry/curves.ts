/* Curves, flattened. Ink holds only polylines, so a curve is sampled finely
 * enough that the chords cannot be told from it at reading zoom. */
import { dist, Point } from "./vec";

/** How far a chord may stray from the curve, in points. */
const TOLERANCE = 0.08;

/** The ellipse inscribed in the box with corners `a` and `b`, as a closed ring. */
export function ellipse(a: Point, b: Point): Point[] {
	const cx = (a[0] + b[0]) / 2;
	const cy = (a[1] + b[1]) / 2;
	const rx = Math.abs(b[0] - a[0]) / 2;
	const ry = Math.abs(b[1] - a[1]) / 2;
	const r = Math.max(rx, ry);
	// A chord of a circle of radius r over angle θ strays r(1 - cos θ/2) from it.
	const step = r > TOLERANCE ? 2 * Math.acos(1 - TOLERANCE / r) : Math.PI / 8;
	const n = Math.max(16, Math.min(360, Math.ceil((2 * Math.PI) / step)));
	const ring: Point[] = [];
	for (let i = 0; i < n; i++) {
		const t = (2 * Math.PI * i) / n;
		ring.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
	}
	return ring;
}

export function rectangle(a: Point, b: Point): Point[] {
	return [a, [b[0], a[1]], b, [a[0], b[1]]];
}

/** A rectangle with quarter-circle rounded corners, as a closed ring. */
export function roundedRectangle(a: Point, b: Point, radius?: number): Point[] {
	const x0 = Math.min(a[0], b[0]);
	const x1 = Math.max(a[0], b[0]);
	const y0 = Math.min(a[1], b[1]);
	const y1 = Math.max(a[1], b[1]);
	const w = x1 - x0;
	const h = y1 - y0;
	const r = Math.min(radius ?? Math.min(8, Math.min(w, h) * 0.22), w / 2, h / 2);
	if (r <= 0.1) return rectangle(a, b);
	const step = r > TOLERANCE ? 2 * Math.acos(1 - TOLERANCE / r) : Math.PI / 4;
	const segs = Math.max(3, Math.min(24, Math.ceil((Math.PI / 2) / step)));
	// Four corner arcs in counter-clockwise order around the box.
	const corners: Array<[number, number, number]> = [
		[x1 - r, y1 - r, 0],
		[x0 + r, y1 - r, Math.PI / 2],
		[x0 + r, y0 + r, Math.PI],
		[x1 - r, y0 + r, (3 * Math.PI) / 2],
	];
	const ring: Point[] = [];
	for (const [cx, cy, start] of corners) {
		for (let i = 0; i <= segs; i++) {
			const t = start + ((Math.PI / 2) * i) / segs;
			ring.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
		}
	}
	return ring;
}

/* A smooth curve through every point: centripetal Catmull–Rom, which unlike
 * the uniform kind never loops or overshoots between points that are close
 * together. Closed, it runs on through the first point back to the start. */
export function smoothCurve(points: Point[], closed: boolean): Point[] {
	const pts = points.filter((p, i) => i === 0 || dist(p, points[i - 1]) > 1e-6);
	if (pts.length < 3) return pts.slice();
	const n = pts.length;
	const at = (i: number): Point => {
		if (closed) return pts[((i % n) + n) % n];
		if (i < 0) return mirror(pts[0], pts[1]);
		if (i >= n) return mirror(pts[n - 1], pts[n - 2]);
		return pts[i];
	};

	const out: Point[] = [pts[0]];
	const segments = closed ? n : n - 1;
	for (let i = 0; i < segments; i++) {
		const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
		const steps = Math.max(4, Math.min(64, Math.ceil(dist(p1, p2) / 1.5)));
		for (let s = 1; s <= steps; s++) out.push(catmullRom(p0, p1, p2, p3, s / steps));
	}
	// Closed, the last sample is the first point again; a ring does not repeat it.
	if (closed) out.pop();
	return out;
}

/** The point past `end` as far as `from` is before it. */
const mirror = (end: Point, from: Point): Point => [2 * end[0] - from[0], 2 * end[1] - from[1]];

/** One point of the segment p1–p2, at `t` in [0, 1] (Barry–Goldman). */
function catmullRom(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
	const knot = (a: Point, b: Point) => Math.max(Math.sqrt(dist(a, b)), 1e-4);
	const t0 = 0;
	const t1 = t0 + knot(p0, p1);
	const t2 = t1 + knot(p1, p2);
	const t3 = t2 + knot(p2, p3);
	const u = t1 + (t2 - t1) * t;
	const mix = (a: Point, b: Point, ta: number, tb: number): Point => {
		const k = (u - ta) / (tb - ta);
		return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
	};
	const a1 = mix(p0, p1, t0, t1);
	const a2 = mix(p1, p2, t1, t2);
	const a3 = mix(p2, p3, t2, t3);
	const b1 = mix(a1, a2, t0, t2);
	const b2 = mix(a2, a3, t1, t3);
	return mix(b1, b2, t1, t2);
}
