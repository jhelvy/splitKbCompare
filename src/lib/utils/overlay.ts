// Builds the keyboard overlay as one SVG, used both on screen and for PDF export.
//
// Keyboard SVGs (static/images/svg/{id}.svg, made by scripts/normalize-svgs.mjs)
// share one coordinate system: millimetres, origin at the centre of the
// right-half J key, right half drawn as-is. The left half is a mirror about x = 0.

import { asset } from '$app/paths';
import { keyboardMask, layoutLabels, type Label, type LabelInput, type Rect } from './labels';

export type Half = 'right' | 'left';

export interface Frame {
	x: number;
	y: number;
	w: number;
	h: number;
}

// Visible area in mm (J-key origin). Matches the overlays.ai artboard, which
// every current keyboard fits inside.
export const FRAME: Frame = { x: -104, y: -83, w: 265, h: 200 };

export interface OverlayItem {
	id: string;
	name: string;
	color: string;
}

export interface OverlayOptions {
	half: Half;
	mode: 'screen' | 'print';
	frame?: Frame;
	labels?: Label[]; // from placeLabels(); none drawn if omitted
}

// ---- Loading ---------------------------------------------------------------

const cache = new Map<string, Promise<string | null>>();

// Inner markup of a keyboard SVG (its children, without the root <svg>), or null if missing
export function loadKeyboardSvg(id: string): Promise<string | null> {
	let p = cache.get(id);
	if (!p) {
		p = fetch(asset(`/images/svg/${id}.svg`))
			.then((res) => (res.ok ? res.text() : null))
			.then((text) => {
				if (!text) return null;
				const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
				const root = doc.documentElement;
				if (root.nodeName !== 'svg') return null;
				return root.innerHTML;
			})
			.catch(() => null);
		cache.set(id, p);
	}
	return p;
}

export async function loadKeyboardSvgs(ids: string[]): Promise<Map<string, string>> {
	const entries = await Promise.all(ids.map(async (id) => [id, await loadKeyboardSvg(id)] as const));
	return new Map(entries.filter((e): e is [string, string] => e[1] !== null));
}

// ---- Building --------------------------------------------------------------

const PRINT_STROKE_MM = 0.25;
const FONT_MM = 4; // scale bar
const LABEL_FONT_MM = 3.5;

const fontFor = (mode: OverlayOptions['mode']) =>
	mode === 'print' ? 'Helvetica, Arial, sans-serif' : 'Exo, sans-serif';

// Left edge of the visible window: mirroring flips x, so the window flips with it
const viewX = (f: Frame, half: Half) => (half === 'left' ? -(f.x + f.w) : f.x);

export function buildOverlaySvg(
	items: OverlayItem[],
	shapes: Map<string, string>,
	opts: OverlayOptions
): string {
	const f = opts.frame ?? FRAME;
	const print = opts.mode === 'print';
	const ink = print ? '#000' : '#fff';
	const font = fontFor(opts.mode);
	const vx = viewX(f, opts.half);
	const vb = `${vx} ${f.y} ${f.w} ${f.h}`;

	const size = print ? ` width="${f.w}mm" height="${f.h}mm"` : '';
	const strokeW = print ? PRINT_STROKE_MM : 0.3;
	// Paint goes on each keyboard's own group, next to its colour: svg2pdf resolves
	// currentColor where it is declared, not where it is used
	const paint =
		`fill="none" stroke="currentColor" stroke-width="${strokeW}" ` +
		`stroke-linecap="round" stroke-linejoin="round"`;
	const keyboards = items
		.filter((it) => shapes.has(it.id))
		.map(
			(it) =>
				`<g class="kb" data-kb="${esc(it.id)}" color="${it.color}" style="color:${it.color}" ${paint}>` +
				shapes.get(it.id) +
				'</g>'
		)
		.join('');

	const mirror = opts.half === 'left' ? ' transform="scale(-1 1)"' : '';

	return (
		`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
		`viewBox="${vb}"${size} class="kb-overlay" preserveAspectRatio="xMinYMin meet">` +
		(print ? '' : `<rect x="${vx}" y="${f.y}" width="${f.w}" height="${f.h}" fill="#000"/>`) +
		`<g${mirror}>${keyboards}</g>` +
		scaleBar(vx + f.w - 10, f.y + f.h - 12, ink, font) +
		labelMarkup(items, opts.labels ?? [], font, print) +
		'</svg>'
	);
}

// 5 cm bar, right end at (xRight, y)
function scaleBar(xRight: number, y: number, ink: string, font: string): string {
	const x0 = xRight - 50;
	const ticks = [0, 1, 2, 3, 4, 5]
		.map((i) => `<line x1="${x0 + i * 10}" y1="${y}" x2="${x0 + i * 10}" y2="${y - (i % 5 === 0 ? 4 : 2.5)}"/>`)
		.join('');
	const text = (x: number, yy: number, s: string) =>
		`<text x="${x}" y="${yy}" text-anchor="middle" font-size="${FONT_MM}" font-family="${font}" fill="${ink}" stroke="none">${s}</text>`;
	return (
		`<g class="scale-bar" stroke="${ink}" stroke-width="0.3" fill="none">` +
		`<line x1="${x0}" y1="${y}" x2="${x0 + 50}" y2="${y}"/>${ticks}` +
		text(x0, y - 5.5, '0') +
		text(x0 + 50, y - 5.5, '5') +
		text(x0 + 25, y + 5.5, 'cm') +
		'</g>'
	);
}

// Area the scale bar occupies (view coordinates), kept free of labels
function scaleBarRect(f: Frame, half: Half): Rect {
	const xRight = viewX(f, half) + f.w - 10;
	const y = f.y + f.h - 12;
	return { x: xRight - 53, y: y - 11, w: 56, h: 18 };
}

// ---- Labels ----------------------------------------------------------------

// Place name labels for the drawn keyboards. Browser only (rasterizes the drawings).
export async function placeLabels(
	items: OverlayItem[],
	shapes: Map<string, string>,
	half: Half,
	mode: OverlayOptions['mode'],
	frame: Frame = FRAME
): Promise<Label[]> {
	const drawn = items.filter((it) => shapes.has(it.id));
	const font = fontFor(mode);
	const [masks] = await Promise.all([
		Promise.all(drawn.map((it) => keyboardMask(it.id, shapes.get(it.id)!, frame))),
		document.fonts?.load(`16px ${font}`).catch(() => undefined)
	]);
	const inputs: LabelInput[] = [];
	drawn.forEach((it, i) => {
		const mask = masks[i];
		if (mask) inputs.push({ id: it.id, text: it.name, mask });
	});
	return layoutLabels(inputs, {
		frame,
		half,
		fontSize: LABEL_FONT_MM,
		measure: textMeasurer(font, LABEL_FONT_MM),
		reserved: [scaleBarRect(frame, half)]
	});
}

function textMeasurer(font: string, sizeMm: number): (text: string) => number {
	const ctx = document.createElement('canvas').getContext('2d');
	if (!ctx) return (t) => t.length * sizeMm * 0.6;
	ctx.font = `100px ${font}`;
	return (t) => (ctx.measureText(t).width / 100) * sizeMm;
}

function labelMarkup(items: OverlayItem[], labels: Label[], font: string, print: boolean): string {
	const color = new Map(items.map((it) => [it.id, it]));
	const out = labels
		.map((l) => {
			const it = color.get(l.id);
			if (!it) return '';
			const textFill = print ? '#000' : it.color;
			return (
				`<g class="label" data-kb="${esc(it.id)}">` +
				`<line class="leader" x1="${r2(l.attach.x)}" y1="${r2(l.attach.y)}" x2="${r2(l.anchor.x)}" y2="${r2(l.anchor.y)}" ` +
				`stroke="${it.color}" stroke-width="${print ? 0.2 : 0.25}" stroke-linecap="round"/>` +
				`<circle cx="${r2(l.anchor.x)}" cy="${r2(l.anchor.y)}" r="0.7" fill="${it.color}" stroke="none"/>` +
				`<text x="${r2(l.box.x + 0.5)}" y="${r2(l.box.y + l.box.h * 0.78)}" font-size="${LABEL_FONT_MM}" ` +
				`font-family="${font}" fill="${textFill}" stroke="none">${esc(it.name)}</text>` +
				'</g>'
			);
		})
		.join('');
	return `<g class="labels">${out}</g>`;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function esc(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
