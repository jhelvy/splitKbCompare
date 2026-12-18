// Builds the keyboard overlay as one SVG, used both on screen and for PDF export.
//
// Keyboard SVGs (static/images/svg/{id}.svg, made by scripts/normalize-svgs.mjs)
// share one coordinate system: millimetres, origin at the centre of the
// right-half J key, right half drawn as-is. The left half is a mirror about x = 0.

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
	showLegend?: boolean;
}

// ---- Loading ---------------------------------------------------------------

const cache = new Map<string, Promise<string | null>>();

// Inner markup of a keyboard SVG (its children, without the root <svg>), or null if missing
export function loadKeyboardSvg(id: string): Promise<string | null> {
	let p = cache.get(id);
	if (!p) {
		p = fetch(`/images/svg/${id}.svg`)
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
const FONT_MM = 4;

export function buildOverlaySvg(
	items: OverlayItem[],
	shapes: Map<string, string>,
	opts: OverlayOptions
): string {
	const f = opts.frame ?? FRAME;
	const print = opts.mode === 'print';
	const ink = print ? '#000' : '#fff';
	const font = print ? 'Helvetica, Arial, sans-serif' : 'Exo, sans-serif';

	// Mirroring flips x, so the visible window flips with it
	const vx = opts.half === 'left' ? -(f.x + f.w) : f.x;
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
		(opts.showLegend === false ? '' : legend(items, vx + 6, f.y + 8, font, print)) +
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

// Colour key, top-left. Stays until labels are placed on the drawing itself.
function legend(items: OverlayItem[], x: number, y: number, font: string, print: boolean): string {
	if (items.length === 0) return '';
	const row = FONT_MM * 1.5;
	const rows = items
		.map((it, i) => {
			const yy = y + i * row;
			return (
				`<line x1="${x}" y1="${yy - FONT_MM * 0.35}" x2="${x + 6}" y2="${yy - FONT_MM * 0.35}" ` +
				`stroke="${it.color}" stroke-width="${print ? 0.8 : 1}" stroke-linecap="round"/>` +
				`<text x="${x + 8}" y="${yy}" font-size="${FONT_MM}" font-family="${font}" ` +
				`fill="${print ? '#000' : it.color}">${esc(it.name)}</text>`
			);
		})
		.join('');
	return `<g class="legend">${rows}</g>`;
}

function esc(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
