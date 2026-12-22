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
#${ID} .zs-select-wrap { position: relative; display: inline-flex; }
#${ID} .zs-select-btn { height: 24px; padding: 0 6px; gap: 4px; font: inherit; color: inherit; background: none; border-radius: 4px;
	border: 1px solid var(--fill-quinary, color-mix(in srgb, CanvasText 20%, Canvas)); white-space: nowrap; }
#${ID} .zs-select-btn:disabled { opacity: .45; }
#${ID} .zs-select-menu { display: none; position: absolute; top: calc(100% + 3px); left: 0; min-width: 100%; z-index: 100001;
	padding: 3px; border-radius: 6px; background: var(--material-toolbar, Canvas); color: var(--fill-primary, CanvasText);
	border: 1px solid var(--fill-quinary, color-mix(in srgb, CanvasText 22%, Canvas)); box-shadow: 0 6px 16px rgba(0,0,0,.22); }
#${ID} .zs-select-menu[data-open=true] { display: flex; flex-direction: column; }
#${ID} .zs-select-item { display: flex; justify-content: flex-start; width: 100%; height: 24px; padding: 0 8px; white-space: nowrap; text-align: left; }
#${ID} .zs-select-item[aria-checked=true] { font-weight: 600; background: var(--fill-quarternary, color-mix(in srgb, CanvasText 14%, Canvas)); }
#${ID} .zs-sep { width: 1px; align-self: stretch; margin: 2px 3px; background: var(--fill-quinary, color-mix(in srgb, CanvasText 18%, Canvas)); }
`;

interface CustomSelect {
	wrap: HTMLDivElement;
	btn: HTMLButtonElement;
	label: HTMLSpanElement;
	menu: HTMLDivElement;
	options: Array<[string, string]>;
	value: string;
	setOptions: () => void;
}

export class Palette {
	private el: HTMLDivElement;
	private selects = new Map<string, CustomSelect>();
	private onDocClick = (ev: Event) => {
		if (!this.el.contains(ev.target as Node)) this.closeMenus();
	};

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
		doc.addEventListener("click", this.onDocClick, true);
		this.place();
	}

	destroy() {
		this.doc.removeEventListener("click", this.onDocClick, true);
		this.el.remove();
		this.doc.getElementById(STYLE_ID)?.remove();
	}

	private closeMenus(except?: HTMLDivElement) {
		for (const sel of this.selects.values()) {
			if (sel.menu !== except) sel.menu.dataset.open = "false";
		}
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
		const wrap = this.doc.createElement("div");
		wrap.className = "zs-select-wrap";
		wrap.dataset.key = key;

		const btn = this.doc.createElement("button");
		btn.type = "button";
		btn.className = "zs-select-btn";
		btn.dataset.key = key;
		btn.title = title;
		btn.setAttribute("aria-label", title);
		btn.setAttribute("aria-haspopup", "menu");

		const label = this.doc.createElement("span");
		const caret = this.doc.createElement("span");
		caret.textContent = "▾";
		caret.style.opacity = "0.7";
		btn.append(label, caret);

		const menu = this.doc.createElement("div");
		menu.className = "zs-select-menu";
		menu.setAttribute("role", "menu");
		menu.dataset.open = "false";

		const entry: CustomSelect = {
			wrap,
			btn,
			label,
			menu,
			options: [...options],
			value: options[0]?.[0] ?? "",
			setOptions: () => {
				const active = entry.options.find(([v]) => v === entry.value);
				label.textContent = active ? active[1] : entry.value;
				menu.replaceChildren();
				for (const [val, text] of entry.options) {
					const item = this.doc.createElement("button");
					item.type = "button";
					item.className = "zs-select-item";
					item.setAttribute("role", "menuitemradio");
					item.setAttribute("aria-checked", String(val === entry.value));
					item.dataset.value = val;
					item.textContent = text;
					item.addEventListener("click", (ev) => {
						ev.stopPropagation();
						entry.value = val;
						this.closeMenus();
						onChange(val);
					});
					menu.append(item);
				}
			},
		};

		btn.addEventListener("click", (ev) => {
			ev.stopPropagation();
			if (btn.disabled) return;
			const nextOpen = menu.dataset.open !== "true";
			this.closeMenus(menu);
			menu.dataset.open = String(nextOpen);
		});

		this.selects.set(key, entry);
		entry.setOptions();
		wrap.append(btn, menu);
		return wrap;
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
		const setSelect = (key: string, v: string, disabled: boolean, label = `${v} pt`) => {
			const sel = this.selects.get(key);
			if (!sel) return;
			// A value set by hand in the pref, not on the list, still shows.
			if (!sel.options.some(([val]) => val === v)) {
				sel.options.push([v, label]);
			}
			sel.value = v;
			sel.btn.disabled = disabled;
			if (disabled) sel.menu.dataset.open = "false";
			sel.setOptions();
		};
		setSelect("width", String(style.width), false);
		setSelect("dash", style.dash, style.width === 0);
		setSelect("heads", style.heads, tool === "rect" || tool === "ellipse" || style.width === 0);
		setSelect("fill", style.fill ?? "", tool === "line", `Fill: ${style.fill}`);
	}
}
