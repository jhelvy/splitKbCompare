<script lang="ts">
	// Shows an uploaded SVG and lets the user click points on it (the J and K key
	// centres). Zoom with the wheel, pan by dragging. The drawing lives in a shadow
	// root so any <style> inside the file cannot restyle the rest of the site.
	import { onMount, onDestroy, createEventDispatcher } from 'svelte';
	import { snapToKey, type Point, type Snap, type Upload } from '$lib/utils/normalize';

	export let upload: Upload | null = null;
	export let j: Point | null = null;
	export let k: Point | null = null;
	export let snap = true;
	export let highlight: (Snap | null)[] = []; // snapped keys, outlined
	// Vertical line at x = trim.x mm in the output, drawn back in source units
	export let trim: { toSource: (p: Point) => Point; x: number } | null = null;

	const dispatch = createEventDispatcher<{ pick: { point: Point; snap: Snap | null } }>();
	const NS = 'http://www.w3.org/2000/svg';

	let host: HTMLDivElement;
	let viewer: SVGSVGElement;
	let srcLayer: SVGGElement;
	let marks: SVGGElement;
	let view = { x: 0, y: 0, w: 100, h: 100 };
	let mounted: Upload | null = null;
	let ro: ResizeObserver | null = null;
	let size = 0; // bumps on resize so marks redraw at the right pixel size

	// For normalizeUpload/snapToKey: an element whose user space is the source's
	export const refElement = () => viewer;

	onMount(() => {
		const shadow = host.attachShadow({ mode: 'open' });
		shadow.innerHTML =
			`<style>:host{display:block} svg.viewer{display:block;width:100%;height:100%;background:#fff;` +
			`cursor:crosshair;touch-action:none;user-select:none}</style>` +
			`<svg class="viewer" xmlns="${NS}"><g class="src"></g><g class="marks"></g></svg>`;
		viewer = shadow.querySelector('svg')!;
		srcLayer = shadow.querySelector('g.src')!;
		marks = shadow.querySelector('g.marks')!;
		viewer.addEventListener('wheel', onWheel, { passive: false });
		viewer.addEventListener('pointerdown', onDown);
		ro = new ResizeObserver(() => (size += 1));
		ro.observe(host);
	});

	onDestroy(() => ro?.disconnect());

	$: if (viewer && upload !== mounted) mount(upload);
	$: if (viewer) drawMarks(j, k, highlight, trim, view, size);

	function mount(u: Upload | null) {
		srcLayer.replaceChildren();
		mounted = u;
		if (!u) return;
		srcLayer.appendChild(u.root);
		fit();
	}

	export function fit() {
		if (!mounted) return;
		const b = mounted.viewBox;
		const pad = Math.max(b.w, b.h) * 0.03;
		view = { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
		viewer?.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
	}

	function toSource(clientX: number, clientY: number): Point | null {
		const ctm = viewer.getScreenCTM();
		if (!ctm) return null;
		const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
		return { x: p.x, y: p.y };
	}

	function setView(v: typeof view) {
		view = v;
		viewer.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
	}

	function onWheel(e: WheelEvent) {
		if (!mounted) return;
		e.preventDefault();
		const p = toSource(e.clientX, e.clientY);
		if (!p) return;
		const f = Math.exp(e.deltaY * 0.0015);
		setView({
			x: p.x - (p.x - view.x) * f,
			y: p.y - (p.y - view.y) * f,
			w: view.w * f,
			h: view.h * f
		});
	}

	function onDown(e: PointerEvent) {
		if (!mounted || e.button !== 0) return;
		const start = { x: e.clientX, y: e.clientY };
		const v0 = { ...view };
		const ctm = viewer.getScreenCTM();
		const unitsPerPx = ctm ? 1 / ctm.a : 1;
		let dragged = false;
		try {
			viewer.setPointerCapture(e.pointerId);
		} catch {
			// synthetic events have no active pointer; capture is only a nicety
		}
		const move = (ev: PointerEvent) => {
			const dx = ev.clientX - start.x;
			const dy = ev.clientY - start.y;
			if (!dragged && Math.hypot(dx, dy) < 4) return;
			dragged = true;
			viewer.style.cursor = 'grabbing';
			setView({ ...v0, x: v0.x - dx * unitsPerPx, y: v0.y - dy * unitsPerPx });
		};
		const up = async (ev: PointerEvent) => {
			viewer.removeEventListener('pointermove', move);
			viewer.removeEventListener('pointerup', up);
			viewer.style.cursor = '';
			if (dragged) return;
			const p = toSource(ev.clientX, ev.clientY);
			if (!p) return;
			const u = mounted;
			const s = snap && u ? await snapToKey(u, p).catch(() => null) : null;
			if (u !== mounted) return;
			dispatch('pick', { point: s ? s.point : p, snap: s });
		};
		viewer.addEventListener('pointermove', move);
		viewer.addEventListener('pointerup', up);
	}

	function el(name: string, attrs: Record<string, string | number>): SVGElement {
		const e = document.createElementNS(NS, name);
		for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v));
		return e;
	}

	function drawMarks(
		jp: Point | null,
		kp: Point | null,
		hl: (Snap | null)[],
		tr: typeof trim,
		_v: typeof view,
		_s: number
	) {
		marks.replaceChildren();
		if (!mounted) return;
		const ctm = viewer.getScreenCTM();
		const u = ctm ? 1 / ctm.a : view.w / 500; // source units per screen px
		const line = { 'vector-effect': 'non-scaling-stroke', fill: 'none' };

		for (const h of hl) {
			if (!h) continue;
			const pts = h.corners.map((p) => `${p.x},${p.y}`).join(' ');
			marks.appendChild(el('polygon', { ...line, points: pts, stroke: '#46a0f0', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
		}

		if (tr) {
			const a = tr.toSource({ x: tr.x, y: -1000 });
			const b = tr.toSource({ x: tr.x, y: 1000 });
			marks.appendChild(el('line', { ...line, x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#f58231', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }));
		}

		if (jp && kp) {
			marks.appendChild(el('line', { ...line, x1: jp.x, y1: jp.y, x2: kp.x, y2: kp.y, stroke: '#888', 'stroke-width': 1 }));
		}
		const marker = (p: Point, color: string, label: string) => {
			const r = 9 * u;
			marks.appendChild(el('circle', { ...line, cx: p.x, cy: p.y, r, stroke: color, 'stroke-width': 2 }));
			marks.appendChild(el('line', { ...line, x1: p.x - 1.6 * r, y1: p.y, x2: p.x + 1.6 * r, y2: p.y, stroke: color, 'stroke-width': 1 }));
			marks.appendChild(el('line', { ...line, x1: p.x, y1: p.y - 1.6 * r, x2: p.x, y2: p.y + 1.6 * r, stroke: color, 'stroke-width': 1 }));
			const t = el('text', {
				x: p.x + 1.3 * r,
				y: p.y - 1.3 * r,
				'font-size': 14 * u,
				'font-family': 'Exo, sans-serif',
				'font-weight': 700,
				fill: color
			});
			t.textContent = label;
			marks.appendChild(t);
		};
		if (jp) marker(jp, '#E6194B', 'J');
		if (kp) marker(kp, '#3C8C4B', 'K');
	}
</script>

<div class="picker" bind:this={host}></div>

<style>
	.picker {
		width: 100%;
		height: 100%;
		min-height: 300px;
		border: 1px solid #333;
	}
</style>
