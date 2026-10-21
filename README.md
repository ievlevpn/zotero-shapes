# Shapes for Zotero

**Lines, arrows, polylines, curves, rectangles and ellipses on PDFs in Zotero's
reader, outlined or filled, solid, dashed or dotted.** Zotero's own Draw tool is
freehand only. This plugin adds the shapes, and saves every one of them as an
ordinary Zotero **ink annotation**, so a shape:

- syncs, and shows in Zotero's other apps, like any ink;
- lists in the annotation sidebar, and goes into notes and exports;
- can be moved, resized, recoloured, erased and deleted with Zotero's own tools;
- undoes with ⌘Z / Ctrl+Z;
- stays put if you remove the plugin.

## Install

Download `shapes.xpi` from the
[latest release](https://github.com/ievlevpn/zotero-shapes/releases/latest)
→ Zotero → Tools → Plugins → ⚙ → Install Plugin From File… Updates are automatic.

## Use

The shapes button in the reader's toolbar turns the shape tools on, with a
palette under the toolbar. They stay on until you press Escape, click the
palette's ×, or pick one of Zotero's own tools.

| Tool | How |
|---|---|
| Line | Drag. Shift: 15° steps. |
| Polyline | Click each corner. Click the first corner to close it; double-click or Enter to end it open. |
| Curve | As polyline; the curve is smooth and passes through every point you click. |
| Rectangle | Drag. Shift: square. |
| Ellipse | Drag. Shift: circle. |

While placing points, Backspace takes back the last one and Escape drops the
shape. Points **snap** to the ends and corners of ink already on the page, shown
by a small ring; hold Alt (Option) to place a point freely.

The palette sets the colour (Zotero's eight, and black), the line width, solid,
dashed or dotted, arrowheads at one or both ends of open shapes, and a fill for
closed ones. "No outline" with a fill gives a filled shape with no edge.

What you see while drawing is the ink that will be saved, the same paths.

## How a fill is made of ink

Ink is stroked, never filled. But a stroke with round ends covers everything
within half its width of its centre line, so strokes laid closer together than
that merge into a solid area. A fill is the shape's scanlines, each cut at its
edges.

- **Fill in the outline's colour** — one annotation. The scanlines run edge to
  edge; the round ends that poke past the edge are hidden under the outline,
  exactly, since anything they reach is within half a width of the edge.
- **Fill in another colour, or under a dashed outline, or with no outline** — a
  second annotation, kept wholly inside the shape: on each scanline, whatever
  lies within half a width of any edge is cut out. A round stroke cannot reach
  all the way into a sharp corner, so very sharp corners show a sliver.

Fills are opaque, like all ink, and hide the text under them.

## Limits

- **A shape cannot be edited as a shape later.** Once saved it is ink, so
  Zotero can move, resize and recolour it, but not drag a corner of a rectangle
  or a point of a curve.
- **A fill that is not under an outline of its own colour is a second
  annotation**, so it moves separately from its outline, and undo takes the two
  back one at a time.
- **An annotation's points have to stay under Zotero's sync limit** (65,000
  characters). A shape that would go over, a page-sized fill with a thin
  outline say, is split into several annotations, which then move separately.
- PDFs only: EPUBs and snapshots have no ink annotations.

## Layout

```
bootstrap.js         chrome side: injects build/content-script.js into each
                     reader tab, and keeps the settings in a pref
src/
  main.ts            entry point, inside the reader's window
  geometry/          pure: shapes -> ink paths
    shapes.ts        a shape and its style -> one or two ink annotations
    fill.ts          scanline fill, under an outline or standing alone
    dash.ts          dashes and dots
    curves.ts        ellipses, smooth curves through points
    snap.ts          snapping to points and angles
    position.ts      an ink position, split to fit Zotero's size limit
  reader/
    controller.ts    one tab: the button, the palette, the drawing surfaces
    drawing.ts       what each tool does with presses, moves and keys
    overlay.ts       the drawing surface over a PDF view, and the preview
    pdf_view.ts      screen <-> PDF coordinates, through the reader's own view
    commit.ts        saving through the reader's annotation manager
    palette.ts       the tool bar
    settings.ts      the last tool and style
```

## Development

```sh
npm install
npm run build     # -> build/content-script.js
node test.mjs     # geometry, the drawing tools, and the whole thing in a fake reader
```

To run it from a checkout, create a file named `shapes@ievlevpn.github.io` in
`<profile>/extensions/` containing the absolute path to this directory, then
restart Zotero.

`./release.sh` builds, tests, tags and publishes.

## License

MIT — see [LICENSE](LICENSE).
