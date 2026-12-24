/* The modern floating studio palette for Shapes + Add Text defaults.
 *
 * Floats as a frosted-glass pill over the PDF (draggable anywhere via its
 * left grip; double-click the grip to re-center). Zero text dropdowns:
 * every tool, color, stroke weight, dash style, arrowhead, corner style,
 * fill, and Add Text default is visual and one or two clicks away.
 */
import { Dash, Heads, ShapeKind } from "src/geometry/shapes";
import { COLORS, Settings, TEXT_SIZES, TextDefaultMode, TOOLS, WIDTHS } from "./settings";

const ID = "zotero-shapes-palette";
const STYLE_ID = "zotero-shapes-palette-style";

type PopoverId = "stroke" | "fill" | "text";

const TOOL_ICONS: Record<ShapeKind, string> = {
	line: `<path d="M4 16 16 4"/>`,
	arrow: `<path d="M4 16 16 4"/><path d="M9.5 4H16v6.5"/>`,
	polyline: `<path d="M3 15 8 6l4 7 5-9"/>`,
	curve: `<path d="M3 14c3-9 6-9 7-4s4 5 7-4"/>`,
	rect: `<rect x="3.5" y="5" width="13" height="10" rx="1"/>`,
	ellipse: `<ellipse cx="10" cy="10" rx="7" ry="5.5"/>`,
};

const TOOL_TITLES: Record<ShapeKind, string> = {
	line: "Line (L) — drag · Shift: 15° steps",
	arrow: "Arrow (A) — drag · Shift: 15° steps",
	polyline: "Polyline (P) — click corners · click start to close · right-click or Enter to end",
	curve: "Curve (C) — smooth curve through points · click start to close · right-click or Enter to end",
	rect: "Rectangle (R) — drag · Shift: square · ⌘/Ctrl: from center",
	ellipse: "Ellipse (E) — drag · Shift: circle · ⌘/Ctrl: from center",
};

const MODE_CAPTIONS: Record<TextDefaultMode, string> = {
	fixed: "Every new PDF tab starts Add Text with this color and size.",
	remember: "Automatically remembers the last Add Text color and size you used.",
	off: "Leaves Zotero's built-in Add Text defaults untouched.",
};

const STYLE = `
#${ID} {
	--zs-accent: var(--accent-blue, #2ea8e5);
	--zs-bg: color-mix(in srgb, var(--material-toolbar, Canvas) 92%, transparent);
	--zs-pop-bg: var(--material-toolbar, Canvas);
	--zs-fg: var(--fill-primary, CanvasText);
	--zs-muted: var(--fill-secondary, color-mix(in srgb, CanvasText 62%, Canvas));
	--zs-border: var(--material-border-quinary, color-mix(in srgb, CanvasText 15%, transparent));
	--zs-hover: var(--fill-quinary, color-mix(in srgb, CanvasText 8%, transparent));
	--zs-active-bg: color-mix(in srgb, var(--zs-accent) 16%, transparent);
	--zs-seg-bg: var(--fill-senary, color-mix(in srgb, CanvasText 7%, transparent));

	position: fixed;
	z-index: 100000;
	display: flex;
	align-items: center;
	gap: 2px;
	padding: 4px 6px;
	background: var(--zs-bg);
	color: var(--zs-fg);
	border: 1px solid var(--zs-border);
	border-radius: 12px;
	box-shadow: 0 8px 28px rgba(0, 0, 0, 0.16), 0 1px 3px rgba(0, 0, 0, 0.08);
	backdrop-filter: blur(18px) saturate(1.4);
	-webkit-backdrop-filter: blur(18px) saturate(1.4);
	font: 500 12px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
	user-select: none;
	animation: zs-appear 140ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
@keyframes zs-appear {
	from { opacity: 0; transform: translateY(-4px) scale(0.98); }
	to { opacity: 1; transform: translateY(0) scale(1); }
}
#${ID} * { box-sizing: border-box; }

#${ID} .zs-grip {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 16px;
	height: 28px;
	margin-right: 1px;
	border-radius: 6px;
	color: var(--zs-muted);
	opacity: 0.55;
	cursor: grab;
	transition: opacity 120ms ease, background 120ms ease;
}
#${ID} .zs-grip:hover { opacity: 1; background: var(--zs-hover); }
#${ID}.zs-dragging .zs-grip { cursor: grabbing; opacity: 1; }

#${ID} button {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	border: none;
	background: none;
	color: inherit;
	font: inherit;
	cursor: pointer;
	padding: 0;
	transition: background 110ms ease, color 110ms ease, box-shadow 110ms ease, opacity 110ms ease;
}
#${ID} button:disabled { opacity: 0.36; cursor: default; pointer-events: none; }

#${ID} .zs-icon-btn {
	width: 28px;
	height: 28px;
	border-radius: 8px;
}
#${ID} .zs-icon-btn:hover { background: var(--zs-hover); }
#${ID} .zs-icon-btn[aria-pressed=true] {
	background: var(--zs-active-bg);
	color: var(--zs-accent);
}
#${ID} .zs-icon-btn svg {
	width: 17px;
	height: 17px;
	fill: none;
	stroke: currentColor;
	stroke-width: 1.7;
	stroke-linecap: round;
	stroke-linejoin: round;
}

#${ID} .zs-sep {
	width: 1px;
	height: 18px;
	margin: 0 4px;
	background: var(--zs-border);
	flex-shrink: 0;
}

#${ID} .zs-pop-anchor {
	position: relative;
	display: inline-flex;
	align-items: center;
}

#${ID} .zs-pill-btn {
	height: 28px;
	padding: 0 7px;
	gap: 5px;
	border-radius: 8px;
	white-space: nowrap;
}
#${ID} .zs-pill-btn:hover { background: var(--zs-hover); }
#${ID} .zs-pill-btn[aria-expanded=true] { background: var(--zs-active-bg); }

#${ID} .zs-dot {
	width: 13px;
	height: 13px;
	border-radius: 50%;
	flex-shrink: 0;
	box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.14);
}
#${ID} .zs-dot.zs-dot-none {
	background: linear-gradient(135deg, transparent 44%, #e5534b 44%, #e5534b 56%, transparent 56%) !important;
	box-shadow: inset 0 0 0 1.2px var(--zs-muted);
}
#${ID} .zs-dot-sm {
	width: 9px;
	height: 9px;
	border-radius: 50%;
	flex-shrink: 0;
	box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.35), 0 0 0 1px color-mix(in srgb, var(--zs-fg) 22%, transparent);
}

#${ID} .zs-fill-chip {
	width: 15px;
	height: 15px;
	border-radius: 4.5px;
	flex-shrink: 0;
	box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.38);
}
#${ID} .zs-fill-chip.zs-empty {
	background: linear-gradient(135deg, transparent 44%, color-mix(in srgb, var(--zs-fg) 42%, transparent) 44%, color-mix(in srgb, var(--zs-fg) 42%, transparent) 56%, transparent 56%) !important;
}

#${ID} .zs-meta {
	font-size: 11px;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
	color: var(--zs-muted);
}
#${ID} .zs-text-glyph {
	font-size: 12px;
	font-weight: 700;
	letter-spacing: -0.02em;
}

#${ID} .zs-popover {
	display: none;
	position: absolute;
	top: calc(100% + 8px);
	left: 50%;
	transform: translateX(-50%);
	z-index: 100001;
	width: 254px;
	padding: 11px 12px;
	border-radius: 12px;
	background: var(--zs-pop-bg);
	color: var(--zs-fg);
	border: 1px solid var(--zs-border);
	box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22), 0 2px 6px rgba(0, 0, 0, 0.1);
	flex-direction: column;
	gap: 10px;
}
#${ID} .zs-popover[data-open=true] { display: flex; }
#${ID} .zs-popover[data-flip=up] { top: auto; bottom: calc(100% + 8px); }

#${ID} .zs-pop-section {
	display: flex;
	flex-direction: column;
	gap: 6px;
}
#${ID} .zs-pop-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
}
#${ID} .zs-pop-label {
	font-size: 10.5px;
	font-weight: 600;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: var(--zs-muted);
}
#${ID} .zs-pop-caption {
	font-size: 11px;
	line-height: 1.35;
	color: var(--zs-muted);
	margin: -2px 0 0;
}

#${ID} .zs-swatches {
	display: grid;
	grid-template-columns: repeat(9, 1fr);
	gap: 4px;
	align-items: center;
}
#${ID} .zs-swatch {
	width: 20px;
	height: 20px;
	border-radius: 50%;
	margin: 0 auto;
	box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.34);
}
#${ID} .zs-swatch:hover { transform: scale(1.12); }
#${ID} .zs-swatch[aria-pressed=true] {
	box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.25), 0 0 0 2px var(--zs-pop-bg), 0 0 0 3.7px var(--zs-accent);
}

#${ID} .zs-widths {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 4px;
}
#${ID} .zs-chip {
	height: 26px;
	padding: 0 6px;
	border-radius: 7px;
	background: var(--zs-seg-bg);
	gap: 5px;
	font-size: 11px;
	font-weight: 500;
	font-variant-numeric: tabular-nums;
}
#${ID} .zs-chip:hover { background: var(--zs-hover); }
#${ID} .zs-chip[aria-pressed=true] {
	background: var(--zs-active-bg);
	color: var(--zs-accent);
	font-weight: 600;
	box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--zs-accent) 45%, transparent);
}
#${ID} .zs-width-bar {
	width: 14px;
	border-radius: 999px;
	background: currentColor;
	flex-shrink: 0;
}

#${ID} .zs-sizes {
	display: grid;
	grid-template-columns: repeat(4, 1fr);
	gap: 4px;
}

#${ID} .zs-seg {
	display: grid;
	grid-auto-flow: column;
	grid-auto-columns: 1fr;
	gap: 3px;
	padding: 3px;
	border-radius: 9px;
	background: var(--zs-seg-bg);
}
#${ID} .zs-seg-btn {
	height: 24px;
	border-radius: 6px;
	font-size: 11px;
	gap: 4px;
	color: var(--zs-muted);
}
#${ID} .zs-seg-btn:hover { color: var(--zs-fg); }
#${ID} .zs-seg-btn[aria-pressed=true] {
	background: var(--zs-pop-bg);
	color: var(--zs-fg);
	font-weight: 600;
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
}
#${ID} .zs-seg-btn svg {
	width: 22px;
	height: 14px;
	fill: none;
	stroke: currentColor;
	stroke-width: 1.7;
	stroke-linecap: round;
	stroke-linejoin: round;
}

#${ID} .zs-quick-row {
	display: flex;
	gap: 5px;
}
#${ID} .zs-quick-btn {
	flex: 1;
	height: 26px;
	padding: 0 8px;
	border-radius: 7px;
	background: var(--zs-seg-bg);
	font-size: 11px;
	font-weight: 500;
}
#${ID} .zs-quick-btn:hover { background: var(--zs-hover); }
#${ID} .zs-quick-btn[aria-pressed=true] {
	background: var(--zs-active-bg);
	color: var(--zs-accent);
	font-weight: 600;
}

#${ID} .zs-cta-btn {
	height: 28px;
	width: 100%;
	border-radius: 8px;
	background: var(--zs-active-bg);
	color: var(--zs-accent);
	font-size: 11.5px;
	font-weight: 600;
	gap: 6px;
}
#${ID} .zs-cta-btn:hover {
	background: color-mix(in srgb, var(--zs-accent) 24%, transparent);
}

#${ID} .zs-hint {
	position: absolute;
	top: calc(100% + 6px);
	left: 50%;
	transform: translateX(-50%);
	padding: 3px 10px;
	border-radius: 999px;
	background: rgba(20, 22, 28, 0.82);
	color: #f4f6fa;
	font-size: 11px;
	font-weight: 500;
	white-space: nowrap;
	pointer-events: none;
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
	backdrop-filter: blur(10px);
}
`;

export interface PaletteActions {
	onChange: (settings: Settings) => void;
	onClose: () => void;
	onUndo: () => void;
	onUseTextTool: () => void;
}

export class Palette {
	private el: HTMLDivElement;
	private popovers = new Map<PopoverId, { btn: HTMLButtonElement; panel: HTMLDivElement }>();
	private hintEl: HTMLDivElement;
	private openPopover: PopoverId | null = null;
	private draggedPos: { left: number; top: number } | null = null;
	private strokeDot!: HTMLSpanElement;
	private strokeMeta!: HTMLSpanElement;
	private fillBtn!: HTMLButtonElement;
	private fillChip!: HTMLSpanElement;
	private pinBtn!: HTMLButtonElement;
	private textDot!: HTMLSpanElement;
	private textMeta!: HTMLSpanElement;
	private textCaption!: HTMLParagraphElement;
	private headsSection!: HTMLDivElement;
	private cornersSection!: HTMLDivElement;
	private strokeDashSection!: HTMLDivElement;
	private textConfigSections: HTMLElement[] = [];

	private onDocClick = (ev: Event) => {
		if (!this.el.contains(ev.target as Node)) this.closePopovers();
	};

	constructor(
		private doc: Document,
		private settings: Settings,
		private actions: PaletteActions,
	) {
		if (!doc.getElementById(STYLE_ID)) {
			const style = doc.createElement("style");
			style.id = STYLE_ID;
			style.textContent = STYLE;
			(doc.head ?? doc.documentElement).append(style);
		}
		this.el = doc.createElement("div");
		this.el.id = ID;
		this.el.setAttribute("role", "toolbar");
		this.el.setAttribute("aria-label", "Shapes");

		this.hintEl = doc.createElement("div");
		this.hintEl.className = "zs-hint";
		this.hintEl.textContent = "Click start to close · Right-click or Enter to finish · ⌫ undo";
		this.hintEl.style.display = "none";

		this.build();
		this.el.append(this.hintEl);
		doc.body.append(this.el);
		doc.addEventListener("click", this.onDocClick, true);
		this.place();
	}

	destroy() {
		this.doc.removeEventListener("click", this.onDocClick, true);
		this.el.remove();
		this.doc.getElementById(STYLE_ID)?.remove();
	}

	/** Update UI after external settings change (shortcut or cross-tab sync). */
	sync(settings: Settings) {
		this.settings = settings;
		this.paint();
	}

	/** Show/hide the placing hint chip beneath the pill. */
	setPlacing(placing: boolean) {
		this.hintEl.style.display = placing ? "block" : "none";
	}

	/** Close any open popover; returns true if one was open. */
	closePopovers(): boolean {
		const hadOpen = this.openPopover !== null;
		this.openPopover = null;
		for (const { btn, panel } of this.popovers.values()) {
			panel.dataset.open = "false";
			btn.setAttribute("aria-expanded", "false");
		}
		return hadOpen;
	}

	/** Under the reader's toolbar, centred over the pages (or at dragged spot). */
	place() {
		const win = this.doc.defaultView;
		const vw = win?.innerWidth ?? 800;
		const vh = win?.innerHeight ?? 600;
		const width = this.el.offsetWidth || 440;
		const height = this.el.offsetHeight || 38;
		if (this.draggedPos) {
			const left = Math.max(8, Math.min(vw - width - 8, this.draggedPos.left));
			const top = Math.max(8, Math.min(vh - height - 8, this.draggedPos.top));
			this.el.style.left = `${left}px`;
			this.el.style.top = `${top}px`;
			return;
		}
		const toolbar = this.doc.querySelector(".toolbar")?.getBoundingClientRect();
		const pages = this.doc.querySelector(".split-view")?.getBoundingClientRect();
		const center = pages ? pages.left + pages.width / 2 : vw / 2;
		const left = Math.max(8, Math.min(vw - width - 8, center - width / 2));
		this.el.style.top = `${(toolbar?.bottom ?? 40) + 8}px`;
		this.el.style.left = `${left}px`;
	}

	private set(change: (settings: Settings) => void) {
		const next: Settings = {
			tool: this.settings.tool,
			style: { ...this.settings.style },
			pinned: this.settings.pinned,
			text: { ...this.settings.text },
		};
		change(next);
		this.settings = next;
		this.paint();
		this.actions.onChange(next);
	}

	private togglePopover(id: PopoverId) {
		const target = this.popovers.get(id);
		if (!target) return;
		const opening = this.openPopover !== id;
		this.closePopovers();
		if (!opening) return;
		this.openPopover = id;
		target.panel.dataset.open = "true";
		target.btn.setAttribute("aria-expanded", "true");
		// Flip upward if near the bottom of the viewport.
		const rect = this.el.getBoundingClientRect();
		const vh = this.doc.defaultView?.innerHeight ?? 600;
		target.panel.dataset.flip = vh - rect.bottom < 300 ? "up" : "down";
	}

	private build() {
		const doc = this.doc;
		const sep = () => {
			const s = doc.createElement("div");
			s.className = "zs-sep";
			return s;
		};

		// Drag grip
		const grip = doc.createElement("div");
		grip.className = "zs-grip";
		grip.title = "Drag to move · Double-click to re-center";
		grip.innerHTML = `<svg viewBox="0 0 10 18" width="10" height="16" fill="currentColor">
			<circle cx="3" cy="4" r="1.2"/><circle cx="7" cy="4" r="1.2"/>
			<circle cx="3" cy="9" r="1.2"/><circle cx="7" cy="9" r="1.2"/>
			<circle cx="3" cy="14" r="1.2"/><circle cx="7" cy="14" r="1.2"/></svg>`;
		this.wireDrag(grip);
		this.el.append(grip);

		// 6 shape tools
		for (const tool of TOOLS) {
			const b = this.iconBtn(TOOL_TITLES[tool], TOOL_ICONS[tool], () => {
				this.closePopovers();
				this.set((s) => (s.tool = tool));
			});
			b.dataset.tool = tool;
			this.el.append(b);
		}
		this.el.append(sep());

		// Stroke popover trigger & panel
		this.el.append(this.buildStrokeControl());
		// Fill popover trigger & panel
		this.el.append(this.buildFillControl());
		this.el.append(sep());

		// Pin toggle (stay active vs draw-one-and-exit)
		this.pinBtn = this.iconBtn(
			"Keep tool active (Q) — unpin to exit after one shape",
			`<path d="M12 3.5l4.5 4.5"/><path d="M13 4.5l-3 3H6.5l6 6V10l3-3"/><path d="M9.5 10.5L4 16"/>`,
			() => this.set((s) => (s.pinned = !s.pinned)),
		);
		this.pinBtn.dataset.action = "pin";
		this.el.append(this.pinBtn);

		// Undo button
		const undoBtn = this.iconBtn(
			"Undo last shape (⌘Z / Ctrl+Z)",
			`<path d="M4.5 9h8a4 4 0 1 1 0 8H9"/><path d="M7.5 6 4.5 9l3 3"/>`,
			() => this.actions.onUndo(),
		);
		undoBtn.dataset.action = "undo";
		this.el.append(undoBtn);
		this.el.append(sep());

		// Add Text defaults trigger & panel
		this.el.append(this.buildTextControl());
		this.el.append(sep());

		// Close button
		const close = this.iconBtn("Stop drawing shapes (Esc)", `<path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/>`, () => this.actions.onClose());
		close.dataset.action = "close";
		this.el.append(close);

		this.paint();
	}

	private buildStrokeControl(): HTMLDivElement {
		const doc = this.doc;
		const anchor = doc.createElement("div");
		anchor.className = "zs-pop-anchor";
		anchor.dataset.popover = "stroke";

		const btn = doc.createElement("button");
		btn.type = "button";
		btn.className = "zs-pill-btn";
		btn.title = "Stroke color, width, dash & arrowheads ([ / ] for width, D for dash)";
		btn.setAttribute("aria-label", "Stroke style");
		btn.setAttribute("aria-haspopup", "dialog");
		btn.setAttribute("aria-expanded", "false");

		this.strokeDot = doc.createElement("span");
		this.strokeDot.className = "zs-dot";
		this.strokeMeta = doc.createElement("span");
		this.strokeMeta.className = "zs-meta";
		btn.append(this.strokeDot, this.strokeMeta);

		const panel = doc.createElement("div");
		panel.className = "zs-popover";
		panel.dataset.popoverPanel = "stroke";
		panel.dataset.open = "false";

		// Color swatches
		const colorSec = this.section("Stroke color");
		const swatches = doc.createElement("div");
		swatches.className = "zs-swatches";
		for (const [name, color] of COLORS) {
			const sw = doc.createElement("button");
			sw.type = "button";
			sw.className = "zs-swatch";
			sw.title = name;
			sw.setAttribute("aria-label", name);
			sw.dataset.color = color;
			sw.style.background = color;
			sw.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => (s.style.color = color));
			});
			swatches.append(sw);
		}
		colorSec.append(swatches);
		panel.append(colorSec);

		// Width visual chips
		const widthSec = this.section("Width", "[ / ]");
		const widths = doc.createElement("div");
		widths.className = "zs-widths";
		const widthOpts: Array<[number, string]> = [[0, "None"], ...WIDTHS.map((w): [number, string] => [w, `${w}`])];
		for (const [w, text] of widthOpts) {
			const chip = doc.createElement("button");
			chip.type = "button";
			chip.className = "zs-chip";
			chip.dataset.width = String(w);
			if (w > 0) {
				const bar = doc.createElement("span");
				bar.className = "zs-width-bar";
				bar.style.height = `${Math.max(1.2, Math.min(6, w * 0.9))}px`;
				chip.append(bar);
			}
			const lbl = doc.createElement("span");
			lbl.textContent = text;
			chip.append(lbl);
			chip.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => (s.style.width = w));
			});
			widths.append(chip);
		}
		widthSec.append(widths);
		panel.append(widthSec);

		// Dash visual segmented control
		this.strokeDashSection = this.section("Line style", "D");
		const dashSeg = doc.createElement("div");
		dashSeg.className = "zs-seg";
		const dashOpts: Array<[Dash, string, string]> = [
			["solid", "Solid", `<path d="M2 7h18"/>`],
			["dashed", "Dashed", `<path d="M2 7h4M9 7h4M16 7h4"/>`],
			["dotted", "Dotted", `<path d="M3 7h.1M7 7h.1M11 7h.1M15 7h.1M19 7h.1"/>`],
		];
		for (const [dash, title, svg] of dashOpts) {
			const sb = doc.createElement("button");
			sb.type = "button";
			sb.className = "zs-seg-btn";
			sb.title = title;
			sb.dataset.dash = dash;
			sb.innerHTML = `<svg viewBox="0 0 22 14">${svg}</svg>`;
			sb.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => (s.style.dash = dash));
			});
			dashSeg.append(sb);
		}
		this.strokeDashSection.append(dashSeg);
		panel.append(this.strokeDashSection);

		// Contextual arrowheads (for arrow, polyline, curve)
		this.headsSection = this.section("Arrowheads");
		const headsSeg = doc.createElement("div");
		headsSeg.className = "zs-seg";
		const headOpts: Array<[Heads, string, string]> = [
			["none", "No arrow", `<path d="M3 7h16"/>`],
			["end", "Arrow →", `<path d="M3 7h15"/><path d="M14 3.5L18.5 7 14 10.5"/>`],
			["both", "Double arrow ↔", `<path d="M4 7h14"/><path d="M8 3.5L3.5 7 8 10.5"/><path d="M14 3.5L18.5 7 14 10.5"/>`],
		];
		for (const [heads, title, svg] of headOpts) {
			const sb = doc.createElement("button");
			sb.type = "button";
			sb.className = "zs-seg-btn";
			sb.title = title;
			sb.dataset.heads = heads;
			sb.innerHTML = `<svg viewBox="0 0 22 14">${svg}</svg>`;
			sb.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => (s.style.heads = heads));
			});
			headsSeg.append(sb);
		}
		this.headsSection.append(headsSeg);
		panel.append(this.headsSection);

		// Contextual corners (for rect)
		this.cornersSection = this.section("Corners", "G");
		const cornersSeg = doc.createElement("div");
		cornersSeg.className = "zs-seg";
		for (const [rounded, label, svg] of [
			[false, "Sharp", `<rect x="4" y="2.5" width="14" height="9" rx="0"/>`],
			[true, "Rounded", `<rect x="4" y="2.5" width="14" height="9" rx="3"/>`],
		] as Array<[boolean, string, string]>) {
			const sb = doc.createElement("button");
			sb.type = "button";
			sb.className = "zs-seg-btn";
			sb.dataset.rounded = String(rounded);
			sb.innerHTML = `<svg viewBox="0 0 22 14">${svg}</svg><span>${label}</span>`;
			sb.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => (s.style.rounded = rounded));
			});
			cornersSeg.append(sb);
		}
		this.cornersSection.append(cornersSeg);
		panel.append(this.cornersSection);

		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			this.togglePopover("stroke");
		});
		this.popovers.set("stroke", { btn, panel });
		anchor.append(btn, panel);
		return anchor;
	}

	private buildFillControl(): HTMLDivElement {
		const doc = this.doc;
		const anchor = doc.createElement("div");
		anchor.className = "zs-pop-anchor";
		anchor.dataset.popover = "fill";

		const btn = doc.createElement("button");
		btn.type = "button";
		btn.className = "zs-pill-btn";
		btn.title = "Fill color, for closed shapes (F to toggle)";
		btn.setAttribute("aria-label", "Fill color");
		btn.setAttribute("aria-haspopup", "dialog");
		btn.setAttribute("aria-expanded", "false");

		this.fillChip = doc.createElement("span");
		this.fillChip.className = "zs-fill-chip";
		btn.append(this.fillChip);
		this.fillBtn = btn;

		const panel = doc.createElement("div");
		panel.className = "zs-popover";
		panel.dataset.popoverPanel = "fill";
		panel.dataset.open = "false";

		const sec = this.section("Fill", "F");
		const quick = doc.createElement("div");
		quick.className = "zs-quick-row";

		const noneBtn = doc.createElement("button");
		noneBtn.type = "button";
		noneBtn.className = "zs-quick-btn";
		noneBtn.dataset.fill = "";
		noneBtn.textContent = "No fill";
		noneBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			this.set((s) => (s.style.fill = null));
		});

		const matchBtn = doc.createElement("button");
		matchBtn.type = "button";
		matchBtn.className = "zs-quick-btn";
		matchBtn.dataset.fillMatch = "true";
		matchBtn.textContent = "Match stroke";
		matchBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			this.set((s) => (s.style.fill = s.style.color));
		});
		quick.append(noneBtn, matchBtn);
		sec.append(quick);

		const swatches = doc.createElement("div");
		swatches.className = "zs-swatches";
		for (const [name, color] of COLORS) {
			const sw = doc.createElement("button");
			sw.type = "button";
			sw.className = "zs-swatch";
			sw.title = `Fill: ${name}`;
			sw.setAttribute("aria-label", `Fill: ${name}`);
			sw.dataset.fill = color;
			sw.style.background = color;
			sw.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => (s.style.fill = color));
			});
			swatches.append(sw);
		}
		sec.append(swatches);
		panel.append(sec);

		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			if (btn.disabled) return;
			this.togglePopover("fill");
		});
		this.popovers.set("fill", { btn, panel });
		anchor.append(btn, panel);
		return anchor;
	}

	private buildTextControl(): HTMLDivElement {
		const doc = this.doc;
		const anchor = doc.createElement("div");
		anchor.className = "zs-pop-anchor";
		anchor.dataset.popover = "text";

		const btn = doc.createElement("button");
		btn.type = "button";
		btn.className = "zs-pill-btn";
		btn.title = "Default color & font size for Zotero's Add Text tool";
		btn.setAttribute("aria-label", "Add Text defaults");
		btn.setAttribute("aria-haspopup", "dialog");
		btn.setAttribute("aria-expanded", "false");

		const glyph = doc.createElement("span");
		glyph.className = "zs-text-glyph";
		glyph.textContent = "Aa";
		this.textDot = doc.createElement("span");
		this.textDot.className = "zs-dot-sm";
		this.textMeta = doc.createElement("span");
		this.textMeta.className = "zs-meta";
		btn.append(glyph, this.textDot, this.textMeta);

		const panel = doc.createElement("div");
		panel.className = "zs-popover";
		panel.dataset.popoverPanel = "text";
		panel.dataset.open = "false";

		// Mode selector
		const modeSec = this.section("Add Text default");
		const seg = doc.createElement("div");
		seg.className = "zs-seg";
		for (const [mode, label] of [
			["fixed", "Fixed"],
			["remember", "Last used"],
			["off", "Off"],
		] as Array<[TextDefaultMode, string]>) {
			const sb = doc.createElement("button");
			sb.type = "button";
			sb.className = "zs-seg-btn";
			sb.dataset.textMode = mode;
			sb.textContent = label;
			sb.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => (s.text.mode = mode));
			});
			seg.append(sb);
		}
		this.textCaption = doc.createElement("p");
		this.textCaption.className = "zs-pop-caption";
		modeSec.append(seg, this.textCaption);
		panel.append(modeSec);

		// Text color swatches
		const colorSec = this.section("Text color");
		const swatches = doc.createElement("div");
		swatches.className = "zs-swatches";
		for (const [name, color] of COLORS) {
			const sw = doc.createElement("button");
			sw.type = "button";
			sw.className = "zs-swatch";
			sw.title = name;
			sw.setAttribute("aria-label", `Text color: ${name}`);
			sw.dataset.textColor = color;
			sw.style.background = color;
			sw.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => {
					s.text.color = color;
					if (s.text.mode === "off") s.text.mode = "fixed";
				});
			});
			swatches.append(sw);
		}
		colorSec.append(swatches);
		panel.append(colorSec);
		this.textConfigSections.push(colorSec);

		// Font size chips
		const sizeSec = this.section("Font size (pt)");
		const sizes = doc.createElement("div");
		sizes.className = "zs-sizes";
		for (const size of TEXT_SIZES) {
			const chip = doc.createElement("button");
			chip.type = "button";
			chip.className = "zs-chip";
			chip.dataset.textSize = String(size);
			chip.textContent = String(size);
			chip.addEventListener("click", (e) => {
				e.stopPropagation();
				this.set((s) => {
					s.text.size = size;
					if (s.text.mode === "off") s.text.mode = "fixed";
				});
			});
			sizes.append(chip);
		}
		sizeSec.append(sizes);
		panel.append(sizeSec);
		this.textConfigSections.push(sizeSec);

		// Switch directly to Add Text tool
		const useBtn = doc.createElement("button");
		useBtn.type = "button";
		useBtn.className = "zs-cta-btn";
		useBtn.dataset.action = "use-text";
		useBtn.textContent = "Switch to Add Text";
		useBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			this.closePopovers();
			this.actions.onUseTextTool();
		});
		panel.append(useBtn);

		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			this.togglePopover("text");
		});
		this.popovers.set("text", { btn, panel });
		anchor.append(btn, panel);
		return anchor;
	}

	private section(title: string, shortcut?: string): HTMLDivElement {
		const doc = this.doc;
		const sec = doc.createElement("div");
		sec.className = "zs-pop-section";
		const header = doc.createElement("div");
		header.className = "zs-pop-header";
		const lbl = doc.createElement("span");
		lbl.className = "zs-pop-label";
		lbl.textContent = title;
		header.append(lbl);
		if (shortcut) {
			const sc = doc.createElement("span");
			sc.className = "zs-meta";
			sc.textContent = shortcut;
			header.append(sc);
		}
		sec.append(header);
		return sec;
	}

	private iconBtn(title: string, svgBody: string, onClick: () => void): HTMLButtonElement {
		const b = this.doc.createElement("button");
		b.type = "button";
		b.className = "zs-icon-btn";
		b.title = title;
		b.setAttribute("aria-label", title);
		b.innerHTML = `<svg viewBox="0 0 20 20">${svgBody}</svg>`;
		b.addEventListener("click", onClick);
		return b;
	}

	private wireDrag(grip: HTMLDivElement) {
		let startX = 0;
		let startY = 0;
		let origLeft = 0;
		let origTop = 0;
		let dragging = false;

		const onMove = (ev: PointerEvent) => {
			if (!dragging) return;
			this.draggedPos = {
				left: origLeft + (ev.clientX - startX),
				top: origTop + (ev.clientY - startY),
			};
			this.place();
		};
		const onUp = () => {
			if (!dragging) return;
			dragging = false;
			this.el.classList.remove("zs-dragging");
			this.doc.removeEventListener("pointermove", onMove, true);
			this.doc.removeEventListener("pointerup", onUp, true);
		};

		grip.addEventListener("pointerdown", (ev: PointerEvent) => {
			if (ev.button !== 0) return;
			ev.preventDefault();
			ev.stopPropagation();
			this.closePopovers();
			const rect = this.el.getBoundingClientRect();
			startX = ev.clientX;
			startY = ev.clientY;
			origLeft = rect.left;
			origTop = rect.top;
			dragging = true;
			this.el.classList.add("zs-dragging");
			this.doc.addEventListener("pointermove", onMove, true);
			this.doc.addEventListener("pointerup", onUp, true);
		});
		grip.addEventListener("dblclick", (ev) => {
			ev.stopPropagation();
			this.draggedPos = null;
			this.place();
		});
	}

	/** Show the current settings everywhere on the pill and inside its popovers. */
	private paint() {
		const { tool, style, pinned, text } = this.settings;

		for (const b of Array.from(this.el.querySelectorAll<HTMLElement>("[data-tool]"))) {
			b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
		}

		// Stroke pill summary
		const noOutline = style.width === 0;
		this.strokeDot.classList.toggle("zs-dot-none", noOutline);
		this.strokeDot.style.background = noOutline ? "" : style.color;
		this.strokeMeta.textContent = noOutline ? "∅" : `${style.width}`;

		// Stroke popover items
		for (const sw of Array.from(this.el.querySelectorAll<HTMLElement>("[data-color]"))) {
			sw.setAttribute("aria-pressed", String(sw.dataset.color === style.color));
		}
		for (const chip of Array.from(this.el.querySelectorAll<HTMLElement>("[data-width]"))) {
			chip.setAttribute("aria-pressed", String(Number(chip.dataset.width) === style.width));
		}
		for (const sb of Array.from(this.el.querySelectorAll<HTMLElement>("[data-dash]"))) {
			sb.setAttribute("aria-pressed", String(sb.dataset.dash === style.dash));
		}
		this.strokeDashSection.style.opacity = noOutline ? "0.4" : "";
		this.strokeDashSection.style.pointerEvents = noOutline ? "none" : "";

		// Contextual arrowheads section
		const showHeads = !noOutline && (tool === "arrow" || tool === "polyline" || tool === "curve");
		this.headsSection.style.display = showHeads ? "flex" : "none";
		const effectiveHead: Heads = tool === "arrow" ? (style.heads === "both" ? "both" : "end") : style.heads;
		for (const sb of Array.from(this.el.querySelectorAll<HTMLElement>("[data-heads]"))) {
			const val = sb.dataset.heads as Heads;
			// On the dedicated Arrow tool, hide "No arrow" — use Line for plain lines.
			sb.style.display = tool === "arrow" && val === "none" ? "none" : "";
			sb.setAttribute("aria-pressed", String(val === effectiveHead));
		}

		// Contextual rounded corners section
		this.cornersSection.style.display = tool === "rect" ? "flex" : "none";
		for (const sb of Array.from(this.el.querySelectorAll<HTMLElement>("[data-rounded]"))) {
			sb.setAttribute("aria-pressed", String((sb.dataset.rounded === "true") === !!style.rounded));
		}

		// Fill pill & popover
		const fillDisabled = tool === "line" || tool === "arrow";
		this.fillBtn.disabled = fillDisabled;
		if (fillDisabled && this.openPopover === "fill") this.closePopovers();
		this.fillChip.classList.toggle("zs-empty", !style.fill);
		this.fillChip.style.background = style.fill ?? "";
		for (const b of Array.from(this.el.querySelectorAll<HTMLElement>("[data-fill]"))) {
			b.setAttribute("aria-pressed", String((b.dataset.fill || null) === style.fill));
		}
		const matchBtn = this.el.querySelector<HTMLElement>("[data-fill-match]");
		if (matchBtn) matchBtn.setAttribute("aria-pressed", String(style.fill === style.color));

		// Pin button
		this.pinBtn.setAttribute("aria-pressed", String(pinned));

		// Add Text defaults pill & popover
		const textOff = text.mode === "off";
		this.textDot.style.display = textOff ? "none" : "";
		this.textDot.style.background = text.color;
		this.textMeta.textContent = textOff ? "Off" : `${text.size}`;
		this.textCaption.textContent = MODE_CAPTIONS[text.mode];
		for (const sb of Array.from(this.el.querySelectorAll<HTMLElement>("[data-text-mode]"))) {
			sb.setAttribute("aria-pressed", String(sb.dataset.textMode === text.mode));
		}
		for (const sw of Array.from(this.el.querySelectorAll<HTMLElement>("[data-text-color]"))) {
			sw.setAttribute("aria-pressed", String(sw.dataset.textColor === text.color));
		}
		for (const chip of Array.from(this.el.querySelectorAll<HTMLElement>("[data-text-size]"))) {
			chip.setAttribute("aria-pressed", String(Number(chip.dataset.textSize) === text.size));
		}
		for (const sec of this.textConfigSections) {
			sec.style.opacity = textOff ? "0.42" : "";
		}
	}
}
