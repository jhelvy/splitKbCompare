# splitKbCompare-static

A fully static SvelteKit port of the [splitKbCompare](https://github.com/jhelvy/splitKbCompare) R Shiny app. Compares split ergonomic keyboard layouts at true scale with no server required — all image processing happens in the browser via the Canvas API.

## Tech Stack

- **SvelteKit** + **TypeScript** — app framework
- **@sveltejs/adapter-static** — outputs pure static files (deployable to GitHub Pages, Netlify, etc.)
- **Canvas API** — image colorization and compositing (replaces R's `magick` library)
- **jsPDF** — overlay PDF export
- No backend, no R, no server

## Folder Structure

```
splitKbCompare-static/
├── src/
│   ├── app.css                         # Global dark theme styles (Exo font, #000 bg, #999 text)
│   ├── app.html                        # HTML shell
│   ├── routes/
│   │   ├── +layout.svelte             # Navbar + footer wrapper for all pages
│   │   ├── +page.svelte               # Root: redirects to /compare
│   │   ├── compare/+page.svelte       # Main page: filters + keyboard list + canvas + print
│   │   ├── keyboards/+page.svelte     # Sortable/searchable data table
│   │   └── about/+page.svelte         # Static about content
│   └── lib/
│       ├── components/
│       │   ├── Navbar.svelte           # Top nav (Compare / Keyboards / About)
│       │   ├── FilterPanel.svelte      # Sidebar filters (range sliders + checkboxes)
│       │   ├── KeyboardList.svelte     # Checkbox list with color dots, sort, select-all
│       │   ├── CanvasOverlay.svelte    # Canvas element + image pre-loading
│       │   ├── PrintControls.svelte    # PDF export (overlay via jsPDF + individual links)
│       │   └── KeyboardsTable.svelte   # Click-to-sort table with search
│       ├── data/
│       │   └── keyboards.ts            # Keyboard type + CSV parser + loadKeyboards()
│       ├── stores/
│       │   └── compareStore.ts         # selectedIds, filterState, sortBy, imageCache
│       └── utils/
│           ├── colors.ts               # 20-color PALETTE array; getKeyboardColor(index)
│           ├── filters.ts              # FilterState type, filterKeyboards(), sortKeyboards()
│           └── canvas.ts               # loadImage(), loadAllImages(), colorizeImage(), composeOverlay()
├── static/
│   ├── data/keyboards.csv              # Keyboard database (62 active rows, 25 columns)
│   └── images/
│       ├── png/                        # Keyboard layout PNGs (white line art on transparent bg)
│       │   ├── scale.png               # Scale bar overlay (always drawn first, white)
│       │   ├── border.png              # Border overlay (always drawn last, white)
│       │   └── {id}.png                # One per keyboard (66 total)
│       └── pdf/
│           ├── a4/{id}.pdf             # Pre-generated A4 PDFs (66 files)
│           └── letter/{id}.pdf         # Pre-generated Letter PDFs (66 files)
├── svelte.config.js                    # adapter-static, fallback: '404.html'
├── package.json
└── tsconfig.json
```

## How It Works

1. **Filter** — `FilterPanel` updates `filterState` store; `filterKeyboards()` in `filters.ts` applies range, one-var, and multi-var filters (AND'd together, matching R logic)
2. **Select** — `KeyboardList` toggles keyboard IDs in `selectedIds` store; color dots use `getKeyboardColor(index)` from the 20-color palette
3. **Overlay** — `CanvasOverlay` pre-loads all PNGs on mount into `imageCache`; `composeOverlay()` in `canvas.ts` draws: black bg → scale (white) → each keyboard (colorized) → border (white)
4. **URL bookmarking** — `/compare` reads `?keyboards=id1;id2` on load and writes it on selection change via `goto()`
5. **Print** — overlay PDF uses `canvas.toDataURL` + jsPDF; individual PDFs link directly to `static/images/pdf/`

## Canvas Compositing

Mirrors R's `image_colorize(opacity=100) + image_mosaic()`:

```typescript
// colorizeImage: replaces all non-transparent pixels with a solid color
ctx.drawImage(img, 0, 0);
ctx.globalCompositeOperation = 'source-atop';
ctx.fillStyle = color;
ctx.fillRect(0, 0, w, h);

// composeOverlay order:
// 1. Fill black
// 2. Draw scale.png colorized #FFFFFF
// 3. For each selected keyboard: colorize with palette color, draw source-over
// 4. Draw border.png colorized #FFFFFF on top
// Optional: ctx.scale(-1,1) + translate for right-half mirror
```

## keyboards.csv Schema

| Column | Description |
|--------|-------------|
| `id` | Unique ID (matches PNG filename) |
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
| `pdf_path_a4`, `pdf_path_letter` | Paths like `/pdf/a4/{id}.pdf` |

## Adding a New Keyboard

1. Add a row to `static/data/keyboards.csv` with `include = 1`
2. Add `static/images/png/{id}.png` — white line art on transparent background
3. Add `static/images/pdf/a4/{id}.pdf` and `static/images/pdf/letter/{id}.pdf`

## Color Palette

Defined in `src/lib/utils/colors.ts`. Index 0 (`#FFFFFF`) is reserved for scale/border overlays. Keyboard colors start at index 1 and wrap around modulo 19.

## Build & Deploy

```bash
npm run dev       # dev server at localhost:5173
npm run build     # outputs static site to build/
npm run preview   # preview the build locally
```

The `build/` directory is pure static files — deploy anywhere (GitHub Pages, Netlify, etc.). For GitHub Pages with a non-root base path, set `kit.paths.base` in `svelte.config.js`.
