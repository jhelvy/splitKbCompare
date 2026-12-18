// Automatic name labels for the keyboard overlay.
//
// Each keyboard drawing is rasterized onto a 1 mm grid covering the frame. For
// every keyboard we pick anchor points on its own lines that are far from the
// other selected keyboards (so the leader clearly points at *this* outline),
// then place its name in empty space outside the drawings and join the two with
// a straight leader line. Placement is greedy: for each keyboard, try every
// anchor and label position and keep the cheapest, where cost is leader length plus
// penalties for crossing drawings, other leaders and other labels.
//
// Everything here works in *view* coordinates (mm, after mirroring for the left
// half), so label text is never mirrored.

import type { Frame, Half } from './overlay';

export interface Point {
	x: number;
	y: number;
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Label {
	id: string;
	box: Rect; // text box, view coordinates (mm)
	anchor: Point; // point on the keyboard's lines
	attach: Point; // where the leader meets the box
}

export interface LabelInput {
	id: string;
	text: string;
	mask: Uint8Array; // frame.w x frame.h, 1 = drawing in that 1 mm cell (data coordinates)
}

export interface LayoutOptions {
	frame: Frame;
	half: Half;
	fontSize: number; // mm
	measure: (text: string) => number; // text width in mm at fontSize
	reserved?: Rect[]; // areas labels must avoid (scale bar)
}

// ---- Rasterizing -----------------------------------------------------------

const RES = 2; // px per mm when rasterizing; cells are 1 mm
const masks = new Map<string, Promise<Uint8Array | null>>();

// Drop cached grids for a keyboard whose drawing changed (the /add page preview)
export function forgetMask(id: string) {
	for (const key of masks.keys()) if (key.startsWith(`${id}|`)) masks.delete(key);
}

// 1 mm occupancy grid of one keyboard drawing over the frame. Browser only.
export function keyboardMask(id: string, markup: string, frame: Frame): Promise<Uint8Array | null> {
	const key = `${id}|${frame.x},${frame.y},${frame.w},${frame.h}`;
	let p = masks.get(key);
	if (!p) {
		p = rasterize(markup, frame).catch((err) => {
			console.warn(`labels: could not rasterize ${id}`, err);
			return null;
		});
		masks.set(key, p);
	}
	return p;
}

async function rasterize(markup: string, f: Frame): Promise<Uint8Array> {
	const W = f.w * RES;
	const H = f.h * RES;
	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
		`viewBox="${f.x} ${f.y} ${f.w} ${f.h}" width="${W}" height="${H}">` +
		`<g color="#000" fill="none" stroke="currentColor" stroke-width="0.5">${markup}</g></svg>`;
	const img = new Image();
	img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
	await img.decode();
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.drawImage(img, 0, 0, W, H);
	const px = ctx.getImageData(0, 0, W, H).data;

	const mask = new Uint8Array(f.w * f.h);
	for (let y = 0; y < H; y++) {
		for (let x = 0; x < W; x++) {
			if (px[(y * W + x) * 4 + 3] > 40) mask[((y / RES) | 0) * f.w + ((x / RES) | 0)] = 1;
		}
	}
	return mask;
}

// ---- Layout ----------------------------------------------------------------

const CLOSE_MM = 3; // gaps narrower than 2x this count as inside a drawing
const LINE_GAP_MM = 1.2; // minimum gap between a label and any line
const LABEL_GAP_MM = 1; // minimum gap between two labels
const MAX_LEADER_MM = 90;
const STEP_MM = 2; // label position search step
const ANCHORS_PER_KB = 12;
const ANCHOR_SPACING_MM = 8;
const DISTINCT_CAP_MM = 6;

const W_DISTINCT = 4; // reward per mm an anchor is away from other keyboards
const W_CROSS_LINE = 25;
const W_CROSS_LEADER = 200;
const W_CROSS_LABEL = 400;

export function layoutLabels(inputs: LabelInput[], opts: LayoutOptions): Label[] {
	const f = opts.frame;
	const gw = f.w;
	const gh = f.h;
	const n = gw * gh;
	const x0 = opts.half === 'left' ? -(f.x + f.w) : f.x;
	const y0 = f.y;
	if (inputs.length === 0) return [];

	// Per-keyboard masks in view orientation, and how many keyboards cover each cell
	const own = inputs.map((inp) => (opts.half === 'left' ? flipX(inp.mask, gw, gh) : inp.mask));
	const count = new Uint8Array(n);
	for (const m of own) for (let i = 0; i < n; i++) count[i] += m[i];
	const geom = count.map((c) => (c > 0 ? 1 : 0));

	// Where labels may go: outside the drawings (gaps between keys closed) and
	// not too close to a line
	const dGeom = distance(geom, gw, gh);
	const open = new Uint8Array(n);
	floodFromBorder(dGeom, CLOSE_MM, open, gw, gh);
	const dOpen = distance(open, gw, gh);
	const blocked = new Uint8Array(n);
	for (let i = 0; i < n; i++) blocked[i] = dOpen[i] <= CLOSE_MM - 1 && dGeom[i] >= LINE_GAP_MM ? 0 : 1;
	for (const r of opts.reserved ?? []) fillRect(blocked, r, x0, y0, gw, gh, 0);
	// Fallback when nothing is free: only labels and reserved areas block
	const blockedLoose = new Uint8Array(n);
	for (const r of opts.reserved ?? []) fillRect(blockedLoose, r, x0, y0, gw, gh, 0);

	// Anchor candidates per keyboard: own cells, best first by distance to others
	const anchors = own.map((m) => {
		const others = new Uint8Array(n);
		for (let i = 0; i < n; i++) others[i] = count[i] - m[i] > 0 ? 1 : 0;
		const dOthers = distance(others, gw, gh);
		const cells: { i: number; s: number }[] = [];
		for (let i = 0; i < n; i++) if (m[i]) cells.push({ i, s: Math.min(dOthers[i], DISTINCT_CAP_MM) });
		// Tie-break toward cells near open space, so leaders stay short
		cells.sort((a, b) => b.s - a.s || dOpen[a.i] - dOpen[b.i]);
		const picked: { p: Point; s: number }[] = [];
		for (const c of cells) {
			const p = { x: x0 + (c.i % gw) + 0.5, y: y0 + Math.floor(c.i / gw) + 0.5 };
			if (picked.some((q) => Math.hypot(q.p.x - p.x, q.p.y - p.y) < ANCHOR_SPACING_MM)) continue;
			picked.push({ p, s: c.s });
			if (picked.length >= ANCHORS_PER_KB) break;
		}
		return picked;
	});

	// Hardest first: keyboards whose best anchor is least distinctive
	const order = inputs
		.map((_, k) => k)
		.filter((k) => anchors[k].length > 0)
		.sort((a, b) => anchors[a][0].s - anchors[b][0].s);

	const h = opts.fontSize * 1.25;
	const placed: Label[] = [];
	const crossesLine = (a: Point, b: Point) => crossings(geom, a, b, x0, y0, gw, gh);

	for (const k of order) {
		const w = opts.measure(inputs[k].text) + 1;
		const best =
			search(anchors[k], w, h, sat(blocked, gw, gh)) ?? search(anchors[k], w, h, sat(blockedLoose, gw, gh));
		if (!best) continue;
		placed.push({ id: inputs[k].id, ...best });
		const pad = LABEL_GAP_MM;
		const grown = { x: best.box.x - pad, y: best.box.y - pad, w: best.box.w + 2 * pad, h: best.box.h + 2 * pad };
		fillRect(blocked, grown, x0, y0, gw, gh, 0);
		fillRect(blockedLoose, grown, x0, y0, gw, gh, 0);
	}
	return placed;

	function search(cands: { p: Point; s: number }[], w: number, h: number, table: Int32Array) {
		// Stage 1: every free box position near each anchor, scored by length only
		const pool: { box: Rect; anchor: Point; attach: Point; base: number }[] = [];
		const bw = Math.ceil(w);
		const bh = Math.ceil(h);
		for (const { p, s } of cands) {
			const ci = Math.floor(p.x - x0);
			const cj = Math.floor(p.y - y0);
			const r = MAX_LEADER_MM;
			for (let j = Math.max(0, cj - r - bh); j <= Math.min(gh - bh, cj + r); j += STEP_MM) {
				for (let i = Math.max(0, ci - r - bw); i <= Math.min(gw - bw, ci + r); i += STEP_MM) {
					if (rectSum(table, gw, i, j, bw, bh) > 0) continue;
					const box = { x: x0 + i + (bw - w) / 2, y: y0 + j + (bh - h) / 2, w, h };
					const attach = attachPoint(box, p);
					const len = Math.hypot(attach.x - p.x, attach.y - p.y);
					if (len > MAX_LEADER_MM) continue;
					pool.push({ box, anchor: p, attach, base: len - W_DISTINCT * s });
				}
			}
		}
		if (pool.length === 0) return null;

		// Stage 2: full cost for the most promising
		pool.sort((a, b) => a.base - b.base);
		let best: (typeof pool)[number] | null = null;
		let bestCost = Infinity;
		for (const c of pool.slice(0, 400)) {
			let cost = c.base;
			if (cost >= bestCost) break; // penalties only add
			cost += W_CROSS_LINE * crossesLine(c.attach, c.anchor);
			for (const l of placed) {
				if (segmentsCross(c.attach, c.anchor, l.attach, l.anchor)) cost += W_CROSS_LEADER;
				if (segmentHitsRect(c.attach, c.anchor, l.box)) cost += W_CROSS_LABEL;
				if (segmentHitsRect(l.attach, l.anchor, c.box)) cost += W_CROSS_LABEL;
			}
			if (cost < bestCost) {
				bestCost = cost;
				best = c;
			}
		}
		return best && { box: best.box, anchor: best.anchor, attach: best.attach };
	}
}

// Leader end on the box: the side facing the anchor
function attachPoint(b: Rect, a: Point): Point {
	if (a.x < b.x) return { x: b.x, y: b.y + b.h / 2 };
	if (a.x > b.x + b.w) return { x: b.x + b.w, y: b.y + b.h / 2 };
	return { x: Math.min(Math.max(a.x, b.x + 1), b.x + b.w - 1), y: a.y < b.y ? b.y : b.y + b.h };
}

// Number of times the segment a -> b enters a drawn cell, ignoring the last
// stretch next to the anchor b (which is on a line by construction)
function crossings(geom: Uint8Array, a: Point, b: Point, x0: number, y0: number, gw: number, gh: number) {
	const len = Math.hypot(b.x - a.x, b.y - a.y);
	const steps = Math.floor(Math.max(0, len - 1.5) / 0.5);
	let inside = false;
	let n = 0;
	for (let s = 0; s <= steps; s++) {
		const t = (s * 0.5) / (len || 1);
		const i = Math.floor(a.x + (b.x - a.x) * t - x0);
		const j = Math.floor(a.y + (b.y - a.y) * t - y0);
		const on = i >= 0 && j >= 0 && i < gw && j < gh && geom[j * gw + i] === 1;
		if (on && !inside) n++;
		inside = on;
	}
	return n;
}

// ---- Grid helpers ----------------------------------------------------------

function flipX(m: Uint8Array, gw: number, gh: number): Uint8Array {
	const out = new Uint8Array(m.length);
	for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) out[j * gw + i] = m[j * gw + (gw - 1 - i)];
	return out;
}

// Approximate Euclidean distance (mm) to the nearest set cell: 3-4 chamfer
function distance(src: Uint8Array, gw: number, gh: number): Float32Array {
	const INF = 1e9;
	const d = new Float32Array(src.length);
	for (let i = 0; i < src.length; i++) d[i] = src[i] ? 0 : INF;
	const a = 1;
	const b = Math.SQRT2;
	for (let j = 0; j < gh; j++) {
		for (let i = 0; i < gw; i++) {
			const k = j * gw + i;
			let v = d[k];
			if (i > 0) v = Math.min(v, d[k - 1] + a);
			if (j > 0) {
				v = Math.min(v, d[k - gw] + a);
				if (i > 0) v = Math.min(v, d[k - gw - 1] + b);
				if (i < gw - 1) v = Math.min(v, d[k - gw + 1] + b);
			}
			d[k] = v;
		}
	}
	for (let j = gh - 1; j >= 0; j--) {
		for (let i = gw - 1; i >= 0; i--) {
			const k = j * gw + i;
			let v = d[k];
			if (i < gw - 1) v = Math.min(v, d[k + 1] + a);
			if (j < gh - 1) {
				v = Math.min(v, d[k + gw] + a);
				if (i < gw - 1) v = Math.min(v, d[k + gw + 1] + b);
				if (i > 0) v = Math.min(v, d[k + gw - 1] + b);
			}
			d[k] = v;
		}
	}
	return d;
}

// Mark cells reachable from the frame edge through cells farther than `gap` from any line
function floodFromBorder(dGeom: Float32Array, gap: number, out: Uint8Array, gw: number, gh: number) {
	const stack: number[] = [];
	const push = (k: number) => {
		if (!out[k] && dGeom[k] > gap) {
			out[k] = 1;
			stack.push(k);
		}
	};
	for (let i = 0; i < gw; i++) {
		push(i);
		push((gh - 1) * gw + i);
	}
	for (let j = 0; j < gh; j++) {
		push(j * gw);
		push(j * gw + gw - 1);
	}
	while (stack.length) {
		const k = stack.pop()!;
		const i = k % gw;
		if (i > 0) push(k - 1);
		if (i < gw - 1) push(k + 1);
		if (k >= gw) push(k - gw);
		if (k < (gh - 1) * gw) push(k + gw);
	}
}

// Set cells under a view-coordinate rect to 1 (pad extends it)
function fillRect(m: Uint8Array, r: Rect, x0: number, y0: number, gw: number, gh: number, pad: number) {
	const i0 = Math.max(0, Math.floor(r.x - pad - x0));
	const j0 = Math.max(0, Math.floor(r.y - pad - y0));
	const i1 = Math.min(gw - 1, Math.ceil(r.x + r.w + pad - x0) - 1);
	const j1 = Math.min(gh - 1, Math.ceil(r.y + r.h + pad - y0) - 1);
	for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) m[j * gw + i] = 1;
}

// Summed-area table, (gw+1) x (gh+1)
function sat(m: Uint8Array, gw: number, gh: number): Int32Array {
	const t = new Int32Array((gw + 1) * (gh + 1));
	for (let j = 0; j < gh; j++) {
		let row = 0;
		for (let i = 0; i < gw; i++) {
			row += m[j * gw + i];
			t[(j + 1) * (gw + 1) + i + 1] = t[j * (gw + 1) + i + 1] + row;
		}
	}
	return t;
}

function rectSum(t: Int32Array, gw: number, i: number, j: number, w: number, h: number): number {
	const W = gw + 1;
	return t[(j + h) * W + i + w] - t[j * W + i + w] - t[(j + h) * W + i] + t[j * W + i];
}

// ---- Geometry --------------------------------------------------------------

function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
	const o = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
	const d1 = o(c, d, a);
	const d2 = o(c, d, b);
	const d3 = o(a, b, c);
	const d4 = o(a, b, d);
	return d1 * d2 < 0 && d3 * d4 < 0;
}

function segmentHitsRect(a: Point, b: Point, r: Rect): boolean {
	const inside = (p: Point) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
	if (inside(a) || inside(b)) return true;
	const c = [
		{ x: r.x, y: r.y },
		{ x: r.x + r.w, y: r.y },
		{ x: r.x + r.w, y: r.y + r.h },
		{ x: r.x, y: r.y + r.h }
	];
	return c.some((p, i) => segmentsCross(a, b, p, c[(i + 1) % 4]));
}
