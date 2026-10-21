/* One PDF view of the reader — the primary one, or the second pane of a split
 * — seen through what this plugin needs of it: where its pages are on screen,
 * and how screen positions map to PDF coordinates and back.
 *
 * Everything here reads the reader's own objects (zotero/reader's PDFView and
 * the pdf.js viewer inside it); the mapping is the one PDFView's
 * pointerEventToPosition uses, so a point lands where the reader would put it.
 */
import { Point } from "src/geometry/vec";

export type Annotation = {
	type: string;
	color?: string;
	position?: { pageIndex: number; paths?: number[][]; width?: number };
};

type PageView = {
	div: HTMLElement;
	viewport: {
		convertToPdfPoint(x: number, y: number): number[];
		convertToViewportPoint(x: number, y: number): number[];
	};
	pdfPage?: { view: number[] };
};

export class PdfView {
	constructor(public readonly view: any) {}

	get win(): Window {
		return this.view._iframeWindow;
	}

	get doc(): Document {
		return this.win.document;
	}

	/** Has the PDF been laid out yet? */
	get ready(): boolean {
		return !!this.pages().length;
	}

	pages(): PageView[] {
		return (this.win as any)?.PDFViewerApplication?.pdfViewer?._pages ?? [];
	}

	container(): HTMLElement | null {
		return this.doc.getElementById("viewerContainer");
	}

	/** The page under a point on screen, if any. */
	pageAt(clientX: number, clientY: number): number | null {
		const pages = this.pages();
		for (let i = 0; i < pages.length; i++) {
			const rect = pages[i].div.getBoundingClientRect();
			if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) return i;
		}
		return null;
	}

	toPdf(pageIndex: number, clientX: number, clientY: number): Point {
		const page = this.pages()[pageIndex];
		const rect = page.div.getBoundingClientRect();
		const [x, y] = page.viewport.convertToPdfPoint(
			clientX + page.div.scrollLeft - rect.left,
			clientY + page.div.scrollTop - rect.top,
		);
		return [x, y];
	}

	toClient(pageIndex: number, p: Point): Point {
		const page = this.pages()[pageIndex];
		const rect = page.div.getBoundingClientRect();
		const [x, y] = page.viewport.convertToViewportPoint(p[0], p[1]);
		return [x + rect.left - page.div.scrollLeft, y + rect.top - page.div.scrollTop];
	}

	/** Screen pixels per PDF point on a page, at the current zoom. */
	scale(pageIndex: number): number {
		const a = this.toClient(pageIndex, [0, 0]);
		const b = this.toClient(pageIndex, [1, 0]);
		return Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
	}

	/** The page's box in PDF coordinates: [x0, y0, x1, y1]. */
	viewBox(pageIndex: number): number[] | null {
		return this.pages()[pageIndex]?.pdfPage?.view ?? this.view._pdfPages?.[pageIndex]?.viewBox ?? null;
	}

	annotations(): Annotation[] {
		return this.view._annotations ?? [];
	}

	pageLabel(pageIndex: number): string {
		try {
			return this.view._getPageLabel?.(pageIndex, true) ?? String(pageIndex + 1);
		} catch {
			return String(pageIndex + 1);
		}
	}

	/** What the reader's getSortIndex would give a position with these bounds. */
	sortIndex(pageIndex: number, rect: number[]): string {
		const data = this.view._pdfPages?.[pageIndex];
		let offset = 0;
		let top = 0;
		if (data) {
			const chars: Array<{ rect: number[] }> = data.chars ?? [];
			let best = Infinity;
			for (let i = 0; i < chars.length; i++) {
				const d = rectsDist(chars[i].rect, rect);
				if (d < best) {
					best = d;
					offset = i;
				}
			}
			const box = data.viewBox ?? this.viewBox(pageIndex);
			if (box) top = Math.max(0, box[3] - box[1] - rect[3]);
		}
		return formatSortIndex(pageIndex, offset, top);
	}
}

/** As zotero/reader's formatSortIndex. */
export function formatSortIndex(pageIndex: number, offset: number, top: number): string {
	return [
		pageIndex.toString().slice(0, 5).padStart(5, "0"),
		offset.toString().slice(0, 6).padStart(6, "0"),
		Math.floor(top).toString().slice(0, 5).padStart(5, "0"),
	].join("|");
}

function rectsDist(a: number[], b: number[]): number {
	const dx = Math.max(0, b[0] - a[2], a[0] - b[2]);
	const dy = Math.max(0, b[1] - a[3], a[1] - b[3]);
	return Math.hypot(dx, dy);
}
