/* Runs inside a reader tab's window, injected by bootstrap.js. Only PDFs get
 * shapes: EPUB and snapshot views have no ink annotations to draw with. */
import { ShapesController } from "./reader/controller";

declare const window: any;

function install() {
	if (window.__zoteroShapes) return;
	let controller: ShapesController | null = null;
	let timer = 0;
	let tries = 0;

	// The reader object is set on the window once createReader returns, which
	// can be just after this script runs.
	const attach = () => {
		const reader = window._reader;
		if (!reader) {
			if (++tries < 100) timer = window.setTimeout(attach, 100);
			return;
		}
		if (reader._type !== "pdf") return;
		try {
			controller = new ShapesController(window, reader);
		} catch (e) {
			console.error("zotero-shapes:", e);
		}
	};

	window.__zoteroShapes = {
		onSettingsSync(json: string) {
			try {
				controller?.onSettingsSync(json);
			} catch (e) {
				console.error("zotero-shapes:", e);
			}
		},
		uninstall() {
			window.clearTimeout(timer);
			try {
				controller?.destroy();
			} finally {
				controller = null;
				delete window.__zoteroShapes;
			}
		},
	};
	attach();
}

install();
