/* Filling an area with ink, which can only stroke.
 *
 * A stroke `w` wide with round ends covers every point within w/2 of its
 * centre line. So horizontal strokes laid closer together than that overlap
 * into a solid area: the scanlines of the shape, each cut at the shape's edges.
 *
 * At each end a stroke pokes w/2 past the edge, as a half disc, and above and
 * below it pokes past any edge that is not vertical. There are two ways to
 * deal with that:
 *
 *   - `inset: false` — leave it. Any ink outside the shape is then within w/2
 *     of its edge, so an outline of the same colour and width, centred on the
 *     edge, covers all of it exactly.
 *   - `inset: true` — keep every stroke wholly inside: on each row, cut out
 *     whatever lies within w/2 of any edge. Exact, curves and concave corners
 *     included, at the price of a thin rim the strokes cannot reach into,
 *     deepest in sharp corners. For fills that stand alone.
 *
 * Rings combine even–odd, so a ring inside another is a hole.
 */
import { Point } from "./vec";

type Interval = [number, number];

export function fillRings(rings: Point[][], width: number, inset: boolean): Point[][] {
	const r = width / 2;
	let ymin = Infinity, ymax = -Infinity;
	for (const ring of rings) for (const [, y] of ring) {
		ymin = Math.min(ymin, y);
		ymax = Math.max(ymax, y);
	}
	if (!(ymax > ymin) || !(width > 0)) return [];

	// Close enough that the scallops between strokes along an edge are under a
	// sixth of a stroke deep.
	const spacing = width * 0.55;
	const rows: number[] = [];
	if (ymax - ymin <= width) rows.push((ymin + ymax) / 2);
	else {
		const last = ymax - r;
		for (let y = ymin + r; y < last; y += spacing) rows.push(y);
		rows.push(last);
	}

	const strokes: Point[][] = [];
	for (const y of rows) {
		const crossings: number[] = [];
		for (const ring of rings) {
			for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
				const a = ring[j], b = ring[i];
				// Half-open, so a row through a vertex counts it once.
				if (a[1] > y === b[1] > y) continue;
				crossings.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
			}
		}
		crossings.sort((p, q) => p - q);
		let spans: Interval[] = [];
		for (let k = 0; k + 1 < crossings.length; k += 2) spans.push([crossings[k], crossings[k + 1]]);
		if (inset) {
			for (const ring of rings) {
				for (let i = 0, j = ring.length - 1; i < ring.length && spans.length; j = i++) {
					const near = nearEdge(ring[j], ring[i], y, r);
					if (near) spans = subtract(spans, near);
				}
			}
		}
		for (const [x0, x1] of spans) {
			// A stroke with no length still draws, as a dot; give it a hair of
			// length so nothing along the way drops it as degenerate.
			strokes.push([[x0, y], [Math.max(x1, x0 + 0.01), y]]);
		}
	}
	return strokes;
}

/** The stretch of the row at height `y` closer than `r` to the edge a–b. */
function nearEdge(a: Point, b: Point, y: number, r: number): Interval | null {
	// Within r of a segment is a capsule: two discs and the band between
	// them. It is convex, so its slice of the row is one interval, spanned by
	// the slices of its three pieces.
	let lo = Infinity, hi = -Infinity;
	for (const c of [a, b]) {
		const dy = y - c[1];
		if (Math.abs(dy) < r) {
			const dx = Math.sqrt(r * r - dy * dy);
			lo = Math.min(lo, c[0] - dx);
			hi = Math.max(hi, c[0] + dx);
		}
	}
	const ux = b[0] - a[0], uy = b[1] - a[1];
	const length = Math.hypot(ux, uy);
	if (length > 0) {
		// x on the row with |cross(p - a, u)| < r and 0 <= dot(p - a, u) <= length,
		// u the unit direction: both are linear in x.
		const ex = ux / length, ey = uy / length;
		let from = -Infinity, to = Infinity;
		const between = (k: number, c: number, min: number, max: number) => {
			// min < k x + c < max
			if (Math.abs(k) < 1e-12) {
				if (c <= min || c >= max) from = Infinity;
				return;
			}
			const p = (min - c) / k, q = (max - c) / k;
			from = Math.max(from, Math.min(p, q));
			to = Math.min(to, Math.max(p, q));
		};
		const dy = y - a[1];
		// cross = (x - ax) ey - dy ex;  dot = (x - ax) ex + dy ey
		between(ey, -a[0] * ey - dy * ex, -r, r);
		between(ex, -a[0] * ex + dy * ey, 0, length);
		if (from < to) {
			lo = Math.min(lo, from);
			hi = Math.max(hi, to);
		}
	}
	return lo < hi ? [lo, hi] : null;
}

function subtract(spans: Interval[], [lo, hi]: Interval): Interval[] {
	const out: Interval[] = [];
	for (const [a, b] of spans) {
		if (hi <= a || lo >= b) {
			out.push([a, b]);
			continue;
		}
		if (lo > a) out.push([a, lo]);
		if (hi < b) out.push([hi, b]);
	}
	return out;
}
