/* The drawing surface over one PDF view, while a shape tool is on.
 *
 * It is a layer of the view's own document laid over the scrolling pages, but
 * outside #viewerContainer: the reader handles pointer events only inside
 * that, so presses here never select text or annotations, whatever the
 * pointer — mouse, pen or touch. The cost is that wheel events land here too,
 * so scrolling is passed on to the pages by hand.
 *
 * Releases are left to reach the reader: it resets its own press tracking on
 * them, and with no press of its own to finish, does nothing else.
 *
 * The preview drawn while dragging is the ink that will be saved, the very
 * same paths, so what you see is what you get.
 */
import { Shape, Style, toInk } from "src/geometry/shapes";
import { snapTargets } from "src/geometry/snap";
import { Point } from "src/geometry/vec";
import { Drawing, Finished } from "./drawing";
import { PdfView } from "./pdf_view";

const SVG = "http://www.w3.org/2000/svg";
const ROOT_CLASS = "zotero-shapes-overlay";
const STYLE_ID = "zotero-shapes-overlay-style";

/** How near, on screen, counts as on a point. */
const SNAP_PIXELS = 8;

const STYLE = `
.${ROOT_CLASS} { position: fixed; z-index: 2147483000; cursor: crosshair; touch-action: none; user-select: none; outline: none; }
.${ROOT_CLASS} svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.${ROOT_CLASS} .zs-snap { fill: rgba(46, 168, 229, 0.16); stroke: #2ea8e5; stroke-width: 1.75; }
.${ROOT_CLASS} .zs-vertex { fill: #ffffff; stroke: #2ea8e5; stroke-width: 1.75; }
.${ROOT_CLASS} .zs-vertex-first { fill: #ffffff; stroke: #2ea8e5; stroke-width: 2; }
.${ROOT_CLASS} .zs-close-ring { fill: rgba(46, 168, 229, 0.2); stroke: #2ea8e5; stroke-width: 2; }
.${ROOT_CLASS} .zs-hud { position: absolute; pointer-events: none; padding: 2px 7px; border-radius: 999px;
	background: rgba(20, 22, 28, 0.84); color: #f5f7fa; font: 500 11px/1.4 -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
	letter-spacing: 0.01em; box-shadow: 0 2px 8px rgba(0,0,0,0.22); backdrop-filter: blur(8px); white-space: nowrap; }
`;

export type OverlayContext = {
	style(): Style;
	tool(): Shape["kind"];
	commit(view: PdfView, pageIndex: number, shape: Shape): void;
	onPlacingChange?(placing: boolean): void;
};

export class Overlay {
	readonly drawing: Drawing;
	private root: HTMLDivElement;
	private svg: SVGSVGElement;
	private hud: HTMLDivElement;
	private teardown: Array<() => void> = [];
	private frame = 0;
	private wasPlacing = false;

	constructor(readonly view: PdfView, private ctx: OverlayContext) {
		const doc = view.doc;
		if (!doc.getElementById(STYLE_ID)) {
			const style = doc.createElement("style");
			style.id = STYLE_ID;
			style.textContent = STYLE;
			(doc.head ?? doc.documentElement).append(style);
		}

		this.drawing = new Drawing(ctx.tool(), (pageIndex, p) => this.targets(pageIndex, p), () => this.tolerance());
		this.root = doc.createElement("div");
		this.root.className = ROOT_CLASS;
		this.root.tabIndex = -1;
		this.svg = doc.createElementNS(SVG, "svg") as SVGSVGElement;
		this.hud = doc.createElement("div");
		this.hud.className = "zs-hud";
		this.hud.style.display = "none";
		this.root.append(this.svg, this.hud);
		doc.body.append(this.root);
		this.layout();

		const on = <K extends string>(target: EventTarget, type: K, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
			target.addEventListener(type, fn, opts);
			this.teardown.push(() => target.removeEventListener(type, fn, opts));
		};
		on(this.root, "pointerdown", (e: PointerEvent) => this.onDown(e));
		on(this.root, "pointermove", (e: PointerEvent) => this.onMove(e));
		on(this.root, "pointerup", (e: PointerEvent) => this.onUp(e));
		on(this.root, "pointercancel", () => this.cancel());
		on(this.root, "pointerleave", () => {
			this.drawing.leave();
			this.render();
		});
		on(this.root, "wheel", (e: WheelEvent) => this.onWheel(e), { passive: false });
		on(this.root, "contextmenu", (e: Event) => {
			e.preventDefault();
			if (this.drawing.placing) {
				const finished = this.drawing.finishOpen();
				if (finished) this.finish(finished);
				this.syncPlacing();
				this.render();
			}
		});
		on(this.root, "dblclick", (e: Event) => e.preventDefault());

		const container = view.container();
		if (container) on(container, "scroll", () => this.render(), { passive: true });
		on(view.win, "resize", () => this.layout());
		const Observer = (view.win as any).ResizeObserver;
		if (container && Observer) {
			const observer = new Observer(() => this.layout());
			observer.observe(container);
			this.teardown.push(() => observer.disconnect());
		}
	}

	destroy() {
		for (const fn of this.teardown.splice(0)) fn();
		this.view.win.cancelAnimationFrame?.(this.frame);
		this.root.remove();
		this.view.doc.getElementById(STYLE_ID)?.remove();
	}

	get attached() {
		return this.root.isConnected;
	}

	/** Cover exactly the visible part of the pages, scrollbars excluded. */
	layout() {
		const container = this.view.container();
		if (!container) return;
		const rect = container.getBoundingClientRect();
		Object.assign(this.root.style, {
			left: `${rect.left + container.clientLeft}px`,
			top: `${rect.top + container.clientTop}px`,
			width: `${container.clientWidth}px`,
			height: `${container.clientHeight}px`,
		});
		this.render();
	}

	cancel() {
		this.drawing.cancel();
		this.syncPlacing();
		this.render();
	}

	/** A key, from whichever document has focus. Returns whether it was used. */
	key(event: KeyboardEvent): boolean {
		const { handled, finished } = this.drawing.key(event.key);
		if (finished) this.finish(finished);
		if (handled) {
			this.syncPlacing();
			this.render();
		}
		return handled;
	}

	private syncPlacing() {
		const now = this.drawing.placing;
		if (now !== this.wasPlacing) {
			this.wasPlacing = now;
			this.ctx.onPlacingChange?.(now);
		}
	}

	private onDown(event: PointerEvent) {
		if (event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();
		this.root.focus({ preventScroll: true });
		const pageIndex = this.drawing.pageIndex ?? this.view.pageAt(event.clientX, event.clientY);
		if (pageIndex === null) return;
		this.root.setPointerCapture?.(event.pointerId);
		const finished = this.drawing.down(pageIndex, this.view.toPdf(pageIndex, event.clientX, event.clientY), mods(event));
		if (finished) this.finish(finished);
		this.syncPlacing();
		this.render();
	}

	private onMove(event: PointerEvent) {
		// The reader would hover links and annotations under the layer.
		event.stopPropagation();
		const busy = this.drawing.pageIndex;
		const pageIndex = busy ?? this.view.pageAt(event.clientX, event.clientY);
		if (pageIndex === null) this.drawing.leave();
		else this.drawing.move(this.view.toPdf(pageIndex, event.clientX, event.clientY), mods(event), pageIndex);
		this.renderSoon();
	}

	private onUp(event: PointerEvent) {
		const pageIndex = this.drawing.pageIndex;
		if (pageIndex === null) return;
		const finished = this.drawing.up(this.view.toPdf(pageIndex, event.clientX, event.clientY), mods(event));
		if (finished) this.finish(finished);
		this.syncPlacing();
		this.render();
	}

	private finish({ pageIndex, shape }: Finished) {
		this.ctx.commit(this.view, pageIndex, shape);
	}

	/* Scrolling belongs to the pages underneath, so a wheel here scrolls them
	 * by hand. Zooming needs nothing: pdf.js listens for a pinch or ⌘/Ctrl +
	 * wheel on the whole window, and the event bubbles up to it from here. */
	private onWheel(event: WheelEvent) {
		const container = this.view.container();
		if (!container || event.ctrlKey || event.metaKey) return;
		event.preventDefault();
		const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1;
		container.scrollBy({ left: event.deltaX * unit, top: event.deltaY * unit });
	}

	private tolerance(): number {
		const pageIndex = this.drawing?.pageIndex ?? 0;
		return SNAP_PIXELS / this.view.scale(pageIndex);
	}

	private targets(pageIndex: number, near: Point): Point[] {
		const reach = this.tolerance();
		const out: Point[] = [];
		for (const annotation of this.view.annotations()) {
			const position = annotation.position;
			if (annotation.type !== "ink" || position?.pageIndex !== pageIndex || !position.paths) continue;
			for (const p of snapTargets(position.paths)) {
				if (Math.abs(p[0] - near[0]) <= reach && Math.abs(p[1] - near[1]) <= reach) out.push(p);
			}
		}
		return out;
	}

	private renderSoon() {
		if (this.frame) return;
		this.frame = this.view.win.requestAnimationFrame(() => {
			this.frame = 0;
			this.render();
		});
	}

	render() {
		const doc = this.view.doc;
		const preview = this.drawing.preview();
		this.svg.replaceChildren();
		if (!preview || preview.pageIndex >= this.view.pages().length) {
			this.hud.style.display = "none";
			return;
		}
		const { pageIndex } = preview;
		const origin = this.root.getBoundingClientRect();
		const local = (p: Point): Point => {
			const [x, y] = this.view.toClient(pageIndex, p);
			return [x - origin.left, y - origin.top];
		};
		const pixels = this.view.scale(pageIndex);

		if (preview.shape) {
			const style = preview.shape.kind === "line"
				? { ...this.ctx.style(), heads: "none" as const }
				: this.ctx.style();
			for (const part of toInk(preview.shape, style)) {
				const path = doc.createElementNS(SVG, "path");
				path.setAttribute("d", part.paths.map((line) => svgPath(line.map(local))).join(""));
				path.setAttribute("fill", "none");
				path.setAttribute("stroke", darken(part.color));
				path.setAttribute("stroke-width", String(part.width * pixels));
				path.setAttribute("stroke-linecap", "round");
				path.setAttribute("stroke-linejoin", "round");
				this.svg.append(path);
			}
		}

		// Placed vertex handles for polyline & curve.
		if (preview.vertices?.length) {
			if (preview.closing) {
				const [fx, fy] = local(preview.vertices[0]);
				const closeRing = doc.createElementNS(SVG, "circle");
				closeRing.setAttribute("class", "zs-close-ring");
				closeRing.setAttribute("cx", String(fx));
				closeRing.setAttribute("cy", String(fy));
				closeRing.setAttribute("r", "7");
				this.svg.append(closeRing);
			}
			for (let i = 0; i < preview.vertices.length; i++) {
				const [vx, vy] = local(preview.vertices[i]);
				const dot = doc.createElementNS(SVG, "circle");
				dot.setAttribute("class", i === 0 ? "zs-vertex zs-vertex-first" : "zs-vertex");
				dot.setAttribute("cx", String(vx));
				dot.setAttribute("cy", String(vy));
				dot.setAttribute("r", i === 0 ? "4" : "3.2");
				this.svg.append(dot);
			}
		}

		if (preview.snapped && !preview.closing) {
			const [x, y] = local(preview.cursor);
			const ring = doc.createElementNS(SVG, "circle");
			ring.setAttribute("class", "zs-snap");
			ring.setAttribute("cx", String(x));
			ring.setAttribute("cy", String(y));
			ring.setAttribute("r", "5.5");
			this.svg.append(ring);
		}

		if (preview.badge) {
			const [cx, cy] = local(preview.cursor);
			this.hud.textContent = preview.badge;
			this.hud.style.display = "block";
			this.hud.style.left = `${Math.max(6, Math.min(origin.width - 90, cx + 14))}px`;
			this.hud.style.top = `${Math.max(6, Math.min(origin.height - 28, cy + 14))}px`;
		} else {
			this.hud.style.display = "none";
		}
	}
}

const mods = (event: MouseEvent) => ({
	shift: event.shiftKey,
	alt: event.altKey,
	center: event.ctrlKey || event.metaKey,
});

function svgPath(points: Point[]): string {
	if (!points.length) return "";
	const [first, ...rest] = points;
	const f = (v: number) => v.toFixed(1);
	return `M${f(first[0])} ${f(first[1])}` + (rest.length ? rest : [first]).map(([x, y]) => `L${f(x)} ${f(y)}`).join("");
}

/** Ink is drawn 5% darker than its colour (zotero/reader's DARKEN_INK_AND_TEXT_COLOR). */
export function darken(hex: string, percent = 5): string {
	const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
	if (!m) return hex;
	const channel = (h: string) => Math.max(0, Math.round(parseInt(h, 16) * (1 - percent / 100)));
	return "#" + [m[1], m[2], m[3]].map((h) => channel(h).toString(16).padStart(2, "0")).join("");
}
