/* What the pointer does with each tool, apart from any DOM: points in, a
 * shape out.
 *
 * Line, arrow, rectangle and ellipse are dragged out. Polyline and curve are
 * placed a point per click: a click on the first point closes the shape, a
 * second click on the last point (a double click), right-click, or Enter ends
 * it open, Backspace takes back the last point, Escape drops the lot.
 *
 * Shift constrains: a line/arrow to 15° steps, a rectangle to a square, an
 * ellipse to a circle, a polyline's next segment to 15° steps from the last
 * point. Ctrl/Cmd while dragging a rectangle or ellipse draws from its center.
 * Otherwise points snap to what is already drawn nearby, unless Alt is held.
 */
import { Shape, ShapeKind } from "src/geometry/shapes";
import { nearest, snapAngle, squareCorner } from "src/geometry/snap";
import { dist, Point } from "src/geometry/vec";

export type Modifiers = { shift?: boolean; alt?: boolean; center?: boolean };

export type Snapper = (pageIndex: number, p: Point) => Point[];

/** A shape that is done, and the page it is on. */
export type Finished = { pageIndex: number; shape: Shape };

export type Preview = {
	pageIndex: number;
	shape: Shape | null;
	cursor: Point;
	snapped: boolean;
	/** Placed vertices when drawing a polyline or curve. */
	vertices?: Point[];
	/** True when hovering the first vertex to close a polyline or curve. */
	closing?: boolean;
	/** Short live hint shown near the cursor when constrained or snapping. */
	badge?: string | null;
};

type State =
	| { kind: "idle" }
	| { kind: "dragging"; pageIndex: number; anchor: Point; current: Point; snapped: boolean; shift: boolean; center: boolean }
	| { kind: "placing"; pageIndex: number; points: Point[]; cursor: Point; snapped: boolean; shift: boolean };

const DRAGGED: ShapeKind[] = ["line", "arrow", "rect", "ellipse"];
const BOX_TOOLS: ShapeKind[] = ["rect", "ellipse"];

export class Drawing {
	private state: State = { kind: "idle" };
	/** Where the pointer is while nothing is being drawn, for the snap marker. */
	private hover: { pageIndex: number; cursor: Point; snapped: boolean } | null = null;

	constructor(
		public tool: ShapeKind,
		/** Where points may snap to, on a page. */
		private targets: Snapper,
		/** How close counts as on a point, in points; it depends on the zoom. */
		private tolerance: () => number,
	) {}

	/** The page a shape is being drawn on, if one is. */
	get pageIndex(): number | null {
		return this.state.kind === "idle" ? null : this.state.pageIndex;
	}

	get busy() {
		return this.state.kind !== "idle";
	}

	get placing() {
		return this.state.kind === "placing";
	}

	cancel() {
		this.state = { kind: "idle" };
	}

	setTool(tool: ShapeKind) {
		this.tool = tool;
		this.cancel();
	}

	/** Finish an in-progress polyline or curve open (e.g. on right-click). */
	finishOpen(): Finished | null {
		return this.finish(false);
	}

	/** A press. Returns the shape it finishes, if it does. */
	down(pageIndex: number, p: Point, mods: Modifiers = {}): Finished | null {
		const state = this.state;
		if (state.kind === "idle") {
			const [point, snapped] = this.snap(pageIndex, p, mods, null);
			this.state = DRAGGED.includes(this.tool)
				? { kind: "dragging", pageIndex, anchor: point, current: point, snapped, shift: !!mods.shift, center: !!mods.center }
				: { kind: "placing", pageIndex, points: [point], cursor: point, snapped, shift: !!mods.shift };
			return null;
		}
		if (state.kind !== "placing") return null;

		const [point] = this.snap(state.pageIndex, p, mods, state.points[state.points.length - 1]);
		const tolerance = this.tolerance();
		if (state.points.length >= 3 && dist(point, state.points[0]) <= tolerance) return this.finish(true);
		if (dist(point, state.points[state.points.length - 1]) <= tolerance) return this.finish(false);
		state.points.push(point);
		state.cursor = point;
		state.shift = !!mods.shift;
		return null;
	}

	move(p: Point, mods: Modifiers = {}, pageIndex?: number) {
		const state = this.state;
		if (state.kind === "dragging") {
			[state.current, state.snapped] = this.constrain(state.pageIndex, state.anchor, p, mods);
			state.shift = !!mods.shift;
			state.center = !!mods.center;
		} else if (state.kind === "placing") {
			const last = state.points[state.points.length - 1];
			[state.cursor, state.snapped] = this.snap(state.pageIndex, p, mods, last);
			state.shift = !!mods.shift;
		} else if (pageIndex !== undefined) {
			const [cursor, snapped] = this.snap(pageIndex, p, mods, null);
			this.hover = { pageIndex, cursor, snapped };
		}
	}

	/** The pointer left the pages. */
	leave() {
		this.hover = null;
	}

	/** A release. Returns the shape it finishes, if it does. */
	up(p: Point, mods: Modifiers = {}): Finished | null {
		const state = this.state;
		if (state.kind !== "dragging") return null;
		[state.current] = this.constrain(state.pageIndex, state.anchor, p, mods);
		const corners = this.dragCorners(state.anchor, state.current, !!mods.center);
		const shape: Shape = { kind: this.tool, points: corners };
		const big = this.tool === "line" || this.tool === "arrow"
			? dist(corners[0], corners[1]) > this.tolerance() / 2
			: Math.abs(corners[0][0] - corners[1][0]) > 0.5 && Math.abs(corners[0][1] - corners[1][1]) > 0.5;
		this.state = { kind: "idle" };
		return big ? { pageIndex: state.pageIndex, shape } : null;
	}

	/** Enter, Escape, Backspace: whether the key was used, and any shape it finished. */
	key(key: string): { handled: boolean; finished: Finished | null } {
		const state = this.state;
		if (state.kind === "idle") return { handled: false, finished: null };
		if (key === "Escape") {
			this.cancel();
			return { handled: true, finished: null };
		}
		if (state.kind !== "placing") return { handled: false, finished: null };
		if (key === "Enter") return { handled: true, finished: this.finish(false) };
		if (key === "Backspace" || key === "Delete") {
			state.points.pop();
			if (!state.points.length) this.cancel();
			return { handled: true, finished: null };
		}
		return { handled: false, finished: null };
	}

	preview(): Preview | null {
		const state = this.state;
		if (state.kind === "dragging") {
			const corners = this.dragCorners(state.anchor, state.current, state.center);
			return {
				pageIndex: state.pageIndex,
				shape: { kind: this.tool, points: corners },
				cursor: state.current,
				snapped: state.snapped,
				badge: this.dragBadge(state.anchor, state.current, state.shift, state.center, state.snapped),
			};
		}
		if (state.kind === "placing") {
			const closing = state.points.length >= 3 && dist(state.cursor, state.points[0]) <= this.tolerance();
			const points = closing ? state.points : [...state.points, state.cursor];
			const last = state.points[state.points.length - 1];
			const badge = closing
				? "Close"
				: state.shift && dist(last, state.cursor) > 1
					? formatAngle(last, state.cursor)
					: null;
			return {
				pageIndex: state.pageIndex,
				shape: { kind: this.tool, points, closed: closing },
				cursor: state.cursor,
				snapped: state.snapped || closing,
				vertices: state.points.slice(),
				closing,
				badge,
			};
		}
		return this.hover && { ...this.hover, shape: null, badge: null };
	}

	private dragCorners(anchor: Point, current: Point, center: boolean): [Point, Point] {
		if (center && BOX_TOOLS.includes(this.tool)) {
			return [
				[2 * anchor[0] - current[0], 2 * anchor[1] - current[1]],
				current,
			];
		}
		return [anchor, current];
	}

	private dragBadge(anchor: Point, current: Point, shift: boolean, center: boolean, snapped: boolean): string | null {
		if (dist(anchor, current) < 1) return null;
		if (this.tool === "line" || this.tool === "arrow") {
			if (shift) return formatAngle(anchor, current);
			return snapped ? "Snap" : null;
		}
		const parts: string[] = [];
		if (shift) parts.push(this.tool === "rect" ? "Square" : "Circle");
		if (center) parts.push("Center");
		if (parts.length) return parts.join(" · ");
		return snapped ? "Snap" : null;
	}

	private finish(closed: boolean): Finished | null {
		const state = this.state;
		if (state.kind !== "placing") return null;
		this.state = { kind: "idle" };
		const points = state.points;
		if (points.length < 2) return null;
		return { pageIndex: state.pageIndex, shape: { kind: this.tool, points, closed } };
	}

	/** A point snapped to what is drawn nearby, or to an angle from `from`. */
	private snap(pageIndex: number, p: Point, mods: Modifiers, from: Point | null): [Point, boolean] {
		if (mods.shift && from) return [snapAngle(from, p), false];
		if (mods.alt) return [p, false];
		const own = this.state.kind === "placing" ? this.state.points : [];
		const target = nearest(p, [...own, ...this.targets(pageIndex, p)], this.tolerance());
		return target ? [target, true] : [p, false];
	}

	private constrain(pageIndex: number, anchor: Point, p: Point, mods: Modifiers): [Point, boolean] {
		if (mods.shift) return [this.tool === "line" || this.tool === "arrow" ? snapAngle(anchor, p) : squareCorner(anchor, p), false];
		return this.snap(pageIndex, p, mods, null);
	}
}

function formatAngle(a: Point, b: Point): string {
	let deg = Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
	deg = ((deg % 360) + 360) % 360;
	return `${deg}°`;
}
