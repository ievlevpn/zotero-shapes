/* The tool, style, and Add Text defaults, kept across tabs and restarts.
 *
 * This script runs in the reader's window, which cannot reach Zotero's prefs.
 * bootstrap.js hands the saved JSON in as `__zoteroShapesSettings` and lends
 * a `__zoteroShapesSave` to write it back.
 */
import { Dash, Heads, ShapeKind, Style } from "src/geometry/shapes";

export type TextDefaultMode = "fixed" | "remember" | "off";

export type TextDefaults = {
	mode: TextDefaultMode;
	color: string;
	size: number;
};

export type Settings = {
	tool: ShapeKind;
	style: Style;
	/** Stay in Shapes mode after finishing a shape (unpin for draw-one-and-exit). */
	pinned: boolean;
	/** Default color & font size for Zotero's built-in "Add Text" tool. */
	text: TextDefaults;
};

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
/** Matches Zotero's TEXT_ANNOTATION_FONT_SIZE_STEPS (commonly used sizes shown in palette). */
export const TEXT_SIZES = [6, 8, 10, 12, 14, 18, 24, 36];
export const ALL_TEXT_SIZES = [6, 8, 10, 12, 14, 18, 24, 36, 48, 64, 72, 96, 144, 192];
export const TOOLS: ShapeKind[] = ["line", "arrow", "polyline", "curve", "rect", "ellipse"];
const DASHES: Dash[] = ["solid", "dashed", "dotted"];
const HEADS: Heads[] = ["none", "end", "both"];
const TEXT_MODES: TextDefaultMode[] = ["fixed", "remember", "off"];

export const DEFAULTS: Settings = {
	tool: "line",
	style: { color: "#2ea8e5", width: 2, dash: "solid", fill: null, heads: "none", rounded: false },
	pinned: true,
	text: { mode: "fixed", color: "#000000", size: 6 },
};

const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Whatever was stored, made safe: anything unexpected reads as the default. */
export function cleanSettings(raw: unknown): Settings {
	const o = raw && typeof raw === "object" ? (raw as any) : {};
	const s = o.style && typeof o.style === "object" ? o.style : {};
	const t = o.text && typeof o.text === "object" ? o.text : {};
	const d = DEFAULTS.style;
	const dt = DEFAULTS.text;
	return {
		tool: TOOLS.includes(o.tool) ? o.tool : DEFAULTS.tool,
		style: {
			color: isColor(s.color) ? s.color : d.color,
			width: typeof s.width === "number" && s.width >= 0 && s.width <= 50 ? s.width : d.width,
			dash: DASHES.includes(s.dash) ? s.dash : d.dash,
			fill: isColor(s.fill) ? s.fill : null,
			heads: HEADS.includes(s.heads) ? s.heads : d.heads,
			rounded: typeof s.rounded === "boolean" ? s.rounded : !!d.rounded,
		},
		pinned: typeof o.pinned === "boolean" ? o.pinned : DEFAULTS.pinned,
		text: {
			mode: TEXT_MODES.includes(t.mode) ? t.mode : dt.mode,
			color: isColor(t.color) ? t.color : dt.color,
			size: typeof t.size === "number" && t.size >= 4 && t.size <= 192 ? t.size : dt.size,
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
