# Shapes for Zotero

**Clean geometric shapes for Zotero’s PDF reader — saved as ordinary ink annotations.**

Zotero’s built-in Draw tool is freehand only. Shapes adds the missing basics —
lines, arrows, polylines, smooth curves, rectangles (sharp or rounded) and
ellipses, solid, dashed or dotted, outlined or filled — in one minimal floating
bar. It also lets you set a persistent default color and font size for Zotero’s
built-in **Add Text** tool (defaults to black, 6 pt).

No custom data model, no sidebar, no lock-in. Every shape is an ordinary Zotero
**ink annotation**, so it:

- syncs and renders in Zotero’s desktop, web and mobile apps like any ink;
- appears in the annotation sidebar and exports into notes and PDFs;
- moves, resizes, recolours, erases and deletes with Zotero’s own tools;
- undoes with ⌘Z / Ctrl+Z;
- stays put if you uninstall the plugin.

![Shapes floating palette and stroke controls on a PDF](docs/screenshot-shapes.png)

## Install

1. Download `shapes.xpi` from the
   [latest release](https://github.com/ievlevpn/zotero-shapes/releases/latest).
2. In Zotero: **Tools → Plugins → ⚙ → Install Plugin From File…** and pick
   `shapes.xpi`.

Zotero 7 or later. Updates are automatic.

## Use

Click the shapes button in the PDF reader’s toolbar — or press `⌥D` (`Alt+D`) —
to open the floating palette. Drag its left grip to move it anywhere over the
page; double-click the grip to re-center.

| Tool | Key | How |
|---|---|---|
| Line | `L` / `1` | Drag. `Shift`: 15° steps. |
| Arrow | `A` / `2` | Drag. `Shift`: 15° steps. Toggle `→` / `↔` in the stroke popover. |
| Polyline | `P` / `3` | Click each corner. Click the start to close; right-click, double-click, or `Enter` to finish open. |
| Curve | `C` / `4` | Smooth curve through every clicked point. Close or finish like polyline. |
| Rectangle | `R` / `5` | Drag. `Shift`: square. `⌘`/`Ctrl`: from center. `G`: rounded corners. |
| Ellipse | `E` / `6` | Drag. `Shift`: circle. `⌘`/`Ctrl`: from center. |

Quick keys while Shapes is active: `[` / `]` for stroke width, `D` for solid /
dashed / dotted, `F` to toggle fill, `Q` to pin or unpin (unpinned exits after
one shape), `⌘Z` / `Ctrl+Z` to undo, `Esc` to close popovers or exit. While
placing points, `Backspace` removes the last point and `Esc` drops the shape.
Points **snap** to the ends and corners of ink already on the page; hold `Alt`
(`Option`) to place freely.

### Add Text defaults

Zotero resets its **Add Text** tool to yellow, 14 pt on every new tab. Click
**`Aa`** in the palette to set a persistent default color and font size —
applied automatically to every PDF tab on open, even when Shapes is closed:

- **Fixed** *(default: black, 6 pt)* — every new PDF tab starts with this style;
  per-tab tweaks stay local.
- **Last used** — remembers whatever color and size you pick in Zotero’s own Add
  Text toolbar across tabs and restarts.
- **Off** — leaves Zotero’s built-in Add Text defaults untouched.

![Add Text defaults popover in dark mode](docs/screenshot-text-defaults.png)

## How a fill is made of ink

Ink annotations are stroked, never filled. A round-capped stroke covers
everything within half its width of its centre line, so scanlines laid closer
than that merge into a solid fill:

- **Fill matching a solid outline** — one annotation. Scanlines run edge to
  edge; the round caps sit hidden under the outline.
- **Fill in another colour, under a dashed outline, or with no outline** — a
  second annotation inset inside the shape. (Very sharp corners leave a tiny
  sliver a round cap cannot reach.)

Fills are opaque, like all Zotero ink.

## Limits

- **Saved shapes are plain ink**, so Zotero can move, resize and recolour them,
  but not drag an individual corner or curve point afterwards.
- **A fill that cannot hide under its outline is a second annotation**, so it
  moves and undoes separately from its outline.
- **Very dense fills** that would exceed Zotero’s 65,000-character annotation
  sync limit are split into multiple ink annotations.
- **PDFs only:** EPUBs and snapshots have no ink annotations.

## Development

```sh
npm install
npm run typecheck
npm run build     # -> build/content-script.js
node test.mjs     # geometry, drawing tools, Add Text defaults, and fake reader
```

To run from a checkout, create a file named `shapes@ievlevpn.github.io` in
`<profile>/extensions/` containing the absolute path to this directory and
restart Zotero. `./release.sh` builds, tests, tags and publishes.

## License

MIT — see [LICENSE](LICENSE).
