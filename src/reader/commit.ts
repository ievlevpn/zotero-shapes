/* Saving a finished shape: as ink annotations, through the reader's own
 * annotation manager — the way its ink tool saves a stroke — so the shape is
 * undoable with ⌘Z, appears in the sidebar, and syncs like any other ink.
 */
import { InkPosition, positions } from "src/geometry/position";
import { bounds, Shape, Style, toInk } from "src/geometry/shapes";
import { Point } from "src/geometry/vec";
import { PdfView } from "./pdf_view";

export type InkAnnotation = {
	type: "ink";
	color: string;
	pageLabel: string;
	sortIndex: string;
	position: InkPosition;
};

/** The annotations a shape on a page makes. */
export function inkAnnotations(view: PdfView, pageIndex: number, shape: Shape, style: Style): InkAnnotation[] {
	const box = view.viewBox(pageIndex);
	const clamped: Shape = box ? { ...shape, points: shape.points.map((p) => clamp(p, box)) } : shape;
	const out: InkAnnotation[] = [];
	for (const part of toInk(clamped, style)) {
		for (const position of positions(pageIndex, part.width, part.paths)) {
			const all = position.paths.flatMap((flat) => pairs(flat));
			const [x0, y0, x1, y1] = bounds(all);
			const r = position.width / 2;
			out.push({
				type: "ink",
				color: part.color,
				pageLabel: view.pageLabel(pageIndex),
				sortIndex: view.sortIndex(pageIndex, [x0 - r, y0 - r, x1 + r, y1 + r]),
				position,
			});
		}
	}
	return out;
}

/** Save a shape; returns how many annotations it took. */
export function commitShape(reader: any, view: PdfView, pageIndex: number, shape: Shape, style: Style): number {
	const manager = reader._annotationManager;
	const effective = shape.kind === "line" ? { ...style, heads: "none" as const } : style;
	let added = 0;
	for (const annotation of inkAnnotations(view, pageIndex, shape, effective)) {
		if (manager.addAnnotation(annotation)) added++;
	}
	return added;
}

function pairs(flat: number[]): Point[] {
	const out: Point[] = [];
	for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
	return out;
}

const clamp = (p: Point, box: number[]): Point => [
	Math.min(Math.max(p[0], box[0]), box[2]),
	Math.min(Math.max(p[1], box[1]), box[3]),
];
