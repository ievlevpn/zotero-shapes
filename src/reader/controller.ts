/* Shapes in one reader tab: the toolbar button, the palette, and a drawing
 * surface over each PDF view while the shape tools are on.
 *
 * The shape tools behave as one of the reader's own tools: switching them on
 * puts the reader's tool back to the pointer, and picking any of the reader's
 * tools (highlight, ink…) switches them off again.
 */
import { Shape } from "src/geometry/shapes";
import { commitShape } from "./commit";
import { Overlay } from "./overlay";
import { Palette } from "./palette";
import { PdfView } from "./pdf_view";
import { loadSettings, saveSettings, Settings } from "./settings";

const BUTTON_CLASS = "zotero-shapes-button";

const BUTTON_ICON = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor"
	stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
	<path d="M3 17l6-6"/><path d="M9 15.5V11H4.5"/><rect x="11" y="3" width="6.5" height="6.5" rx=".5"/>
	<circle cx="6" cy="6" r="3"/></svg>`;

export class ShapesController {
	private settings: Settings;
	private active = false;
	private overlays = new Map<any, Overlay>();
	private palette: Palette | null = null;
	private teardown: Array<() => void> = [];
	private viewTimer = 0;
	private keyTargets = new Set<EventTarget>();

	constructor(private win: any, private reader: any) {
		this.settings = loadSettings(win);
		this.watchReaderState();
		this.ensureButton();
		// The toolbar is React's; if it is ever drawn afresh, put the button back.
		const observer = new win.MutationObserver(() => this.ensureButton());
		observer.observe(win.document.body, { childList: true, subtree: true });
		this.teardown.push(() => observer.disconnect());
		this.listenForKeys(win);
	}

	destroy() {
		this.deactivate();
		for (const fn of this.teardown.splice(0)) fn();
		this.win.document.querySelectorAll(`.${BUTTON_CLASS}`).forEach((b: Element) => b.closest(".section")?.remove() ?? b.remove());
	}

	get isActive() {
		return this.active;
	}

	toggle() {
		if (this.active) this.deactivate();
		else this.activate();
	}

	activate() {
		if (this.active || this.reader._state?.readOnly || !this.pdfViews().length) return;
		this.active = true;
		// Another tab may have changed them since.
		this.settings = loadSettings(this.win);
		this.reader.setTool?.({ type: "pointer" });
		this.reader.setSelectedAnnotations?.([]);
		this.palette = new Palette(
			this.win.document,
			this.settings,
			(settings) => this.update(settings),
			() => this.deactivate(),
		);
		this.syncViews();
		// A split opened or closed, or a view reloaded, while drawing.
		this.viewTimer = this.win.setInterval(() => this.syncViews(), 1000);
		this.paintButton();
	}

	deactivate() {
		if (!this.active) return;
		this.active = false;
		this.win.clearInterval(this.viewTimer);
		for (const overlay of this.overlays.values()) overlay.destroy();
		this.overlays.clear();
		this.palette?.destroy();
		this.palette = null;
		this.paintButton();
	}

	private update(settings: Settings) {
		const toolChanged = settings.tool !== this.settings.tool;
		this.settings = settings;
		saveSettings(this.win, settings);
		for (const overlay of this.overlays.values()) {
			if (toolChanged) overlay.drawing.setTool(settings.tool);
			overlay.render();
		}
	}

	private commit(view: PdfView, pageIndex: number, shape: Shape) {
		try {
			commitShape(this.reader, view, pageIndex, shape, this.settings.style);
		} catch (e) {
			console.error("zotero-shapes: could not save the shape", e);
		}
	}

	/** The reader's PDF views, primary and (in a split) secondary. */
	private pdfViews(): any[] {
		return [this.reader._primaryView, this.reader._secondaryView].filter(
			(view) => view?._iframeWindow?.PDFViewerApplication && typeof view.pointerEventToPosition === "function",
		);
	}

	private syncViews() {
		if (!this.active) return;
		const views = this.pdfViews();
		for (const [view, overlay] of this.overlays) {
			if (!views.includes(view) || !overlay.attached) {
				overlay.destroy();
				this.overlays.delete(view);
			}
		}
		for (const view of views) {
			if (this.overlays.has(view)) continue;
			const pdf = new PdfView(view);
			if (!pdf.ready || !pdf.doc.body) continue;
			this.overlays.set(view, new Overlay(pdf, {
				style: () => this.settings.style,
				tool: () => this.settings.tool,
				commit: (v, pageIndex, shape) => this.commit(v, pageIndex, shape),
			}));
			this.listenForKeys(pdf.win);
		}
		this.palette?.place();
	}

	/* Enter, Escape and Backspace finish, drop and undo points. Keys arrive
	 * wherever focus is: the view a shape is being drawn in, or the reader
	 * around it after a click on the palette. */
	private listenForKeys(target: any) {
		if (this.keyTargets.has(target)) return;
		this.keyTargets.add(target);
		const onKey = (event: KeyboardEvent) => {
			if (!this.active || event.defaultPrevented) return;
			for (const overlay of this.overlays.values()) {
				if (overlay.drawing.busy && overlay.key(event)) {
					event.preventDefault();
					event.stopPropagation();
					return;
				}
			}
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				this.deactivate();
			}
		};
		target.addEventListener("keydown", onKey, true);
		this.teardown.push(() => {
			target.removeEventListener("keydown", onKey, true);
			this.keyTargets.delete(target);
		});
	}

	/* Picking one of the reader's own tools ends shape drawing, as does the
	 * file turning read-only. Both are changes to the reader's state, which
	 * goes through _updateState; its toolbar calls a setTool bound before this
	 * plugin was around, so wrapping setTool itself would miss those. */
	private watchReaderState() {
		const reader = this.reader;
		const original = reader._updateState;
		if (typeof original !== "function") return;
		const controller = this;
		const wrapper = function (this: any, ...args: any[]) {
			const result = original.apply(this, args);
			const state = reader._state;
			if (controller.active && (state?.readOnly || (state?.tool?.type && state.tool.type !== "pointer"))) {
				controller.deactivate();
			}
			return result;
		};
		reader._updateState = wrapper;
		this.teardown.push(() => {
			// Unless something has wrapped it since: then leave the chain alone.
			if (reader._updateState !== wrapper) return;
			if (original === Object.getPrototypeOf(reader)._updateState) delete reader._updateState;
			else reader._updateState = original;
		});
	}

	private ensureButton() {
		const doc = this.win.document;
		if (doc.querySelector(`.${BUTTON_CLASS}`)) return;
		const host = doc.querySelector(".toolbar .custom-sections");
		if (!host) return;
		const section = doc.createElement("div");
		section.className = "section";
		const button = doc.createElement("button");
		button.className = `toolbar-button ${BUTTON_CLASS}`;
		button.title = "Shapes";
		button.setAttribute("aria-label", "Shapes");
		button.innerHTML = BUTTON_ICON;
		button.addEventListener("click", () => this.toggle());
		section.append(button);
		host.prepend(section);
		this.paintButton();
	}

	private paintButton() {
		const button = this.win.document.querySelector(`.${BUTTON_CLASS}`);
		if (!button) return;
		button.classList.toggle("active", this.active);
		button.setAttribute("aria-pressed", String(this.active));
	}
}
