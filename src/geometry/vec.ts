/* Points are [x, y] in PDF user space: points (1/72 in), y pointing up. */
export type Point = [number, number];

export const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
export const scale = (a: Point, k: number): Point => [a[0] * k, a[1] * k];
export const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function unit(a: Point): Point {
	const length = Math.hypot(a[0], a[1]);
	return length ? [a[0] / length, a[1] / length] : [1, 0];
}

/** The left-hand normal of a direction. */
export const normal = (a: Point): Point => [-a[1], a[0]];

/** Distance from `p` to the segment `a`–`b`. */
export function segmentDist(p: Point, a: Point, b: Point): number {
	const ab = sub(b, a);
	const length2 = ab[0] * ab[0] + ab[1] * ab[1];
	const t = length2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / length2)) : 0;
	return dist(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]);
}

export function pathLength(path: Point[]): number {
	let length = 0;
	for (let i = 1; i < path.length; i++) length += dist(path[i - 1], path[i]);
	return length;
}

/** Even-odd: is `p` inside the area these closed rings enclose? */
export function insideRings(p: Point, rings: Point[][]): boolean {
	let inside = false;
	for (const ring of rings) {
		for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
			const [xi, yi] = ring[i];
			const [xj, yj] = ring[j];
			if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
		}
	}
	return inside;
}
