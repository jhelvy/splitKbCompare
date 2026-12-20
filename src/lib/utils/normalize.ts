// In-browser version of scripts/normalize-svgs.mjs, for the /add page.
//
// Takes any SVG drawing of a keyboard plus two points the user clicked (the
// centres of the right-half J and K keys) and produces a file that follows the
// site's convention (see CLAUDE.md): millimetres, origin at the J key, line art
// in currentColor, ids prefixed with the keyboard id.
//
// Paint is resolved with the browser's own style engine (getComputedStyle), so
// CSS classes, <style> blocks and inherited styles from any editor all work.
// svgo then bakes the transform into the path data and tidies the markup.

import type { Frame } from './overlay';

export interface Point {
	x: number;
	y: number;
}

export interface Upload {
	root: SVGSVGElement; // sanitized, detached; insert into the page to display it
	viewBox: { x: number; y: number; w: number; h: number };
	mmPerUnit: number | null; // from width/height units; null when the file has none
	physical: boolean; // width is in mm, cm, in, pt or pc (not px or unitless)
	unitNote: string;
}

export interface Placement {
	j: Point; // source user units
	k: Point;
	flip: boolean; // drawing is a left half: mirror it into a right half
	rotation: number; // degrees, clockwise, applied after the flip
	scale: number; // mm per source unit
}

type Matrix = [number, number, number, number, number, number];

const SVG_NS = 'http://www.w3.org/2000/svg';
const STROKE_MM = 0.25;
const MM_PER: Record<string, number> = {
	mm: 1,
	cm: 10,
	in: 25.4,
	pt: 25.4 / 72,
	pc: 25.4 / 6,
	px: 25.4 / 96,
	'': 25.4 / 96
};
const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'use', 'text']);
const DROP = new Set(['script', 'style', 'foreignObject', 'image', 'title', 'desc', 'metadata']);
const PAINT_ATTRS = [
	'fill', 'stroke', 'stroke-width', 'stroke-miterlimit', 'stroke-linecap', 'stroke-linejoin',
	'stroke-opacity', 'fill-opacity', 'opacity', 'vector-effect', 'enable-background', 'style', 'class',
	'color', 'stroke-dasharray', 'stroke-dashoffset'
];

// ---- Reading --------------------------------------------------------------

export function parseUpload(text: string): Upload {
	const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
	const root = doc.documentElement;
	if (root.nodeName !== 'svg' || doc.querySelector('parsererror')) {
		throw new Error('Not a readable SVG file');
	}
	sanitize(root);

	const len = (v: string | null) => {
		const m = v?.trim().match(/^([\d.]+(?:e[-+]?\d+)?)\s*([a-z%]*)$/i);
		return m ? { n: parseFloat(m[1]), unit: m[2].toLowerCase() } : null;
	};
	const width = len(root.getAttribute('width'));
	const height = len(root.getAttribute('height'));
	const vbAttr = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
	let viewBox: Upload['viewBox'];
	if (vbAttr?.length === 4 && vbAttr.every(Number.isFinite) && vbAttr[2] > 0 && vbAttr[3] > 0) {
		viewBox = { x: vbAttr[0], y: vbAttr[1], w: vbAttr[2], h: vbAttr[3] };
	} else if (width && height && width.unit !== '%') {
		viewBox = { x: 0, y: 0, w: width.n, h: height.n };
	} else {
		throw new Error('The SVG has neither a viewBox nor a fixed width and height');
	}

	let mmPerUnit: number | null = null;
	let physical = false;
	let unitNote = 'The file gives no physical size, so the scale comes from the key pitch.';
	if (width && width.unit in MM_PER && width.unit !== '%') {
		mmPerUnit = (width.n * MM_PER[width.unit]) / viewBox.w;
		physical = width.unit !== '' && width.unit !== 'px';
		unitNote = physical
			? `The file is ${round(width.n, 2)}${width.unit} wide: 1 unit = ${round(mmPerUnit, 4)} mm.`
			: `The file is ${round(width.n, 2)}px wide; at 96 px/in, 1 unit = ${round(mmPerUnit, 4)} mm. ` +
				`Editors disagree on px (Illustrator uses 72), so check it.`;
	}

	// Display at native units: the viewer maps one source unit to one viewer unit
	root.setAttribute('x', String(viewBox.x));
	root.setAttribute('y', String(viewBox.y));
	root.setAttribute('width', String(viewBox.w));
	root.setAttribute('height', String(viewBox.h));
	root.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`);
	root.setAttribute('overflow', 'visible');
	root.removeAttribute('style');
	return { root: document.importNode(root, true) as unknown as SVGSVGElement, viewBox, mmPerUnit, physical, unitNote };
}

// The file is the user's own, but it is put into the page: strip anything active
function sanitize(root: Element) {
	for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
		if (el !== root && (el.localName === 'script' || el.localName === 'foreignObject')) {
			el.remove();
			continue;
		}
		for (const a of Array.from(el.attributes)) {
			const v = a.value.trim().toLowerCase();
			if (a.name.toLowerCase().startsWith('on')) el.removeAttribute(a.name);
			else if ((a.localName === 'href') && !v.startsWith('#')) el.removeAttribute(a.name);
		}
	}
}

// ---- Placement ------------------------------------------------------------

export function placementMatrix(p: Placement): Matrix {
	const t = (p.rotation * Math.PI) / 180;
	const cos = round(Math.cos(t) * p.scale, 9);
	const sin = round(Math.sin(t) * p.scale, 9);
	// rotate · flip · scale; exact sign symmetry lets svgo bake it into stroked paths
	const [a, b, c, d] = p.flip ? [-cos, -sin, -sin, cos] : [cos, sin, -sin, cos];
	return [a, b, c, d, -(a * p.j.x + c * p.j.y), -(b * p.j.x + d * p.j.y)];
}

export function apply(m: Matrix, pt: Point): Point {
	return { x: m[0] * pt.x + m[2] * pt.y + m[4], y: m[1] * pt.x + m[3] * pt.y + m[5] };
}

// Rotation (degrees) that puts K level with J
export function levelRotation(j: Point, k: Point, flip: boolean): number {
	const vx = (flip ? -1 : 1) * (k.x - j.x);
	const vy = k.y - j.y;
	return round((-Math.atan2(vy, vx) * 180) / Math.PI, 3);
}

// mm per source unit such that J and K are one key pitch apart horizontally (in
// output orientation; vertical offset between them is column stagger, not pitch)
export function pitchScale(j: Point, k: Point, flip: boolean, rotation: number, pitch: number): number {
	const unit = placementMatrix({ j, k, flip, rotation, scale: 1 });
	const dx = Math.abs(apply(unit, k).x);
	return dx > 1e-9 ? pitch / dx : 1;
}

// ---- Snapping -------------------------------------------------------------

export interface Snap {
	point: Point; // centre of the key, source units
	tilt: number; // degrees, -45..45: rotating the drawing by minus this squares the key
	corners: Point[]; // the key's enclosing rectangle, source units
}

const SNAP_PX = 512;

// Find the key under a click: render every outline (fills off, strokes forced to
// 2 px) in a window around the point, flood-fill the enclosed region the click
// is in, and fit the smallest rectangle around it. Works whatever the file's
// structure (separate shapes, one compound path, loose lines).
export async function snapToKey(u: Upload, pt: Point): Promise<Snap | null> {
	const b = u.viewBox;
	let win = u.mmPerUnit ? 50 / u.mmPerUnit : Math.max(b.w, b.h) / 6;
	for (let attempt = 0; attempt < 2; attempt++, win *= 2.5) {
		const region = await regionAt(u, pt, win);
		if (region === 'open') continue;
		if (!region) return null;
		const fit = minAreaRect(region.points);
		const px = win / SNAP_PX; // source units per pixel
		const toSrc = (p: Point): Point => ({ x: region.x0 + p.x * px, y: region.y0 + p.y * px });
		const side = Math.sqrt(fit.area) * px * (u.mmPerUnit ?? 0);
		if (u.mmPerUnit && (side < 6 || side > 60)) return null;
		if (fit.area < 16) return null; // a sliver between lines
		return { point: toSrc(fit.centre), tilt: fit.angle, corners: fit.corners.map(toSrc) };
	}
	return null;
}

let outlineCache: { u: Upload; markup: string } | null = null;

function outlineMarkup(u: Upload): string {
	if (outlineCache?.u === u) return outlineCache.markup;
	const clone = u.root.cloneNode(true) as SVGSVGElement;
	const style = document.createElementNS(SVG_NS, 'style');
	style.textContent =
		'*{fill:none!important;stroke:#000!important;stroke-width:2px!important;' +
		'vector-effect:non-scaling-stroke!important;stroke-dasharray:none!important;opacity:1!important}' +
		'text{display:none!important}';
	clone.appendChild(style);
	for (const a of ['x', 'y', 'width', 'height', 'viewBox']) clone.removeAttribute(a);
	const markup = new XMLSerializer().serializeToString(clone);
	outlineCache = { u, markup };
	return markup;
}

async function regionAt(
	u: Upload,
	pt: Point,
	win: number
): Promise<{ x0: number; y0: number; points: Point[] } | null | 'open'> {
	const x0 = pt.x - win / 2;
	const y0 = pt.y - win / 2;
	const svg = outlineMarkup(u).replace(
		/^<svg\b/,
		`<svg viewBox="${x0} ${y0} ${win} ${win}" width="${SNAP_PX}" height="${SNAP_PX}"`
	);
	const img = new Image();
	img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
	await img.decode();
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = SNAP_PX;
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) return null;
	ctx.drawImage(img, 0, 0, SNAP_PX, SNAP_PX);
	const data = ctx.getImageData(0, 0, SNAP_PX, SNAP_PX).data;

	const N = SNAP_PX;
	const wall = new Uint8Array(N * N);
	for (let i = 0; i < N * N; i++) wall[i] = data[i * 4 + 3] > 40 ? 1 : 0;
	const start = (N >> 1) * N + (N >> 1);
	if (wall[start]) return null; // clicked on a line

	const seen = new Uint8Array(N * N);
	const stack = [start];
	seen[start] = 1;
	const points: Point[] = [];
	while (stack.length) {
		const i = stack.pop()!;
		const x = i % N;
		const y = (i - x) / N;
		if (x === 0 || y === 0 || x === N - 1 || y === N - 1) return 'open';
		let edge = false;
		for (const n of [i - 1, i + 1, i - N, i + N]) {
			if (wall[n]) edge = true;
			else if (!seen[n]) {
				seen[n] = 1;
				stack.push(n);
			}
		}
		if (edge) points.push({ x: x + 0.5, y: y + 0.5 });
	}
	return { x0, y0, points };
}

// Smallest-area rectangle around the points, searched over -45..45 degrees
function minAreaRect(pts: Point[]): { centre: Point; angle: number; area: number; corners: Point[] } {
	let best = { angle: 0, area: Infinity, box: [0, 0, 0, 0] };
	for (let d = -45; d < 45; d += 0.1) {
		const t = (d * Math.PI) / 180;
		const c = Math.cos(t);
		const s = Math.sin(t);
		let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
		for (const p of pts) {
			const x = p.x * c + p.y * s; // rotate by -d
			const y = -p.x * s + p.y * c;
			if (x < x0) x0 = x;
			if (x > x1) x1 = x;
			if (y < y0) y0 = y;
			if (y > y1) y1 = y;
		}
		const area = (x1 - x0) * (y1 - y0);
		if (area < best.area - 1e-6) best = { angle: d, area, box: [x0, y0, x1, y1] };
	}
	const t = (best.angle * Math.PI) / 180;
	const c = Math.cos(t);
	const s = Math.sin(t);
	const back = (x: number, y: number): Point => ({ x: x * c - y * s, y: x * s + y * c }); // rotate by +d
	const [x0, y0, x1, y1] = best.box;
	return {
		centre: back((x0 + x1) / 2, (y0 + y1) / 2),
		angle: round(best.angle, 1),
		area: best.area,
		corners: [back(x0, y0), back(x1, y0), back(x1, y1), back(x0, y1)]
	};
}

// ---- Normalizing ----------------------------------------------------------

export interface NormalizeOptions {
	id: string;
	placement: Placement;
	keepText: boolean;
	outlineFills: boolean; // draw dark filled shapes as outlines instead of solid
	trimLeftOf: number | null; // mm: drop shapes whose centre is left of this x
	frame: Frame;
}

export interface Normalized {
	svg: string; // the complete file
	inner: string; // its children, ready for buildOverlaySvg
	removed: number; // shapes dropped by trimming
}

// `live` is the uploaded root as displayed in the page (computed styles need it in
// the DOM); `ref` as in snapToKey.
export async function normalizeUpload(live: SVGSVGElement, ref: SVGGraphicsElement, opts: NormalizeOptions): Promise<Normalized> {
	const { optimize } = await import('svgo/browser');
	const m = placementMatrix(opts.placement);
	const refInv = ref.getScreenCTM()?.inverse();

	const clone = live.cloneNode(true) as SVGSVGElement;
	let removed = 0;

	// Walk the live tree (for computed styles and positions) beside the clone (to edit)
	const walk = (src: Element, dst: Element, opacity: number, hidden: boolean, inDefs: boolean) => {
		const srcKids = Array.from(src.children);
		const dstKids = Array.from(dst.children);
		srcKids.forEach((s, i) => {
			const d = dstKids[i];
			const name = s.localName;
			if (DROP.has(name)) {
				d.remove();
				return;
			}
			if (name === 'text' && !opts.keepText) {
				d.remove();
				return;
			}
			const cs = getComputedStyle(s);
			const defsLike = inDefs || /^(defs|clipPath|mask|symbol|marker|pattern|linearGradient|radialGradient)$/.test(name);
			const op = opacity * num(cs.opacity, 1);
			const gone = hidden || cs.display === 'none';
			if (!defsLike && (gone || cs.visibility === 'hidden')) {
				d.remove();
				return;
			}
			for (const a of PAINT_ATTRS) d.removeAttribute(a);

			if (SHAPES.has(name) && !defsLike) {
				if (opts.trimLeftOf !== null && refInv && 'getBBox' in s) {
					const g = s as SVGGraphicsElement;
					const screen = g.getScreenCTM();
					if (screen) {
						const bb = g.getBBox();
						const c = new DOMPoint(bb.x + bb.width / 2, bb.y + bb.height / 2).matrixTransform(refInv.multiply(screen));
						if (apply(m, c).x < opts.trimLeftOf) {
							d.remove();
							removed++;
							return;
						}
					}
				}
				let fill = solid(cs.fill, num(cs.fillOpacity, 1) * op) && dark(cs.fill);
				let stroke = solid(cs.stroke, num(cs.strokeOpacity, 1) * op);
				if (fill && opts.outlineFills && name !== 'text') {
					fill = false;
					stroke = true;
				}
				// <use> content inherits from the <use>, whose own paint is left unset
				if (name !== 'use') {
					d.setAttribute('fill', fill ? 'currentColor' : 'none');
					d.setAttribute('stroke', stroke && name !== 'text' ? 'currentColor' : 'none');
				}
			}
			walk(s, d, op, gone, defsLike);
		});
	};
	walk(live, clone, 1, false, false);

	// Wrap in the target coordinate system
	const doc = document.implementation.createDocument(SVG_NS, 'svg', null);
	const out = doc.documentElement;
	const f = opts.frame;
	out.setAttribute('viewBox', `${f.x} ${f.y} ${f.w} ${f.h}`);
	out.setAttribute('width', `${f.w}mm`);
	out.setAttribute('height', `${f.h}mm`);
	out.setAttribute('fill', 'none');
	out.setAttribute('stroke', 'currentColor');
	const g = doc.createElementNS(SVG_NS, 'g');
	g.setAttribute('transform', `matrix(${m.join(' ')})`);
	out.appendChild(g);
	while (clone.firstChild) g.appendChild(doc.importNode(clone.firstChild, true)), clone.removeChild(clone.firstChild);
	const wrapped = new XMLSerializer().serializeToString(doc);

	const tidied = optimize(wrapped, {
		multipass: true,
		floatPrecision: 3,
		plugins: [
			{ name: 'convertShapeToPath', params: { convertArcs: true } },
			{ name: 'preset-default', params: { overrides: { removeUselessStrokeAndFill: { removeNone: true } } } },
			{ name: 'prefixIds', params: { prefix: opts.id, delim: '-' } }
		]
	}).data;
	const svg = optimize(tidied, { floatPrecision: 3, plugins: [finalizeRoot(opts.id)] }).data + '\n';

	const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
	return { svg, inner: parsed.innerHTML, removed };
}

// Same as finalizeRoot in scripts/normalize-svgs.mjs: one line weight, set on the root
function finalizeRoot(id: string) {
	return {
		name: 'finalizeRoot',
		fn: () => ({
			element: {
				enter(node: { name: string; attributes: Record<string, string> }, parent: { type: string }) {
					const a = node.attributes;
					delete a['stroke-width'];
					if (parent.type !== 'root') delete a.xmlns; // left over from moving nodes between documents
					if (node.name === 'svg' && parent.type === 'root') {
						const { viewBox, width, height } = a;
						for (const k of Object.keys(a)) if (!k.startsWith('xmlns')) delete a[k];
						Object.assign(a, {
							viewBox,
							width,
							height,
							'data-kb': id,
							fill: 'none',
							stroke: 'currentColor',
							'stroke-width': String(STROKE_MM),
							'stroke-linecap': 'round',
							'stroke-linejoin': 'round'
						});
					}
				}
			}
		})
	};
}

// Extent of a normalized drawing in mm, measured by the browser
export function drawingBounds(inner: string): DOMRect | null {
	const host = document.createElementNS(SVG_NS, 'svg');
	host.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden');
	host.innerHTML = `<g>${inner}</g>`;
	document.body.appendChild(host);
	try {
		const bb = (host.firstChild as SVGGElement).getBBox();
		return bb.width > 0 || bb.height > 0 ? bb : null;
	} finally {
		host.remove();
	}
}

// ---- Helpers --------------------------------------------------------------

function num(v: string | null | undefined, fallback: number): number {
	const n = parseFloat(v ?? '');
	return Number.isFinite(n) ? n : fallback;
}

function solid(paint: string, opacity: number): boolean {
	return !!paint && paint !== 'none' && opacity > 0;
}

// Dark paints are ink; light ones are background tints (dropped, as in the
// overlays.ai pipeline). Gradients and patterns count as background.
function dark(paint: string): boolean {
	if (paint.startsWith('url(')) return false;
	const m = paint.match(/rgba?\(([^)]+)\)/);
	if (!m) return true;
	const [R, G, B] = m[1].split(/[\s,/]+/).map((v) => parseFloat(v) / 255);
	return 0.2126 * R + 0.7152 * G + 0.0722 * B < 0.5;
}

export function round(n: number, digits: number): number {
	const f = 10 ** digits;
	return Math.round(n * f) / f;
}

export function slugify(name: string): string {
	return name
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
}
