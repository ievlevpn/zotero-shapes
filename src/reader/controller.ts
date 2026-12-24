/* Shapes in one reader tab: the toolbar button, the studio palette, the
 * drawing surface over each PDF view, and persistent Add Text defaults.
 *
 * The shape tools behave as one of the reader's own tools: switching them on
 * puts the reader's tool back to the pointer, and picking any of the reader's
 * tools (highlight, ink, text…) switches them off again.
 *
 * Add Text defaults apply to every PDF tab on open — even when the Shapes
 * palette is closed — so Zotero's Add Text tool starts at your preferred
 * color & font size (default: Black, 6.0 pt).
 */
import { Dash, Shape, ShapeKind } from "src/geometry/shapes";
import { commitShape } from "./commit";
import { Overlay } from "./overlay";
import { Palette } from "./palette";
import { PdfView } from "./pdf_view";
import { cleanSettings, loadSettings, saveSettings, Settings, WIDTHS } from "./settings";
import { applyTextDefaults, captureTextToolChange } from "./text_defaults";

const BUTTON_CLASS = "zotero-shapes-button";

const BUTTON_ICON = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor"
	stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
	<rect x="2.75" y="8.25" width="9" height="9" rx="1.8"/>
	<path d="M7.53 8.25a4.75 4.75 0 1 1 4.22 4.22"/></svg>`;

const TOOL_KEYS: Record<string, ShapeKind> = {
	l: "line",
	"1": "line",
	a: "arrow",
	"2": "arrow",
	p: "polyline",
	"3": "polyline",
	c: "curve",
	"4": "curve",
	r: "rect",
	"5": "rect",
	e: "ellipse",
	"6": "ellipse",
};

const DASH_ORDER: Dash[] = ["solid", "dashed", "dotted"];
const WIDTH_STEPS = [0, ...WIDTHS];

export class ShapesController {
	private settings: Settings;
	private lastFill: string | null = null;
	private active = false;
	private overlays = new Map<any, Overlay>();
	private palette: Palette | null = null;
	private teardown: Array<() => void> = [];
	private viewTimer = 0;
	private keyTargets = new Set<EventTarget>();

	constructor(private win: any, private reader: any) {
		this.settings = loadSettings(win);
		this.lastFill = this.settings.style.fill;
		// Apply Add Text defaults right away on every PDF tab.
		applyTextDefaults(this.reader, this.settings.text);
		this.watchReaderState();
		this.ensureButton();
		// The toolbar is React's; if it is ever drawn afresh, put the button back.
		const observer = new win.MutationObserver(() => {
			this.ensureButton();
			this.attachExistingViewKeyListeners();
		});
		observer.observe(win.document.body, { childList: true, subtree: true });
		this.teardown.push(() => observer.disconnect());
		this.listenForKeys(win);
		this.attachExistingViewKeyListeners();
	}

	destroy() {
		this.deactivate();
		for (const fn of this.teardown.splice(0)) fn();
		this.win.document.querySelectorAll(`.${BUTTON_CLASS}`).forEach((b: Element) => b.closest(".section")?.remove() ?? b.remove());
	}

	get isActive() {
		return this.active;
	}

	/** Called by bootstrap.js when another open tab saves updated settings. */
	onSettingsSync(json: string) {
		let next: Settings;
		try {
			next = cleanSettings(JSON.parse(json));
		} catch {
			return;
		}
		const prevText = this.settings.text;
		const toolChanged = next.tool !== this.settings.tool;
		this.settings = next;
		if (next.style.fill) this.lastFill = next.style.fill;
		if (
			next.text.mode !== prevText.mode ||
			next.text.color !== prevText.color ||
			next.text.size !== prevText.size
		) {
			applyTextDefaults(this.reader, next.text);
		}
		this.palette?.sync(next);
		for (const overlay of this.overlays.values()) {
			if (toolChanged) overlay.drawing.setTool(next.tool);
			overlay.render();
		}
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
		if (this.settings.style.fill) this.lastFill = this.settings.style.fill;
		this.reader.setTool?.({ type: "pointer" });
		this.reader.setSelectedAnnotations?.([]);
		this.palette = new Palette(this.win.document, this.settings, {
			onChange: (settings) => this.update(settings),
			onClose: () => this.deactivate(),
			onUndo: () => this.undo(),
			onUseTextTool: () => this.switchToTextTool(),
		});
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
		// Hand focus back to the reader view so Zotero's own keys keep working.
		try {
			this.reader._lastView?.focus?.();
		} catch { /* ignore */ }
	}

	private switchToTextTool() {
		applyTextDefaults(this.reader, this.settings.text);
		this.deactivate();
		this.reader.setTool?.({ type: "text" });
	}

	private undo() {
		if (typeof this.reader.undo === "function") this.reader.undo();
		else this.reader._annotationManager?.undo?.();
	}

	private redo() {
		if (typeof this.reader.redo === "function") this.reader.redo();
		else this.reader._annotationManager?.redo?.();
	}

	private update(settings: Settings) {
		const toolChanged = settings.tool !== this.settings.tool;
		const textChanged =
			settings.text.mode !== this.settings.text.mode ||
			settings.text.color !== this.settings.text.color ||
			settings.text.size !== this.settings.text.size;
		this.settings = settings;
		if (settings.style.fill) this.lastFill = settings.style.fill;
		saveSettings(this.win, settings);
		if (textChanged) applyTextDefaults(this.reader, settings.text);
		this.palette?.sync(settings);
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
		if (!this.settings.pinned) this.deactivate();
	}

	/** The reader's PDF views, primary and (in a split) secondary. */
	private pdfViews(): any[] {
		return [this.reader._primaryView, this.reader._secondaryView].filter(
			(view) => view?._iframeWindow?.PDFViewerApplication && typeof view.pointerEventToPosition === "function",
		);
	}

	private attachExistingViewKeyListeners() {
		for (const view of this.pdfViews()) {
			if (view._iframeWindow) this.listenForKeys(view._iframeWindow);
		}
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
				onPlacingChange: (placing) => this.palette?.setPlacing(placing),
			}));
			this.listenForKeys(pdf.win);
		}
		this.palette?.place();
	}

	/* Option+D / Alt+D toggles Shapes globally. When Shapes is active:
	 * - Enter/Backspace/Escape control an in-progress shape;
	 * - Escape closes an open popover, then exits Shapes;
	 * - ⌘Z / Ctrl+Z undoes, ⌘⇧Z / Ctrl+Y redoes;
	 * - L/A/P/C/R/E (or 1-6) pick tools, [ / ] adjust width, D cycles dash,
	 *   F toggles fill, G toggles rounded corners, Q toggles pin. */
	private listenForKeys(target: any) {
		if (this.keyTargets.has(target)) return;
		this.keyTargets.add(target);
		const onKey = (event: KeyboardEvent) => {
			if (event.defaultPrevented || isTextInput(event.target)) return;

			// Global toggle: Option+D / Alt+D
			if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === "KeyD") {
				event.preventDefault();
				event.stopPropagation();
				this.toggle();
				return;
			}

			if (!this.active) return;

			// 1. In-progress shape gets first dibs on Escape, Enter, Backspace/Delete.
			for (const overlay of this.overlays.values()) {
				if (overlay.drawing.busy && overlay.key(event)) {
					event.preventDefault();
					event.stopPropagation();
					return;
				}
			}

			// 2. Escape closes an open popover first, then exits Shapes mode.
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				if (!this.palette?.closePopovers()) this.deactivate();
				return;
			}

			// 3. Undo / Redo right inside Shapes mode.
			const primaryMod = event.metaKey || event.ctrlKey;
			if (primaryMod && !event.altKey) {
				const k = event.key.toLowerCase();
				if (k === "z") {
					event.preventDefault();
					event.stopPropagation();
					if (event.shiftKey) this.redo();
					else this.undo();
					return;
				}
				if (k === "y" && !event.shiftKey) {
					event.preventDefault();
					event.stopPropagation();
					this.redo();
					return;
				}
				return;
			}

			if (event.altKey || event.ctrlKey || event.metaKey) return;

			// 4. Single-key studio shortcuts while Shapes is active.
			const key = event.key.toLowerCase();
			if (key in TOOL_KEYS) {
				event.preventDefault();
				event.stopPropagation();
				this.palette?.closePopovers();
				this.update({ ...this.settings, tool: TOOL_KEYS[key] });
				return;
			}
			if (key === "[" || key === "]") {
				event.preventDefault();
				event.stopPropagation();
				const idx = WIDTH_STEPS.findIndex((w) => w >= this.settings.style.width);
				const cur = idx === -1 ? WIDTH_STEPS.length - 1 : idx;
				const next = WIDTH_STEPS[Math.max(0, Math.min(WIDTH_STEPS.length - 1, cur + (key === "]" ? 1 : -1)))];
				this.update({ ...this.settings, style: { ...this.settings.style, width: next } });
				return;
			}
			if (key === "d") {
				event.preventDefault();
				event.stopPropagation();
				const next = DASH_ORDER[(DASH_ORDER.indexOf(this.settings.style.dash) + 1) % DASH_ORDER.length];
				this.update({ ...this.settings, style: { ...this.settings.style, dash: next } });
				return;
			}
			if (key === "f" && this.settings.tool !== "line" && this.settings.tool !== "arrow") {
				event.preventDefault();
				event.stopPropagation();
				const fill = this.settings.style.fill ? null : (this.lastFill ?? this.settings.style.color);
				this.update({ ...this.settings, style: { ...this.settings.style, fill } });
				return;
			}
			if (key === "g" && this.settings.tool === "rect") {
				event.preventDefault();
				event.stopPropagation();
				this.update({ ...this.settings, style: { ...this.settings.style, rounded: !this.settings.style.rounded } });
				return;
			}
			if (key === "q") {
				event.preventDefault();
				event.stopPropagation();
				this.update({ ...this.settings, pinned: !this.settings.pinned });
			}
		};
		target.addEventListener("keydown", onKey, true);
		this.teardown.push(() => {
			target.removeEventListener("keydown", onKey, true);
			this.keyTargets.delete(target);
		});
	}

	/* Picking one of the reader's own tools ends shape drawing, as does the
	 * file turning read-only. Also observes Add Text color/size changes when
	 * text defaults are in "remember" mode. */
	private watchReaderState() {
		const reader = this.reader;
		const original = reader._updateState;
		if (typeof original !== "function") return;
		const controller = this;
		let syncingText = false;
		const wrapper = function (this: any, ...args: any[]) {
			const result = original.apply(this, args);
			const state = reader._state;
			if (controller.active && (state?.readOnly || (state?.tool?.type && state.tool.type !== "pointer"))) {
				controller.deactivate();
			}
			if (!syncingText) {
				const captured = captureTextToolChange(reader, controller.settings.text);
				if (captured) {
					syncingText = true;
					try {
						controller.settings = { ...controller.settings, text: captured };
						saveSettings(controller.win, controller.settings);
						controller.palette?.sync(controller.settings);
					} finally {
						syncingText = false;
					}
				}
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
		const isMac = /Mac/i.test(this.win.navigator?.platform ?? "");
		const title = isMac ? "Shapes (⌥D)" : "Shapes (Alt+D)";
		button.title = title;
		button.setAttribute("aria-label", title);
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

function isTextInput(target: EventTarget | null): boolean {
	if (!target || typeof (target as any).tagName !== "string") return false;
	const el = target as HTMLElement;
	const tag = el.tagName.toUpperCase();
	return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!el.isContentEditable;
}
