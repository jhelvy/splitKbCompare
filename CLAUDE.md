# splitKbCompare-static

A fully static SvelteKit port of the [splitKbCompare](https://github.com/jhelvy/splitKbCompare) R Shiny app. Compares split ergonomic keyboard layouts at true scale with no server required. Keyboards are vector SVGs in millimetres, overlaid in the browser and exported to vector PDF.

## Tech Stack

- **SvelteKit** + **TypeScript** — app framework
- **@sveltejs/adapter-static** — outputs pure static files (deployable to GitHub Pages, Netlify, etc.)
- **Inline SVG** — keyboard overlay (replaces R's `magick` compositing)
- **jsPDF + svg2pdf.js** — true-scale vector PDF export
- **svgo** (dev) — normalizes the Illustrator export into the site's SVGs
- No backend, no R, no server

## Folder Structure

```
splitKbCompare-static/
├── src/
│   ├── app.css                         # Global dark theme styles (Exo font, #000 bg, #999 text)
│   ├── app.html                        # HTML shell
│   ├── routes/
│   │   ├── +layout.svelte             # Navbar + footer wrapper + small-screen notice
│   │   ├── +layout.ts                 # prerender = true (every page is static HTML)
│   │   ├── +page.ts                   # Root: prerendered redirect to /compare
│   │   ├── compare/+page.svelte       # Main page: filters + keyboard list + overlay + print
│   │   ├── keyboards/+page.svelte     # Sortable/searchable data table
│   │   ├── add/+page.svelte           # Add a keyboard: upload SVG, click J/K, download SVG + CSV row
│   │   └── about/+page.svelte         # Static about content
│   └── lib/
│       ├── components/
│       │   ├── Navbar.svelte           # Top nav (Compare / Keyboards / Add / About)
│       │   ├── FilterPanel.svelte      # Sidebar filters (range sliders + checkboxes)
│       │   ├── KeyboardList.svelte     # Checkbox list with color dots, sort, select-all
│       │   ├── SvgOverlay.svelte       # Inline SVG overlay of the selected keyboards
│       │   ├── PrintControls.svelte    # Right/left view toggle + PDF export (overlay + individual)
│       │   ├── SvgPicker.svelte        # /add: shows an uploaded SVG (shadow DOM), zoom/pan, click to pick points
│       │   └── KeyboardsTable.svelte   # Click-to-sort table with search
│       ├── data/
│       │   └── keyboards.ts            # Keyboard type + CSV parser + loadKeyboards()
│       ├── stores/
│       │   └── compareStore.ts         # selectedIds, filterState, sortBy, half
│       └── utils/
│           ├── colors.ts               # 20-color PALETTE array; getKeyboardColor(index)
│           ├── filters.ts              # FilterState type, filterKeyboards(), sortKeyboards()
│           ├── overlay.ts              # loadKeyboardSvg(s)(), placeLabels(), buildOverlaySvg(), FRAME
│           ├── labels.ts               # Automatic name-label + leader placement (raster grid, greedy)
│           ├── normalize.ts            # /add: in-browser normalization (paint, J/K placement, key snapping, svgo)
│           └── pdf.ts                  # buildOverlayPdf(): true-scale vector PDF
├── static/
│   ├── data/keyboards.csv              # Keyboard database (63 active rows)
│   ├── favicon.svg                     # Site icon (also the navbar logo)
│   └── images/svg/{id}.svg             # Keyboard drawings (generated: npm run svgs, or from /add)
├── scripts/
│   ├── illustrator/export-layers.jsx   # Illustrator: export each keyboard group in overlays.ai
│   └── normalize-svgs.mjs              # npm run svgs: source/ai-export -> static/images/svg
├── source/
│   ├── overlays.ai                     # Illustrator master of all drawings (after the repo merge, see DEPLOY.md)
│   ├── raw/                            # Original source drawings per keyboard (after the repo merge)
│   └── ai-export/                      # Raw Illustrator export (svg/*.svg + manifest.json)
├── .github/
│   ├── workflows/deploy.yml            # Build + publish to GitHub Pages on push
│   └── ISSUE_TEMPLATE/add-keyboard.md  # Points people to the /add page
├── DEPLOY.md                           # Plan for replacing the R Shiny app in jhelvy/splitKbCompare
├── svelte.config.js                    # adapter-static, fallback: '404.html', paths.base from BASE_PATH
├── package.json
└── tsconfig.json
```

## How It Works

1. **Filter** — `FilterPanel` updates `filterState` store; `filterKeyboards()` in `filters.ts` applies range, one-var, and multi-var filters (AND'd together, matching R logic)
2. **Select** — `KeyboardList` toggles keyboard IDs in `selectedIds` store; color dots use `getKeyboardColor(index)` from the 20-color palette
3. **Overlay** — `SvgOverlay` fetches `/images/svg/{id}.svg` for the selected keyboards (cached) and renders `buildOverlaySvg()` from `overlay.ts`: each keyboard is a `<g>` coloured via `color`/`currentColor`, mirrored with `scale(-1 1)` for the left half, plus name labels and a 5 cm scale bar
4. **URL bookmarking** — `/compare` reads `?keyboards=id1;id2` on load and writes it on selection change via `goto()`
5. **Labels** — `placeLabels()` rasterizes each drawing to a 1 mm grid over `FRAME` (cached per keyboard), then `layoutLabels()` in `labels.ts` picks anchor points on each keyboard's lines far from the other keyboards and places the name in open space outside the drawings (gaps between keys count as inside), joined by a straight leader. Greedy, hardest keyboard first; cost = leader length + penalties for crossing lines, leaders and labels. Runs in view coordinates, so text is never mirrored; re-runs on selection/half change and separately for print (different font)
6. **Print** — `buildOverlayPdf()` renders the same SVG (print mode) with svg2pdf.js, frame 265×200 mm centred on a landscape A4/Letter page at true scale; individual PDFs use the same function with one keyboard

## Keyboard SVG Convention

Every `static/images/svg/{id}.svg` follows one convention, so drawings from any source overlay without per-keyboard alignment:

- Units are millimetres; `width`/`height` in mm, so the file opens at true size
- Origin (0, 0) is the centre of the **right-half J key** (the `+` crosshair in overlays.ai)
- Right half only; the left half is drawn by mirroring about x = 0
- Line art only: no labels (placed at runtime), no colours. `stroke="currentColor"`; solid marks (e.g. "R" encoder marks) use `fill="currentColor"`; light background fills are dropped
- Ids inside a file are prefixed with the keyboard id (safe to inline several together)

`FRAME` in `overlay.ts` (x −104…161, y −83…117 mm) is the visible area; all current keyboards fit inside it.

## Regenerating SVGs from overlays.ai

1. Open `source/overlays.ai` in Illustrator (until the repo merge it is `images/overlays.ai` in jhelvy/splitKbCompare). Each keyboard is a group in layer `main`, aligned on the shared `+` crosshair, with its name label and leader line as separate objects
2. File > Scripts > Other Script… → `scripts/illustrator/export-layers.jsx` (writes `source/ai-export/`; the .ai is not modified)
3. `npm run svgs` — converts to the convention above and reports CSV/SVG mismatches

## keyboards.csv Schema

| Column | Description |
|--------|-------------|
| `id` | Unique ID (matches `static/images/svg/{id}.svg`) |
| `name` | Display name |
| `include` | 1 = active, 0 = archived |
| `nKeysMin`, `nKeysMax` | Key count range |
| `numRows` | Number of rows |
| `hasNumRow`, `hasFuncRow` | Number/function row flags |
| `colStagger` | `Aggressive` / `Moderate` / `None` |
| `rowStagger` | Row stagger flag |
| `rotaryEncoder`, `wireless`, `onePiece` | Feature flags |
| `mxCompatible`, `chocV1`, `chocV2` | Switch compatibility |
| `diy`, `prebuilt` | Availability |
| `openSource` | Open source flag |
| `url_source`, `url_store` | External links (`NA` = empty) |

## Adding a New Keyboard

1. Add a row to `static/data/keyboards.csv` with `include = 1`
2. Add `static/images/svg/{id}.svg` following the convention above. Either use the `/add` page or add a group to overlays.ai and regenerate

### The /add page

- Upload any SVG (editor export, KLE, ergogen, PCB outline). `parseUpload()` sanitizes it (no scripts, event handlers or external links) and reads its physical size from `width`/`height` units when present (mm/cm/in/pt/pc; px is assumed 96/in and flagged)
- The user clicks the right-half J and K key centres (or F and D with "left half", which mirrors). `snapToKey()` renders all outlines around the click, flood-fills the enclosed region and fits a minimum-area rectangle: key centre plus tilt, whatever the file's structure. The drawing is rotated to square the J key by default
- Scale: file units, or a key pitch (19.05 MX / 18 Choc / custom) applied to the J→K horizontal distance (the vertical offset is column stagger)
- `normalizeUpload()` resolves paint with `getComputedStyle` (classes, `<style>`, inheritance), applies the same dark-ink/light-tint rule as `normalize-svgs.mjs`, optionally trims shapes left of an x in mm (files with both halves) and draws fills as outlines, then runs svgo (browser build) to bake the transform and prefix ids
- Output: `{id}.svg` download, the CSV row (columns from the live CSV header), and a prefilled GitHub issue (`REPO` constant in the page)

## Color Palette

Defined in `src/lib/utils/colors.ts`. Index 0 (`#FFFFFF`) is unused by keyboards. Keyboard colors start at index 1 and wrap around modulo 19.

## Build & Deploy

```bash
npm run dev       # dev server at localhost:5173
npm run build     # outputs static site to build/
npm run preview   # preview the build locally
npm run social-card  # redraw static/social-card.png (link preview image) from the keyboard SVGs
```

The `build/` directory is pure static files, every page prerendered. GitHub Pages serves it under the repo name, so the deploy workflow builds with `BASE_PATH=/<repo>` (read into `kit.paths.base`); local dev and preview use the root. In code, never hard-code root paths: use `asset('/data/…')` for files in `static/` and `resolve('/compare')` for routes (both from `$app/paths`).

`.github/workflows/deploy.yml` runs `npm run check` and `npm run build` on every push to `main`/`master` and publishes with `actions/deploy-pages` (repo setting: Pages source = GitHub Actions). See `DEPLOY.md` for the one-time move into jhelvy/splitKbCompare.
