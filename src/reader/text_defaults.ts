/* Default color & font size for Zotero's built-in "Add Text" PDF tool.
 *
 * Zotero initializes `reader._tools.text` to yellow (#ffd400) and 14 pt on
 * every newly opened tab, and holds the exact same object reference inside
 * PDFView, AnnotationManager, ReaderUI, and `_state.tool`.
 *
 * Therefore we ALWAYS mutate `reader._tools.text` in place (never replace the
 * object) and, if Add Text is currently active, notify the reader via
 * `_updateState({ tool: textTool })` so the toolbar swatch and size slider
 * reflect the change immediately.
 */
import { TextDefaults } from "./settings";

export function applyTextDefaults(reader: any, text: TextDefaults): boolean {
	if (text.mode === "off") return false;
	const tool = reader?._tools?.text;
	if (!tool || typeof tool !== "object") return false;
	const changed = tool.color !== text.color || tool.size !== text.size;
	tool.color = text.color;
	tool.size = text.size;
	if (changed && reader._state?.tool?.type === "text" && typeof reader._updateState === "function") {
		reader._updateState({ tool });
	}
	return changed;
}

/**
 * Observe a reader state change when the user adjusts Zotero's Add Text tool.
 * In "remember" mode, returns updated TextDefaults if color or size changed;
 * in "fixed" or "off" mode, returns null so local edits stay per-tab.
 */
export function captureTextToolChange(reader: any, current: TextDefaults): TextDefaults | null {
	if (current.mode !== "remember") return null;
	const tool = reader?._state?.tool;
	if (!tool || tool.type !== "text") return null;
	const nextColor = typeof tool.color === "string" ? tool.color : current.color;
	const nextSize = typeof tool.size === "number" ? tool.size : current.size;
	if (nextColor === current.color && nextSize === current.size) return null;
	return { mode: current.mode, color: nextColor, size: nextSize };
}
