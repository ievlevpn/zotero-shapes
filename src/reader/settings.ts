/* The tool and style last used, kept across tabs and restarts.
 *
 * This script runs in the reader's window, which cannot reach Zotero's prefs.
 * bootstrap.js hands the saved JSON in as `__zoteroShapesSettings` and lends
 * a `__zoteroShapesSave` to write it back.
 */
import { Dash, Heads, ShapeKind, Style } from "src/geometry/shapes";

export type Settings = { tool: ShapeKind; style: Style };

/** Zotero's annotation colours, and the black its ink and text tools add. */
export const COLORS: Array<[string, string]> = [
	["Yellow", "#ffd400"],
	["Red", "#ff6666"],
	["Green", "#5fb236"],
	["Blue", "#2ea8e5"],
	["Purple", "#a28ae5"],
	["Magenta", "#e56eee"],
	["Orange", "#f19837"],
	["Gray", "#aaaaaa"],
	["Black", "#000000"],
];

export const WIDTHS = [0.5, 1, 1.5, 2, 3, 4, 6, 8];
export const TOOLS: ShapeKind[] = ["line", "polyline", "curve", "rect", "ellipse"];
const DASHES: Dash[] = ["solid", "dashed", "dotted"];
const HEADS: Heads[] = ["none", "end", "both"];

export const DEFAULTS: Settings = {
	tool: "line",
	style: { color: "#2ea8e5", width: 2, dash: "solid", fill: null, heads: "none" },
};

const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Whatever was stored, made safe: anything unexpected reads as the default. */
export function cleanSettings(raw: unknown): Settings {
	const o = raw && typeof raw === "object" ? (raw as any) : {};
	const s = o.style && typeof o.style === "object" ? o.style : {};
	const d = DEFAULTS.style;
	return {
		tool: TOOLS.includes(o.tool) ? o.tool : DEFAULTS.tool,
		style: {
			color: isColor(s.color) ? s.color : d.color,
			width: typeof s.width === "number" && s.width >= 0 && s.width <= 50 ? s.width : d.width,
			dash: DASHES.includes(s.dash) ? s.dash : d.dash,
			fill: isColor(s.fill) ? s.fill : null,
			heads: HEADS.includes(s.heads) ? s.heads : d.heads,
		},
	};
}

export function loadSettings(win: any): Settings {
	try {
		return cleanSettings(JSON.parse(win.__zoteroShapesSettings ?? "{}"));
	} catch {
		return cleanSettings({});
	}
}

export function saveSettings(win: any, settings: Settings) {
	const json = JSON.stringify(settings);
	win.__zoteroShapesSettings = json;
	try {
		win.__zoteroShapesSave?.(json);
	} catch (e) {
		console.error("zotero-shapes: could not save settings", e);
	}
}
