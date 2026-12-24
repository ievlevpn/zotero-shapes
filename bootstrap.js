/* Shapes — a Zotero plugin (bootstrapped, Zotero 7+).
 *
 * Lines, arrows, polylines, curves, rectangles and ellipses on PDFs, saved as
 * ordinary ink annotations. This file is the chrome side, and only injects
 * build/content-script.js into each reader tab and keeps its settings: the
 * drawing itself happens inside the reader's window, next to the objects it
 * works with. See src/main.ts.
 */

const PREF = "extensions.zotero.shapes.settings";

let contentScript = null;
let onRenderToolbar = null;

function log(e) {
	Zotero.debug("Shapes: " + ((e && e.stack) || e));
}

function settingsJSON() {
	return Zotero.Prefs.get(PREF, true) || "{}";
}

// Every open tab sees a change at once, so the next tab to start drawing
// picks up the colour and tool you used last.
function saveSettings(json) {
	if (typeof json !== "string" || json.length > 10000) return;
	Zotero.Prefs.set(PREF, json, true);
	for (const reader of Zotero.Reader._readers || []) {
		try {
			const content = reader._iframeWindow && reader._iframeWindow.wrappedJSObject;
			if (content) {
				content.__zoteroShapesSettings = json;
				if (content.__zoteroShapes && typeof content.__zoteroShapes.onSettingsSync === "function") {
					content.__zoteroShapes.onSettingsSync(json);
				}
			}
		} catch (e) { /* a tab mid-close */ }
	}
}

function runScript(doc, source) {
	// A <script> element, not eval from chrome: the code needs native access
	// to the reader's own objects, and reader.html is a resource:// page with
	// no CSP (it runs inline scripts of Zotero's own).
	const script = doc.createElement("script");
	script.textContent = source;
	doc.documentElement.appendChild(script);
	script.remove();
}

function inject(win) {
	const doc = win.document;
	if (!doc || !doc.documentElement || !contentScript) return;
	const content = win.wrappedJSObject;
	if (content.__zoteroShapes) return;
	content.__zoteroShapesSettings = settingsJSON();
	Components.utils.exportFunction(saveSettings, content, { defineAs: "__zoteroShapesSave" });
	runScript(doc, contentScript);
}

function attachReader(reader) {
	const win = reader && reader._iframeWindow;
	if (!win) return;
	const doc = win.document;
	if (!doc || doc.readyState === "loading") {
		win.addEventListener("DOMContentLoaded", () => {
			try { inject(win); } catch (e) { log(e); }
		}, { once: true });
	} else {
		inject(win);
	}
}

async function startup({ id, rootURI }) {
	try {
		// getResourceAsync, not getContentsFromURLAsync: rootURI is a jar: URL
		// when the plugin is installed packed.
		contentScript = await Zotero.File.getResourceAsync(rootURI + "build/content-script.js");
	} catch (e) {
		Zotero.logError(new Error("Shapes: could not read its own files - " + e));
		return;
	}

	// renderToolbar fires once for each reader tab as it opens; the loop below
	// catches the tabs open before the plugin started.
	onRenderToolbar = (event) => {
		try { attachReader(event.reader); } catch (e) { log(e); }
	};
	Zotero.Reader.registerEventListener("renderToolbar", onRenderToolbar, id);
	for (const reader of Zotero.Reader._readers || []) {
		try { attachReader(reader); } catch (e) { log(e); }
	}
}

function shutdown() {
	if (onRenderToolbar && Zotero.Reader.unregisterEventListener) {
		try { Zotero.Reader.unregisterEventListener("renderToolbar", onRenderToolbar); } catch (e) { log(e); }
	}
	onRenderToolbar = null;
	// Leave every open tab as Zotero drew it: the code injected there belongs
	// to this version of the plugin.
	for (const reader of Zotero.Reader._readers || []) {
		try {
			const content = reader._iframeWindow && reader._iframeWindow.wrappedJSObject;
			if (content && content.__zoteroShapes) content.__zoteroShapes.uninstall();
			if (content) {
				delete content.__zoteroShapesSave;
				delete content.__zoteroShapesSettings;
			}
		} catch (e) { log(e); }
	}
	contentScript = null;
}

function install() {}
function uninstall() {}
