# Split Keyboard Compare

[![License: MIT](https://img.shields.io/github/license/jhelvy/splitKbCompare)](LICENSE.md)

**https://jhelvy.github.io/splitKbCompare/**

An interactive tool for comparing the layouts of split mechanical keyboards, built for the community of [ergonomic keyboard](https://www.reddit.com/r/ErgoMechKeyboards/) users. Split keyboards offer an ergonomic solution to many issues that make regular keyboards painful or uncomfortable to use, but finding which keyboard is right for you can be costly and difficult. Most split keyboards come as DIY kits, making it difficult (if not impossible) to compare different keyboard layouts prior to building them. This app offers one solution to this problem.

More comprehensive lists of ergonomic keyboards are available here:

- [mechdb.net](https://mechdb.net/keyboards)
- [awesome-split-keyboards](https://github.com/diimdeep/awesome-split-keyboards)

## Features

- Overlay any number of keyboards at true scale, each in its own color, with name labels placed automatically
- View the right half or the mirrored left half
- Download a true-to-scale vector PDF (Letter or A4) of the overlay, or of any single keyboard, to print and test your hands on
- Filter by number of keys and rows, column stagger, switch type, availability, and features (number row, rotary encoder, wireless, one-piece, open source)
- Share a comparison: the selected keyboards are kept in the URL

## Adding a keyboard

Use the [Add page](https://jhelvy.github.io/splitKbCompare/add). Upload an SVG drawing of the keyboard from any source (an editor export, KLE, ergogen, a PCB outline), then click the centers of its J and K keys. The page scales and aligns the drawing, previews it next to existing keyboards, and opens a GitHub issue with the keyboard's details filled in. Attach the downloaded SVG to the issue and submit it.

## How it works

The site is a fully static [SvelteKit](https://kit.svelte.dev) app: no server, everything runs in the browser.

- Every keyboard is an SVG in `static/images/svg/`, drawn in millimeters with the origin at the center of the right-half J key, so drawings line up without any manual alignment
- The overlay is drawn as SVG; labels and leader lines are placed automatically in open space around the drawings
- PDFs are built in the browser with [jsPDF](https://github.com/parallax/jsPDF) and [svg2pdf.js](https://github.com/yWorks/svg2pdf.js)
- Keyboard data lives in `static/data/keyboards.csv`

See [CLAUDE.md](CLAUDE.md) for the full project layout, the SVG convention, and the CSV schema.

## Run locally

```sh
npm install
npm run dev       # http://localhost:5173
npm run build     # static site in build/
```

Pushes to the default branch are built and published to GitHub Pages by `.github/workflows/deploy.yml`.

## History

The original version (2020) was an R Shiny app that composited PNG images with the magick package. Its code is preserved at the [`r-shiny-final`](https://github.com/jhelvy/splitKbCompare/releases/tag/r-shiny-final) tag.

## Contributing

Feel free to fork this repo and send a PR, or [file an issue](https://github.com/jhelvy/splitKbCompare/issues) if you find a bug.
