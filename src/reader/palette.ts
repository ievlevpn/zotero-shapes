/* The tool bar for shapes: which shape, what colour, how wide, dashed or
 * not, arrowheads, fill. It floats just under the reader's toolbar, over the
 * pages, while the shape tools are on. */
import { ShapeKind } from "src/geometry/shapes";
import { COLORS, Settings, TOOLS, WIDTHS } from "./settings";

const ID = "zotero-shapes-palette";
const STYLE_ID = "zotero-shapes-palette-style";

const ICONS: Record<ShapeKind, string> = {
	line: `<path d="M4 16 16 4"/>`,
	polyline: `<path d="M3 15 8 6l4 7 5-9"/>`,
	curve: `<path d="M3 14c3-9 6-9 7-4s4 5 7-4"/>`,
	rect: `<rect x="3.5" y="5" width="13" height="10" rx=".5"/>`,
	ellipse: `<ellipse cx="10" cy="10" rx="7" ry="5.5"/>`,
};

const NAMES: Record<ShapeKind, string> = {
	line: "Line — drag. Shift: 15° steps",
	polyline: "Polyline — click each corner. Click the first to close, double-click or Enter to end",
	curve: "Curve — click points for a smooth curve through them. Click the first to close, double-click or Enter to end",
	rect: "Rectangle — drag. Shift: square",
	ellipse: "Ellipse — drag. Shift: circle",
};

const STYLE = `
#${ID} { position: fixed; z-index: 100000; display: flex; align-items: center; gap: 4px; padding: 4px 6px;
	background: var(--material-toolbar, Canvas); color: var(--fill-primary, CanvasText);
	border: 1px solid var(--fill-quinary, color-mix(in srgb, CanvasText 20%, Canvas)); border-radius: 6px;
	box-shadow: 0 4px 14px rgba(0,0,0,.18); font: 12px system-ui, sans-serif; transform: translateX(-50%); }
#${ID} button { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 24px;
	padding: 0 3px; border: none; border-radius: 4px; background: none; color: inherit; cursor: default; }
#${ID} button:hover { background: var(--fill-quinary, color-mix(in srgb, CanvasText 8%, Canvas)); }
#${ID} button[aria-pressed=true] { background: var(--fill-quarternary, color-mix(in srgb, CanvasText 16%, Canvas)); }
#${ID} svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
#${ID} .zs-swatch { min-width: 18px; width: 18px; height: 18px; padding: 0; border-radius: 50%;
	box-shadow: inset 0 0 0 1px rgba(0,0,0,.15); }
#${ID} .zs-swatch[aria-pressed=true] { box-shadow: 0 0 0 2px var(--material-toolbar, Canvas), 0 0 0 3.5px currentColor; }
#${ID} select { height: 24px; font: inherit; color: inherit; background: none; border-radius: 4px;
	border: 1px solid var(--fill-quinary, color-mix(in srgb, CanvasText 20%, Canvas)); }
#${ID} .zs-sep { width: 1px; align-self: stretch; margin: 2px 3px; background: var(--fill-quinary, color-mix(in srgb, CanvasText 18%, Canvas)); }
`;

export class Palette {
	private el: HTMLDivElement;

	constructor(
		private doc: Document,
		private settings: Settings,
		private onChange: (settings: Settings) => void,
		private onClose: () => void,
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
		this.build();
		doc.body.append(this.el);
		this.place();
	}

	destroy() {
		this.el.remove();
		this.doc.getElementById(STYLE_ID)?.remove();
	}

	/** Under the reader's toolbar, centred over the pages. */
	place() {
		const toolbar = this.doc.querySelector(".toolbar")?.getBoundingClientRect();
		const pages = this.doc.querySelector(".split-view")?.getBoundingClientRect();
		const left = pages ? pages.left + pages.width / 2 : (this.doc.defaultView?.innerWidth ?? 800) / 2;
		this.el.style.top = `${(toolbar?.bottom ?? 40) + 6}px`;
		this.el.style.left = `${left}px`;
	}

	private set(change: (settings: Settings) => void) {
		const next: Settings = { tool: this.settings.tool, style: { ...this.settings.style } };
		change(next);
		this.settings = next;
		this.paint();
		this.onChange(next);
	}

	private build() {
		const doc = this.doc;
		const sep = () => {
			const s = doc.createElement("div");
			s.className = "zs-sep";
			return s;
		};

		for (const tool of TOOLS) {
			const b = this.button(NAMES[tool], () => this.set((s) => (s.tool = tool)));
			b.dataset.tool = tool;
			b.innerHTML = `<svg viewBox="0 0 20 20">${ICONS[tool]}</svg>`;
			this.el.append(b);
		}
		this.el.append(sep());

		for (const [name, color] of COLORS) {
			const b = this.button(name, () => this.set((s) => (s.style.color = color)));
			b.className = "zs-swatch";
			b.dataset.color = color;
			b.style.background = color;
			this.el.append(b);
		}
		this.el.append(sep());

		this.el.append(
			this.select("width", "Line width", [
				["0", "No outline"],
				...WIDTHS.map((w): [string, string] => [String(w), `${w} pt`]),
			], (v) => this.set((s) => (s.style.width = Number(v)))),
			this.select("dash", "Line style", [
				["solid", "Solid"],
				["dashed", "Dashed"],
				["dotted", "Dotted"],
			], (v) => this.set((s) => (s.style.dash = v as any))),
			this.select("heads", "Arrowheads, on lines, polylines and open curves", [
				["none", "No arrow"],
				["end", "Arrow →"],
				["both", "Arrows ↔"],
			], (v) => this.set((s) => (s.style.heads = v as any))),
			this.select("fill", "Fill, for closed shapes", [
				["", "No fill"],
				...COLORS.map(([name, color]): [string, string] => [color, `Fill: ${name.toLowerCase()}`]),
			], (v) => this.set((s) => (s.style.fill = v || null))),
		);
		this.el.append(sep());

		const close = this.button("Stop drawing shapes (Esc)", () => this.onClose());
		close.innerHTML = `<svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg>`;
		this.el.append(close);
		this.paint();
	}

	private button(title: string, onClick: () => void): HTMLButtonElement {
		const b = this.doc.createElement("button");
		b.title = title;
		b.setAttribute("aria-label", title);
		b.addEventListener("click", onClick);
		return b;
	}

	private select(key: string, title: string, options: Array<[string, string]>, onChange: (v: string) => void) {
		const select = this.doc.createElement("select");
		select.dataset.key = key;
		select.title = title;
		select.setAttribute("aria-label", title);
		for (const [value, label] of options) {
			const option = this.doc.createElement("option");
			option.value = value;
			option.textContent = label;
			select.append(option);
		}
		select.addEventListener("change", () => onChange(select.value));
		return select;
	}

	/** Show the current settings. */
	private paint() {
		const { tool, style } = this.settings;
		for (const b of Array.from(this.el.querySelectorAll<HTMLElement>("[data-tool]"))) {
			b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
		}
		for (const b of Array.from(this.el.querySelectorAll<HTMLElement>("[data-color]"))) {
			b.setAttribute("aria-pressed", String(b.dataset.color === style.color));
		}
		const value = (key: string, v: string, label = `${v} pt`) => {
			const select = this.el.querySelector<HTMLSelectElement>(`select[data-key=${key}]`);
			if (!select) return select;
			// A value set by hand in the pref, not on the list, still shows.
			if (!Array.from(select.options).some((o) => o.value === v)) {
				const option = this.doc.createElement("option");
				option.value = v;
				option.textContent = label;
				select.append(option);
			}
			select.value = v;
			return select;
		};
		value("width", String(style.width));
		value("dash", style.dash)!.disabled = style.width === 0;
		value("heads", style.heads)!.disabled = tool === "rect" || tool === "ellipse" || style.width === 0;
		value("fill", style.fill ?? "", `Fill: ${style.fill}`)!.disabled = tool === "line";
	}
}
