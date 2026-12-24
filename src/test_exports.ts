// What test.mjs exercises outside Zotero.
export { ellipse, rectangle, roundedRectangle, smoothCurve } from "./geometry/curves";
export { dashPath } from "./geometry/dash";
export { fillRings } from "./geometry/fill";
export { positions, POSITION_BUDGET } from "./geometry/position";
export { headLength, toInk, trace } from "./geometry/shapes";
export { nearest, snapAngle, snapTargets, squareCorner } from "./geometry/snap";
export { insideRings, segmentDist } from "./geometry/vec";
export { Drawing } from "./reader/drawing";
export { inkAnnotations } from "./reader/commit";
export { PdfView, formatSortIndex } from "./reader/pdf_view";
export { cleanSettings, DEFAULTS } from "./reader/settings";
export { applyTextDefaults, captureTextToolChange } from "./reader/text_defaults";
export { darken } from "./reader/overlay";
export { ShapesController } from "./reader/controller";
