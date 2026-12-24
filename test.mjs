// Self-check outside Zotero: `npm run build && node test.mjs`.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
	applyTextDefaults, captureTextToolChange, cleanSettings, dashPath, darken, DEFAULTS, Drawing, ellipse, fillRings,
	formatSortIndex, headLength, inkAnnotations, insideRings, nearest, PdfView, positions, POSITION_BUDGET, rectangle,
	roundedRectangle, segmentDist, ShapesController, smoothCurve, snapAngle, snapTargets, squareCorner, toInk, trace,
} from "./build/test-exports.mjs";

let failed = 0;
let passed = 0;
function test(name, fn) {
	try {
		fn();
		passed++;
	} catch (e) {
		failed++;
		console.error(`✗ ${name}\n  ${e.stack || e}`);
	}
}

const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const near = (p, q, eps = 1e-6) => close(p[0], q[0], eps) && close(p[1], q[1], eps);

/** Distance from p to the boundary of the rings. */
function boundaryDist(p, rings) {
	let d = Infinity;
	for (const ring of rings) for (let i = 0; i < ring.length; i++) {
		d = Math.min(d, segmentDist(p, ring[i], ring[(i + 1) % ring.length]));
	}
	return d;
}

/** Is p under some stroke of width w? */
function covered(p, strokes, w) {
	for (const s of strokes) for (let i = 0; i + 1 < s.length; i++) {
		if (segmentDist(p, s[i], s[i + 1]) <= w / 2 + 1e-9) return true;
	}
	return false;
}

function grid(rings, step) {
	const xs = rings.flat().map((p) => p[0]);
	const ys = rings.flat().map((p) => p[1]);
	const out = [];
	for (let x = Math.min(...xs); x <= Math.max(...xs); x += step) {
		for (let y = Math.min(...ys); y <= Math.max(...ys); y += step) out.push([x, y]);
	}
	return out;
}

const star = (() => {
	const ring = [];
	for (let i = 0; i < 10; i++) {
		const r = i % 2 ? 18 : 45;
		const t = (Math.PI * 2 * i) / 10 + 0.3;
		ring.push([100 + r * Math.cos(t), 100 + r * Math.sin(t)]);
	}
	return ring;
})();

const SHAPES = {
	rectangle: [rectangle([10, 20], [90, 70])],
	ellipse: [ellipse([0, 0], [120, 60])],
	triangle: [[[0, 0], [100, 10], [30, 80]]],
	star: [star],
	"ring with a hole": [ellipse([0, 0], [100, 100]), ellipse([30, 30], [70, 70])],
};

// --- fill -------------------------------------------------------------------

for (const [name, rings] of Object.entries(SHAPES)) {
	for (const w of [0.5, 2, 4]) {
		test(`fill under an outline covers the whole ${name} (width ${w})`, () => {
			const strokes = fillRings(rings, w, false);
			assert.ok(strokes.length > 0);
			for (const p of grid(rings, 0.7)) {
				if (!insideRings(p, rings)) continue;
				// The outline covers what is within w/2 of the edge.
				if (boundaryDist(p, rings) <= w / 2) continue;
				assert.ok(covered(p, strokes, w), `uncovered at ${p}`);
			}
		});

		test(`fill under an outline spills no further than the outline (${name}, width ${w})`, () => {
			for (const s of fillRings(rings, w, false)) {
				for (const end of s) {
					// An end on the edge: its cap stays within w/2 of the edge.
					assert.ok(insideRings(end, rings) || boundaryDist(end, rings) < 1e-6, `end outside at ${end}`);
				}
			}
		});
	}
}

for (const name of ["rectangle", "ellipse", "triangle", "ring with a hole"]) {
	const rings = SHAPES[name];
	test(`an inset fill stays inside the ${name}`, () => {
		const w = 2;
		for (const s of fillRings(rings, w, true)) {
			for (const end of s) {
				assert.ok(insideRings(end, rings), `end outside at ${end}`);
				assert.ok(boundaryDist(end, rings) >= w / 2 - 1e-6, `cap crosses the edge at ${end}`);
			}
		}
	});

	test(`an inset fill leaves only a thin rim of the ${name} uncovered`, () => {
		const w = 2;
		const strokes = fillRings(rings, w, true);
		for (const p of grid(rings, 0.7)) {
			if (!insideRings(p, rings) || boundaryDist(p, rings) <= w * 0.6) continue;
			// Sharp corners are left alone: a round stroke cannot reach into them.
			if (name === "triangle" && rings[0].some((v) => Math.hypot(v[0] - p[0], v[1] - p[1]) < 6 * w)) continue;
			assert.ok(covered(p, strokes, w), `uncovered at ${p}`);
		}
	});
}

test("an inset fill stays inside a concave star too", () => {
	const w = 2;
	const strokes = fillRings([star], w, true);
	assert.ok(strokes.length > 10);
	for (const s of strokes) for (const end of s) {
		assert.ok(insideRings(end, [star]) && boundaryDist(end, [star]) >= w / 2 - 1e-6, `crosses at ${end}`);
	}
});

test("a shape thinner than the stroke gets one stroke or none", () => {
	assert.equal(fillRings([rectangle([0, 0], [50, 1])], 2, false).length, 1);
	assert.equal(fillRings([rectangle([0, 0], [50, 1])], 2, true).length, 0);
	assert.deepEqual(fillRings([[[0, 0], [1, 0], [2, 0]]], 2, false), []);
});

// --- curves -----------------------------------------------------------------

test("an ellipse stays within tolerance of the true curve", () => {
	const ring = ellipse([0, 0], [200, 200]);
	for (let i = 0; i < ring.length; i++) {
		const a = ring[i], b = ring[(i + 1) % ring.length];
		const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
		assert.ok(100 - Math.hypot(mid[0] - 100, mid[1] - 100) <= 0.081);
	}
});

test("a smooth curve passes through every point it was given", () => {
	const points = [[0, 0], [30, 40], [60, 10], [90, 50]];
	for (const closed of [false, true]) {
		const curve = smoothCurve(points, closed);
		for (const p of points) assert.ok(curve.some((q) => near(p, q, 1e-9)), `misses ${p} (closed ${closed})`);
	}
	assert.ok(near(smoothCurve(points, false).at(-1), [90, 50]));
});

test("a curve through close-together points does not overshoot wildly", () => {
	const points = [[0, 0], [10, 0], [10.5, 0.2], [20, 0]];
	for (const [, y] of smoothCurve(points, false)) assert.ok(Math.abs(y) < 2);
});

// --- dashes -----------------------------------------------------------------

test("dashes on an open line start and end on a dash", () => {
	const dashes = dashPath([[0, 0], [100, 0]], false, 8, 5);
	assert.ok(near(dashes[0][0], [0, 0]));
	assert.ok(near(dashes.at(-1).at(-1), [100, 0]));
	const lengths = dashes.map((d) => d.at(-1)[0] - d[0][0]);
	for (const l of lengths) assert.ok(close(l, lengths[0], 1e-9));
});

test("dashes around a closed shape are whole, and centred on its first corner", () => {
	const square = rectangle([0, 0], [40, 40]);
	const dashes = dashPath(square, true, 6, 4);
	assert.equal(dashes.length, 16); // 160 / 10
	assert.ok(dashes.some((d) => d.some((p) => near(p, [0, 0]))), "a dash turns the first corner");
});

test("dots are strokes of almost no length", () => {
	const dots = dashPath([[0, 0], [30, 0]], false, 0, 3);
	assert.equal(dots.length, 11);
	for (const d of dots) assert.ok(Math.hypot(d.at(-1)[0] - d[0][0], d.at(-1)[1] - d[0][1]) <= 0.011);
});

// --- shapes -----------------------------------------------------------------

const style = (o = {}) => ({ color: "#2ea8e5", width: 2, dash: "solid", fill: null, heads: "none", ...o });

test("a plain line is one stroke", () => {
	const parts = toInk({ kind: "line", points: [[0, 0], [50, 0]] }, style());
	assert.deepEqual(parts, [{ color: "#2ea8e5", width: 2, paths: [[[0, 0], [50, 0]]] }]);
});

test("an arrow's line ends inside its head, and the head points where the line ends", () => {
	const [part] = toInk({ kind: "line", points: [[0, 0], [100, 0]] }, style({ heads: "end" }));
	const xs = part.paths.flat().map((p) => p[0]);
	const w = 2;
	// The head's outline, with its round join, reaches exactly to the end.
	assert.ok(close(Math.max(...xs) + w / 2, 100, 1e-9));
	const shaft = part.paths.at(-1);
	assert.ok(shaft.at(-1)[0] < 100 - headLength(w) * 0.5 && shaft.at(-1)[0] > 100 - headLength(w));
});

test("arrows both ways, and none on a line too short for them", () => {
	const [both] = toInk({ kind: "line", points: [[0, 0], [100, 0]] }, style({ heads: "both" }));
	const xs = both.paths.flat().map((p) => p[0]);
	assert.ok(close(Math.min(...xs) - 1, 0, 1e-9) && close(Math.max(...xs) + 1, 100, 1e-9));
	const [tiny] = toInk({ kind: "line", points: [[0, 0], [5, 0]] }, style({ heads: "both" }));
	assert.equal(tiny.paths.length, 1);
});

test("a rectangle filled in its own colour is one annotation", () => {
	const parts = toInk({ kind: "rect", points: [[0, 0], [40, 30]] }, style({ fill: "#2ea8e5" }));
	assert.equal(parts.length, 1);
	assert.ok(parts[0].paths.length > 10);
});

test("a fill in another colour is its own annotation, drawn first", () => {
	const parts = toInk({ kind: "ellipse", points: [[0, 0], [40, 30]] }, style({ fill: "#ffd400" }));
	assert.deepEqual(parts.map((p) => p.color), ["#ffd400", "#2ea8e5"]);
});

test("a fill without an outline, and a dashed outline with a fill", () => {
	const fillOnly = toInk({ kind: "rect", points: [[0, 0], [40, 30]] }, style({ width: 0, fill: "#2ea8e5" }));
	assert.equal(fillOnly.length, 1);
	assert.ok(fillOnly[0].width > 0);
	const dashed = toInk({ kind: "rect", points: [[0, 0], [40, 30]] }, style({ dash: "dashed", fill: "#2ea8e5" }));
	assert.equal(dashed.length, 2, "the fill cannot rely on a dashed outline to cover its edge");
});

test("open shapes are never filled; closed ones get no arrowheads", () => {
	assert.equal(toInk({ kind: "polyline", points: [[0, 0], [40, 0], [40, 40]] }, style({ fill: "#000000" }))[0].paths.length, 1);
	const closed = toInk({ kind: "polyline", points: [[0, 0], [40, 0], [40, 40]], closed: true }, style({ heads: "end" }));
	assert.equal(closed[0].paths.length, 1);
	assert.ok(near(closed[0].paths[0].at(-1), [0, 0]), "a closed outline returns to its start");
});

test("trace gives each kind its path", () => {
	assert.equal(trace({ kind: "rect", points: [[0, 0], [1, 1]] }).path.length, 4);
	assert.ok(trace({ kind: "ellipse", points: [[0, 0], [10, 10]] }).closed);
	assert.ok(!trace({ kind: "curve", points: [[0, 0], [5, 5], [10, 0]] }).closed);
});

// --- positions ----------------------------------------------------------------

test("a position stays under Zotero's size limit, split at path boundaries", () => {
	const paths = [];
	for (let i = 0; i < 4000; i++) paths.push([[i * 0.37, 100.123], [i * 0.37 + 50.456, 100.789]]);
	const out = positions(3, 1.5, paths);
	assert.ok(out.length > 1);
	for (const p of out) {
		assert.ok(JSON.stringify(p).length <= POSITION_BUDGET);
		assert.equal(p.pageIndex, 3);
		assert.equal(p.width, 1.5);
	}
	assert.equal(out.reduce((n, p) => n + p.paths.length, 0), 4000);
});

test("one path too long for a position is cut into pieces that join up", () => {
	const path = [];
	for (let i = 0; i < 20000; i++) path.push([i * 0.01, Math.sin(i / 100) * 100]);
	const out = positions(0, 2, [path]);
	const pieces = out.flatMap((p) => p.paths);
	assert.ok(pieces.length > 1);
	for (const p of out) assert.ok(JSON.stringify(p).length <= POSITION_BUDGET);
	for (let i = 1; i < pieces.length; i++) {
		assert.deepEqual(pieces[i].slice(0, 2), pieces[i - 1].slice(-2));
	}
});

test("coordinates are rounded to hundredths", () => {
	const [p] = positions(0, 1, [[[1.23456, 2.98765], [3, 4]]]);
	assert.deepEqual(p.paths, [[1.23, 2.99, 3, 4]]);
});

// --- snapping -----------------------------------------------------------------

test("angles snap to 15° steps, keeping the length", () => {
	const p = snapAngle([0, 0], [10, 1]);
	assert.ok(near(p, [Math.hypot(10, 1), 0], 1e-9));
	const q = snapAngle([0, 0], [10, 9.3]);
	assert.ok(close(Math.atan2(q[1], q[0]), Math.PI / 4, 1e-9));
});

test("a square keeps the direction it was dragged in", () => {
	assert.deepEqual(squareCorner([0, 0], [10, -3]), [10, -10]);
	assert.deepEqual(squareCorner([0, 0], [-2, 7]), [-7, 7]);
});

test("snap targets: every corner of a polyline, only the ends of a scribble", () => {
	const scribble = Array.from({ length: 40 }, (_, i) => [i, i % 3]).flat();
	const targets = snapTargets([[0, 0, 10, 0, 10, 10], scribble]);
	assert.equal(targets.length, 3 + 2);
	assert.deepEqual(nearest([9.5, 9], targets, 2), [10, 10]);
	assert.equal(nearest([50, 50], targets, 2), null);
});

// --- drawing --------------------------------------------------------------------

const drawing = (tool, targets = []) => new Drawing(tool, () => targets, () => 2);

test("a line is dragged out", () => {
	const d = drawing("line");
	assert.equal(d.down(0, [0, 0]), null);
	d.move([30, 5]);
	assert.deepEqual(d.preview().shape, { kind: "line", points: [[0, 0], [30, 5]] });
	assert.deepEqual(d.up([40, 0]), { pageIndex: 0, shape: { kind: "line", points: [[0, 0], [40, 0]] } });
	assert.ok(!d.busy);
});

test("a click with no drag draws nothing", () => {
	const d = drawing("rect");
	d.down(0, [5, 5]);
	assert.equal(d.up([5.2, 5.1]), null);
	assert.ok(!d.busy);
});

test("Shift makes a square, a circle, a line at 15°", () => {
	const r = drawing("rect");
	r.down(0, [0, 0]);
	assert.deepEqual(r.up([10, 4], { shift: true }).shape.points[1], [10, 10]);
	const l = drawing("line");
	l.down(0, [0, 0]);
	const end = l.up([10, 0.5], { shift: true }).shape.points[1];
	assert.ok(close(end[1], 0, 1e-9));
});

test("points snap to what is drawn nearby, unless Alt is held", () => {
	const d = drawing("line", [[50, 50]]);
	d.down(0, [49, 51]);
	assert.ok(d.preview().snapped);
	assert.deepEqual(d.up([10, 10]).shape.points[0], [50, 50]);
	d.down(0, [49, 51], { alt: true });
	assert.deepEqual(d.up([10, 10]).shape.points[0], [49, 51]);
});

test("a polyline closes on its first point", () => {
	const d = drawing("polyline");
	d.down(1, [0, 0]);
	d.down(1, [40, 0]);
	d.down(1, [40, 40]);
	d.move([0.5, 1]);
	assert.ok(d.preview().shape.closed, "the preview shows it closing");
	const done = d.down(1, [0.5, 1]);
	assert.deepEqual(done, { pageIndex: 1, shape: { kind: "polyline", points: [[0, 0], [40, 0], [40, 40]], closed: true } });
});

test("a double click or Enter ends a polyline open", () => {
	const d = drawing("curve");
	d.down(0, [0, 0]);
	d.down(0, [40, 0]);
	d.down(0, [40, 40]);
	assert.deepEqual(d.down(0, [40.5, 40]).shape, { kind: "curve", points: [[0, 0], [40, 0], [40, 40]], closed: false });
	const e = drawing("polyline");
	e.down(0, [0, 0]);
	e.down(0, [40, 0]);
	const { handled, finished } = e.key("Enter");
	assert.ok(handled);
	assert.deepEqual(finished.shape.points, [[0, 0], [40, 0]]);
});

test("Backspace takes back a point, Escape drops the shape", () => {
	const d = drawing("polyline");
	d.down(0, [0, 0]);
	d.down(0, [40, 0]);
	d.key("Backspace");
	assert.deepEqual(d.key("Enter").finished, null, "one point is not a line");
	d.down(0, [0, 0]);
	d.down(0, [40, 0]);
	assert.ok(d.key("Escape").handled);
	assert.ok(!d.busy);
	assert.equal(d.key("Escape").handled, false, "with nothing drawn, Escape is not ours");
});

test("Shift keeps a polyline's next segment at 15° steps", () => {
	const d = drawing("polyline");
	d.down(0, [0, 0]);
	d.down(0, [20, 1], { shift: true });
	d.move([20, 30]);
	assert.ok(close(d.preview().shape.points[1][1], 0, 1e-9));
});

// --- saving -----------------------------------------------------------------------

/** A stand-in for the reader's PDFView, one page at 2 px/pt with y flipped. */
function fakeView({ chars = [] } = {}) {
	const div = { scrollLeft: 0, scrollTop: 0, getBoundingClientRect: () => ({ left: 100, top: 50, right: 100 + 1224, bottom: 50 + 1584, width: 1224, height: 1584 }) };
	const viewport = {
		convertToPdfPoint: (x, y) => [x / 2, 792 - y / 2],
		convertToViewportPoint: (x, y) => [x * 2, (792 - y) * 2],
	};
	const win = { PDFViewerApplication: { pdfViewer: { _pages: [{ div, viewport, pdfPage: { view: [0, 0, 612, 792] } }] } } };
	return {
		_iframeWindow: win,
		_annotations: [],
		_pdfPages: [{ chars, viewBox: [0, 0, 612, 792] }],
		_getPageLabel: (i) => `p${i + 1}`,
		pointerEventToPosition() {},
	};
}

test("screen and PDF coordinates map both ways", () => {
	const view = new PdfView(fakeView());
	assert.deepEqual(view.toPdf(0, 300, 250), [100, 692]);
	assert.deepEqual(view.toClient(0, [100, 692]), [300, 250]);
	assert.equal(view.scale(0), 2);
	assert.equal(view.pageAt(300, 250), 0);
	assert.equal(view.pageAt(50, 250), null);
});

test("a shape becomes ink annotations with a label, a sort index, and its page", () => {
	const chars = [{ rect: [0, 700, 10, 710] }, { rect: [90, 680, 100, 690] }];
	const view = new PdfView(fakeView({ chars }));
	const [a] = inkAnnotations(view, 0, { kind: "line", points: [[100, 692], [200, 692]] }, style());
	assert.equal(a.type, "ink");
	assert.equal(a.pageLabel, "p1");
	assert.equal(a.position.pageIndex, 0);
	assert.deepEqual(a.position.paths, [[100, 692, 200, 692]]);
	// The second character is the closest; the top is 792 - 693.
	assert.equal(a.sortIndex, formatSortIndex(0, 1, 99));
	assert.equal(a.sortIndex, "00000|000001|00099");
});

test("a shape is kept on its page", () => {
	const view = new PdfView(fakeView());
	const [a] = inkAnnotations(view, 0, { kind: "line", points: [[-20, 10], [700, 900]] }, style());
	assert.deepEqual(a.position.paths[0], [0, 10, 612, 792]);
});

// --- settings -------------------------------------------------------------------

test("settings from the pref are checked, field by field", () => {
	const s = cleanSettings({
		tool: "ellipse",
		style: { color: "#ff6666", width: 3, dash: "wavy", fill: "red", heads: "both", rounded: true },
		pinned: false,
		text: { mode: "remember", color: "#2ea8e5", size: 10 },
	});
	assert.deepEqual(s, {
		tool: "ellipse",
		style: { color: "#ff6666", width: 3, dash: "solid", fill: null, heads: "both", rounded: true },
		pinned: false,
		text: { mode: "remember", color: "#2ea8e5", size: 10 },
	});
	assert.equal(cleanSettings("nonsense").tool, "line");
	assert.equal(cleanSettings({ style: { width: -1 } }).style.width, 2);
	assert.deepEqual(cleanSettings({}).text, { mode: "fixed", color: "#000000", size: 6 });
	assert.equal(cleanSettings({ text: { mode: "bogus", size: 999 } }).text.mode, "fixed");
	assert.equal(cleanSettings({ text: { size: 999 } }).text.size, 6);
});

test("arrow tool always draws arrowheads, and rounded rectangles curve smoothly inside their box", () => {
	const [arrowPart] = toInk({ kind: "arrow", points: [[0, 0], [100, 0]] }, style({ heads: "none" }));
	assert.ok(arrowPart.paths.length > 1, "arrow has arrowhead even when style.heads is none");
	const [bothPart] = toInk({ kind: "arrow", points: [[0, 0], [100, 0]] }, style({ heads: "both" }));
	assert.ok(bothPart.paths.length > arrowPart.paths.length, "double-headed arrow adds second head");

	const rr = roundedRectangle([0, 0], [80, 40], 8);
	assert.ok(rr.length > 16);
	for (const [x, y] of rr) {
		assert.ok(x >= -1e-6 && x <= 80 + 1e-6 && y >= -1e-6 && y <= 40 + 1e-6, `out of box: ${x},${y}`);
	}
	const [filledRounded] = toInk({ kind: "rect", points: [[0, 0], [80, 40]] }, style({ rounded: true, fill: "#2ea8e5" }));
	assert.ok(filledRounded.paths.length > 10);
});

test("Ctrl/Cmd draws rectangles and ellipses from their center", () => {
	const d = drawing("ellipse");
	d.down(0, [50, 50]);
	d.move([70, 60], { center: true });
	assert.deepEqual(d.preview().shape.points, [[30, 40], [70, 60]]);
	assert.equal(d.preview().badge, "Center");
	const done = d.up([70, 60], { shift: true, center: true });
	assert.deepEqual(done.shape.points, [[30, 30], [70, 70]]);
});

test("Add Text defaults mutate reader._tools.text in place and capture remember-mode edits", () => {
	const textTool = { type: "text", color: "#ffd400", size: 14 };
	const stateUpdates = [];
	const reader = {
		_tools: { pointer: { type: "pointer" }, text: textTool },
		_state: { tool: { type: "pointer" } },
		_updateState(s) {
			stateUpdates.push(s);
			this._state = { ...this._state, ...s };
		},
	};
	assert.equal(applyTextDefaults(reader, DEFAULTS.text), true);
	assert.strictEqual(reader._tools.text, textTool, "preserves object reference");
	assert.equal(textTool.color, "#000000");
	assert.equal(textTool.size, 6);
	assert.equal(stateUpdates.length, 0, "does not poke _updateState when text tool is inactive");

	// When text tool IS active, applying notifies _updateState.
	reader._state.tool = textTool;
	assert.equal(applyTextDefaults(reader, { mode: "fixed", color: "#2ea8e5", size: 10 }), true);
	assert.equal(stateUpdates.length, 1);
	assert.equal(textTool.color, "#2ea8e5");
	assert.equal(textTool.size, 10);

	// Off mode makes no changes.
	assert.equal(applyTextDefaults(reader, { mode: "off", color: "#ff6666", size: 18 }), false);
	assert.equal(textTool.size, 10);

	// Capture works only in remember mode.
	assert.equal(captureTextToolChange(reader, { mode: "fixed", color: "#000000", size: 6 }), null);
	assert.deepEqual(
		captureTextToolChange(reader, { mode: "remember", color: "#000000", size: 6 }),
		{ mode: "remember", color: "#2ea8e5", size: 10 },
	);
});

test("preview colours are darkened as the reader darkens ink", () => {
	// zotero/reader: darkenHex('#2ea8e5', 5)
	assert.equal(darken("#2ea8e5"), "#2ca0da");
	assert.equal(darken("#000000"), "#000000");
});

// --- the whole thing, in a fake reader ------------------------------------------------

function fakeReader() {
	const outer = new JSDOM(`<!doctype html><body><div class="toolbar"><div class="end"><div class="custom-sections"></div></div></div><div class="split-view"></div></body>`, { pretendToBeVisual: true });
	const inner = new JSDOM(`<!doctype html><body><div id="viewerContainer"><div class="page"></div></div></body>`, { pretendToBeVisual: true });
	const iwin = inner.window;
	const div = iwin.document.querySelector(".page");
	div.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1224, bottom: 1584, width: 1224, height: 1584 });
	iwin.PDFViewerApplication = {
		pdfViewer: {
			_pages: [{
				div,
				viewport: {
					convertToPdfPoint: (x, y) => [x / 2, 792 - y / 2],
					convertToViewportPoint: (x, y) => [x * 2, (792 - y) * 2],
				},
				pdfPage: { view: [0, 0, 612, 792] },
			}],
		},
	};
	const added = [];
	let undos = 0;
	let focused = 0;
	const tools = {
		pointer: { type: "pointer" },
		text: { type: "text", color: "#ffd400", size: 14 },
		highlight: { type: "highlight", color: "#ffd400" },
		ink: { type: "ink", color: "#2ea8e5", size: 2 },
	};
	const reader = {
		_type: "pdf",
		_tools: tools,
		_state: { tool: tools.pointer, readOnly: false },
		_annotationManager: { addAnnotation: (a) => (added.push(a), a) },
		_lastView: { focus: () => focused++ },
		_primaryView: {
			_iframeWindow: iwin,
			_annotations: [],
			_pdfPages: [],
			_getPageLabel: () => "1",
			pointerEventToPosition() {},
		},
		undo: () => undos++,
		redo: () => {},
		setSelectedAnnotations() {},
		_updateState(state) {
			this._state = { ...this._state, ...state };
		},
		setTool(params) {
			let tool = this._state.tool;
			if (params.type && tool.type !== params.type) tool = this._tools[params.type] ?? { type: params.type };
			for (const k in params) tool[k] = params[k];
			this._updateState({ tool });
		},
	};
	const saved = [];
	outer.window.__zoteroShapesSave = (json) => saved.push(json);
	return { owin: outer.window, iwin, reader, added, saved, getUndos: () => undos, getFocused: () => focused };
}

function pointer(win, target, type, x, y, extra = {}) {
	const Ctor = win.PointerEvent ?? win.MouseEvent;
	target.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, ...extra }));
}

test("in a reader: the button, a drawn line saved as ink, the tool switched off by the reader's own", () => {
	const { owin, iwin, reader, added } = fakeReader();
	const controller = new ShapesController(owin, reader);
	const button = owin.document.querySelector(".zotero-shapes-button");
	assert.ok(button, "a toolbar button");

	reader._state.tool = { type: "ink" };
	button.click();
	assert.equal(reader._state.tool.type, "pointer", "the reader's own tool is put away");
	assert.ok(owin.document.getElementById("zotero-shapes-palette"), "the palette shows");
	const overlay = iwin.document.querySelector(".zotero-shapes-overlay");
	assert.ok(overlay, "the pages are covered");
	assert.ok(!overlay.closest("#viewerContainer"), "outside the reader's pointer handling");

	pointer(iwin, overlay, "pointerdown", 200, 400);
	pointer(iwin, overlay, "pointermove", 300, 400);
	assert.ok(overlay.querySelector("svg path"), "a preview while dragging");
	pointer(iwin, overlay, "pointerup", 400, 400);
	assert.equal(added.length, 1);
	assert.deepEqual(added[0].position, { pageIndex: 0, width: 2, paths: [[100, 592, 200, 592]] });
	assert.equal(overlay.querySelector("svg path"), null, "the preview goes once it is saved");

	reader._updateState({ tool: { type: "highlight" } });
	assert.equal(iwin.document.querySelector(".zotero-shapes-overlay"), null, "picking highlight ends shapes");
	assert.equal(owin.document.getElementById("zotero-shapes-palette"), null);

	controller.destroy();
	assert.equal(owin.document.querySelector(".zotero-shapes-button"), null);
	assert.ok(!Object.prototype.hasOwnProperty.call(reader, "_updateState") || reader._updateState.toString().includes("this._state = "), "the reader is left as it was");
});

test("in a reader: palette choices apply and are saved; Escape closes popovers then ends drawing", () => {
	const { owin, iwin, reader, added, saved, getUndos, getFocused } = fakeReader();
	const controller = new ShapesController(owin, reader);
	// Default Add Text style (black, 6 pt) is applied automatically on tab open!
	assert.equal(reader._tools.text.color, "#000000");
	assert.equal(reader._tools.text.size, 6);

	controller.activate();
	const palette = owin.document.getElementById("zotero-shapes-palette");
	palette.querySelector('[data-tool="rect"]').click();
	palette.querySelector('[data-popover="stroke"] .zs-pill-btn').click();
	palette.querySelector('[data-color="#ff6666"]').click();
	palette.querySelector('[data-popover="fill"] .zs-pill-btn').click();
	palette.querySelector('[data-fill="#ff6666"]').click();
	assert.equal(JSON.parse(saved.at(-1)).style.fill, "#ff6666");
	assert.equal(JSON.parse(saved.at(-1)).tool, "rect");

	// First Escape closes the open Fill popover without exiting Shapes.
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
	assert.ok(controller.isActive);
	assert.equal(palette.querySelector('[data-popover-panel="fill"]').dataset.open, "false");

	const overlay = iwin.document.querySelector(".zotero-shapes-overlay");
	pointer(iwin, overlay, "pointerdown", 200, 200);
	pointer(iwin, overlay, "pointerup", 300, 300);
	assert.equal(added.length, 1, "filled in its own colour: one annotation");
	assert.equal(added[0].color, "#ff6666");
	assert.ok(added[0].position.paths.length > 10);

	// Cmd+Z forwards undo right inside Shapes mode.
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "z", metaKey: true, bubbles: true, cancelable: true }));
	assert.equal(getUndos(), 1);

	// A polyline half drawn: right-click finishes open, or Escape drops it then second Escape exits.
	palette.querySelector('[data-tool="polyline"]').click();
	pointer(iwin, overlay, "pointerdown", 200, 200);
	pointer(iwin, overlay, "pointerup", 200, 200);
	assert.ok(overlay.querySelector(".zs-vertex"), "vertex handle shown while placing");
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
	assert.ok(controller.isActive);
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
	assert.ok(!controller.isActive);
	assert.ok(getFocused() >= 1, "focus restored to reader view on exit");
	controller.destroy();
});

test("in a reader: keyboard shortcuts, unpinned auto-exit, and Add Text popover & sync", () => {
	const { owin, iwin, reader, added, saved } = fakeReader();
	const controller = new ShapesController(owin, reader);

	// Option+D toggles Shapes on.
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { code: "KeyD", altKey: true, bubbles: true, cancelable: true }));
	assert.ok(controller.isActive);

	// Studio shortcuts: A -> arrow, ] -> width 3, D -> dashed, Q -> unpin.
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }));
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "]", bubbles: true, cancelable: true }));
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "d", bubbles: true, cancelable: true }));
	iwin.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "q", bubbles: true, cancelable: true }));
	const cur = JSON.parse(saved.at(-1));
	assert.equal(cur.tool, "arrow");
	assert.equal(cur.style.width, 3);
	assert.equal(cur.style.dash, "dashed");
	assert.equal(cur.pinned, false);

	// Unpinned: drawing one arrow saves it and exits Shapes mode.
	const overlay = iwin.document.querySelector(".zotero-shapes-overlay");
	pointer(iwin, overlay, "pointerdown", 100, 200);
	pointer(iwin, overlay, "pointerup", 300, 200);
	assert.equal(added.length, 1);
	assert.ok(!controller.isActive, "exited automatically after one shape when unpinned");

	// Re-open, switch Add Text default to Remember mode, then change Zotero's text tool.
	controller.activate();
	const palette = owin.document.getElementById("zotero-shapes-palette");
	palette.querySelector('[data-popover="text"] .zs-pill-btn').click();
	palette.querySelector('[data-text-mode="remember"]').click();
	palette.querySelector('[data-action="use-text"]').click();
	assert.ok(!controller.isActive);
	assert.equal(reader._state.tool.type, "text");

	reader.setTool({ color: "#ff6666", size: 8 });
	assert.deepEqual(JSON.parse(saved.at(-1)).text, { mode: "remember", color: "#ff6666", size: 8 });

	// Cross-tab sync updates this tab's Add Text tool too.
	controller.onSettingsSync(JSON.stringify({ text: { mode: "fixed", color: "#000000", size: 6 } }));
	assert.equal(reader._tools.text.color, "#000000");
	assert.equal(reader._tools.text.size, 6);
	controller.destroy();
});

test("in a reader: a read-only file gets no drawing", () => {
	const { owin, reader } = fakeReader();
	reader._state.readOnly = true;
	const controller = new ShapesController(owin, reader);
	controller.activate();
	assert.ok(!controller.isActive);
	controller.destroy();
});

console.log(`${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
