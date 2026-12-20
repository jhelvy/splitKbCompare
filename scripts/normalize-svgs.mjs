// normalize-svgs.mjs
//
// Turns the raw Illustrator export (source/ai-export, made by
// scripts/illustrator/export-layers.jsx) into the site's keyboard SVGs:
//
//   static/images/svg/{id}.svg
//
// Each output file follows one convention, so keyboards from any source can be
// overlaid without knowing where they came from:
//
//   - Units are millimetres (width/height also in mm, so the file opens at true size).
//   - The origin (0, 0) is the centre of the right-half J key: the "+" crosshair
//     that every keyboard in overlays.ai is aligned on.
//   - Right half only; the left half is drawn by mirroring.
//   - Line art only: no labels, no colours. Strokes and solid marks (e.g. the
//     "R" encoder marks) use currentColor; everything else is unfilled.
//
// Usage: npm run svgs

import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'source/ai-export');
const outDir = path.join(root, 'static/images/svg');

const MM_PER_PT = 25.4 / 72;
const STROKE_MM = 0.25; // default line weight; the site overrides it on screen
const SKIP = new Set(['scale', 'border']); // drawn in code

const r = (n) => Math.round(n * 1000) / 1000;

const manifest = JSON.parse(await readFile(path.join(srcDir, 'manifest.json'), 'utf8'));
const csvIds = await readCsvIds(path.join(root, 'static/data/keyboards.csv'));

// Artboard in document coordinates: [left, top, right, bottom], y pointing up
const [abL, abT, abR, abB] = manifest.artboardRect;
const yUp = abT > abB;
const W = Math.abs(abR - abL);
const H = Math.abs(abT - abB);

await mkdir(outDir, { recursive: true });
for (const f of await readdir(outDir)) if (f.endsWith('.svg')) await unlink(path.join(outDir, f));

const written = [];
const problems = [];

for (const entry of manifest.layers) {
	const id = entry.name;
	if (SKIP.has(id)) continue;
	if (!entry.file) {
		problems.push(`${id}: no SVG exported`);
		continue;
	}
	if (entry.anchors.length !== 1) {
		problems.push(`${id}: expected 1 crosshair, found ${entry.anchors.length}`);
		continue;
	}

	// Crosshair centre in the raw SVG's coordinates (pt, artboard-relative, y down)
	const [ax, ay] = entry.anchors[0].center;
	const cx = ax - abL;
	const cy = yUp ? abT - ay : ay - abT;

	const raw = await readFile(path.join(srcDir, entry.file), 'utf8');
	const inner = raw.slice(raw.indexOf('>', raw.indexOf('<svg')) + 1, raw.lastIndexOf('</svg>'));

	const s = MM_PER_PT;
	const vb = [-cx * s, -cy * s, W * s, H * s].map(r);
	const wrapped =
		`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
		`viewBox="${vb.join(' ')}" width="${vb[2]}mm" height="${vb[3]}mm" fill="none" stroke="currentColor">` +
		`<g transform="matrix(${s} 0 0 ${s} ${r(-cx * s)} ${r(-cy * s)})">${inner}</g></svg>`;

	// Pass 1: settle colours with inheritance (once: it reads the source's paint rules)
	const painted = optimize(wrapped, { plugins: [normalizePaint()] }).data;

	// Pass 2: let svgo bake transforms and tidy. Root paint is declared above, so svgo
	// keeps explicit fill/stroke="none" where it matters (e.g. unstroked "R" marks)
	// and drops shapes with neither.
	const tidied = optimize(painted, {
		multipass: true,
		floatPrecision: 3,
		plugins: [
			{ name: 'convertShapeToPath', params: { convertArcs: true } },
			{ name: 'preset-default', params: { overrides: { removeUselessStrokeAndFill: { removeNone: true } } } },
			{ name: 'prefixIds', params: { prefix: id, delim: '-' } }
		]
	}).data;

	// Pass 3: one line weight for everything, set on the root
	const out = optimize(tidied, {
		floatPrecision: 3,
		plugins: [finalizeRoot(id)]
	}).data;

	await writeFile(path.join(outDir, `${id}.svg`), out + '\n');
	written.push(id);
	if (!csvIds.has(id)) problems.push(`${id}: not in keyboards.csv`);
}

for (const id of csvIds) {
	if (!written.includes(id)) problems.push(`${id}: in keyboards.csv (include=1) but no SVG`);
}

console.log(`Wrote ${written.length} SVGs to ${path.relative(root, outDir)}/`);
if (problems.length) console.log('\n' + problems.map((p) => '  - ' + p).join('\n'));

// ---------------------------------------------------------------------------

// Resolve each shape's effective fill and stroke (following SVG inheritance and
// defaults) and rewrite them as either currentColor or none. Light fills are
// background tints in the source drawings and are dropped, matching the old PNGs.
function normalizePaint() {
	const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
	const STRIP = [
		'stroke-width', 'stroke-miterlimit', 'stroke-linecap', 'stroke-linejoin',
		'stroke-opacity', 'fill-opacity', 'vector-effect', 'enable-background',
		'style', 'fill', 'stroke', 'opacity'
	];
	const stack = [];
	return {
		name: 'normalizePaint',
		fn: () => ({
			element: {
				enter(node) {
					const a = node.attributes;
					// SVG defaults; the root's own paint (added by this script) is not source paint
					const parent = stack[stack.length - 1] ?? {
						fill: '#000', fillOpacity: 1, stroke: 'none', strokeOpacity: 1, opacity: 1
					};
					if (node.name === 'svg') {
						stack.push(parent);
						return;
					}
					const cur = {
						fill: a.fill ?? parent.fill,
						fillOpacity: num(a['fill-opacity'], parent.fillOpacity),
						stroke: a.stroke ?? parent.stroke,
						strokeOpacity: num(a['stroke-opacity'], parent.strokeOpacity),
						opacity: parent.opacity * num(a.opacity, 1)
					};
					stack.push(cur);
					const inClip = node.name === 'clipPath' || stack.some((p) => p.inClip);
					if (node.name === 'clipPath') cur.inClip = true;
					for (const k of STRIP) delete a[k];
					if (!SHAPES.has(node.name) || inClip) return;
					a.fill = solid(cur.fill, cur.fillOpacity * cur.opacity) && dark(cur.fill) ? 'currentColor' : 'none';
					a.stroke = solid(cur.stroke, cur.strokeOpacity * cur.opacity) ? 'currentColor' : 'none';
				},
				exit() {
					stack.pop();
				}
			}
		})
	};
}

function finalizeRoot(id) {
	return {
		name: 'finalizeRoot',
		fn: () => ({
			element: {
				enter(node, parent) {
					const a = node.attributes;
					delete a['stroke-width'];
					if (node.name === 'svg' && parent.type === 'root') {
						const { viewBox, width, height } = a;
						for (const k of Object.keys(a)) if (!k.startsWith('xmlns')) delete a[k];
						Object.assign(a, {
							viewBox, width, height,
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

function num(v, fallback) {
	const n = parseFloat(v);
	return Number.isFinite(n) ? n : fallback;
}

function solid(paint, opacity) {
	return paint && paint !== 'none' && opacity > 0;
}

// Dark paints are ink; light ones (#CCCCCC, #D0D2CD, ...) are background tints
function dark(paint) {
	if (paint === 'currentColor') return true;
	const named = { black: '#000000', white: '#ffffff' };
	const hex = (named[paint] ?? paint).replace('#', '');
	const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
	if (!/^[0-9a-f]{6}$/i.test(full)) return true;
	const [R, G, B] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
	return 0.2126 * R + 0.7152 * G + 0.0722 * B < 0.5;
}

async function readCsvIds(file) {
	const lines = (await readFile(file, 'utf8')).trim().split(/\r?\n/);
	const head = lines[0].split(',');
	const idI = head.indexOf('id');
	const incI = head.indexOf('include');
	return new Set(
		lines.slice(1).map((l) => l.split(',')).filter((c) => c[incI]?.trim() === '1').map((c) => c[idI])
	);
}
