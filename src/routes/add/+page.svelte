<script lang="ts">
	// Add a keyboard: upload any SVG drawing, click the J and K keys, and get a file
	// in the site's convention (mm, J-key origin) plus its keyboards.csv row.
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import { trackEvent } from '$lib/utils/analytics';
	import SvgPicker from '$lib/components/SvgPicker.svelte';
	import {
		parseUpload,
		placementMatrix,
		apply,
		levelRotation,
		pitchScale,
		normalizeUpload,
		drawingBounds,
		round,
		slugify,
		type Point,
		type Snap,
		type Upload,
		type Placement,
		type Normalized
	} from '$lib/utils/normalize';
	import { FRAME, buildOverlaySvg, loadKeyboardSvg, placeLabels, type OverlayItem } from '$lib/utils/overlay';
	import { forgetMask } from '$lib/utils/labels';
	import { loadKeyboards, type Keyboard } from '$lib/data/keyboards';
	import { getKeyboardColor } from '$lib/utils/colors';

	const REPO = 'jhelvy/splitKbCompare';
	const PREVIEW_ID = '__new';
	const PITCH = { mx: 19.05, choc: 18 } as const;

	// ---- Source ----
	let upload: Upload | null = null;
	let fileName = '';
	let error = '';
	let picker: SvgPicker;
	let dragging = false;

	// ---- Placement ----
	let j: Point | null = null;
	let k: Point | null = null;
	let jSnap: Snap | null = null;
	let kSnap: Snap | null = null;
	let picking: 'j' | 'k' | null = 'j';
	let snap = true;
	let flip = false;
	let rotation = 0;
	let scaleMode: 'mx' | 'choc' | 'custom' | 'file' = 'mx';
	let customPitch = 19.05;
	let keepText = false;
	let outlineFills = false;
	let trimOn = false;
	let trimX = -60;

	// ---- Output ----
	let result: Normalized | null = null;
	let bounds: DOMRect | null = null;
	let working = false;
	let normError = '';
	let previewMarkup = '';
	let compareIds: string[] = ['corne'];
	let keyboards: Keyboard[] = [];
	let csvHeader: string[] = [];
	let existingIds = new Set<string>();

	// ---- Details ----
	let name = '';
	let idInput = '';
	let idTouched = false;
	let meta: Record<string, string | number> = {
		nKeysMin: '',
		nKeysMax: '',
		numRows: 3,
		colStagger: 'Moderate',
		hasNumRow: 0,
		hasFuncRow: 0,
		rowStagger: 0,
		rotaryEncoder: 0,
		wireless: 0,
		onePiece: 0,
		diy: 1,
		prebuilt: 0,
		mxCompatible: 1,
		chocV1: 0,
		chocV2: 0,
		mxSpacing: 1,
		chocSpacing: 0,
		openSource: 1,
		url_source: '',
		url_store: ''
	};
	const FLAGS: [string, string][] = [
		['hasNumRow', 'Number row'],
		['hasFuncRow', 'Function row'],
		['rowStagger', 'Row stagger'],
		['rotaryEncoder', 'Rotary encoder'],
		['wireless', 'Wireless'],
		['onePiece', 'One piece'],
		['diy', 'DIY'],
		['prebuilt', 'Prebuilt'],
		['openSource', 'Open source'],
		['mxCompatible', 'MX switches'],
		['chocV1', 'Choc v1'],
		['chocV2', 'Choc v2'],
		['mxSpacing', 'MX spacing'],
		['chocSpacing', 'Choc spacing']
	];

	onMount(async () => {
		const [kbs, text] = await Promise.all([
			loadKeyboards(),
			fetch(asset('/data/keyboards.csv')).then((r) => r.text())
		]);
		keyboards = [...kbs].sort((a, b) => a.name.localeCompare(b.name));
		const lines = text.trim().split(/\r?\n/);
		csvHeader = lines[0].split(',').map((h) => h.trim());
		existingIds = new Set(lines.slice(1).map((l) => l.split(',')[0].trim()));
	});

	// ---- Upload ----

	async function readFile(file: File | undefined) {
		if (!file) return;
		error = '';
		try {
			const u = parseUpload(await file.text());
			upload = u;
			fileName = file.name;
			j = k = null;
			jSnap = kSnap = null;
			picking = 'j';
			rotation = 0;
			result = null;
			previewMarkup = '';
			if (!name) {
				name = file.name.replace(/\.svg$/i, '').replace(/[-_]+/g, ' ');
			}
			scaleMode = u.physical ? 'file' : 'mx';
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	function onPick(e: CustomEvent<{ point: Point; snap: Snap | null }>) {
		const { point, snap: s } = e.detail;
		if (picking === 'j') {
			j = point;
			jSnap = s;
			picking = k ? null : 'k';
		} else if (picking === 'k') {
			k = point;
			kSnap = s;
			picking = null;
		}
	}

	// ---- Placement ----

	$: pitch = scaleMode === 'mx' ? PITCH.mx : scaleMode === 'choc' ? PITCH.choc : customPitch;
	$: scale =
		!upload || !j || !k
			? null
			: scaleMode === 'file'
				? upload.mmPerUnit
				: pitchScale(j, k, flip, rotation, pitch);
	$: placement = upload && j && k && scale ? ({ j, k, flip, rotation, scale } as Placement) : null;
	$: matrix = placement ? placementMatrix(placement) : null;
	$: kMm = matrix && k ? apply(matrix, k) : null;
	$: toSource = matrix ? inverse(matrix) : null;

	function inverse(m: number[]) {
		const det = m[0] * m[3] - m[1] * m[2];
		return (p: Point): Point => {
			const x = p.x - m[4];
			const y = p.y - m[5];
			return { x: (m[3] * x - m[2] * y) / det, y: (-m[1] * x + m[0] * y) / det };
		};
	}

	function level() {
		if (j && k) rotation = levelRotation(j, k, flip);
	}

	// Rotate so the J key's outline is square to the axes
	let squareToJ = true;
	let tilt: number | null = null;
	function square(..._deps: unknown[]) {
		tilt = jSnap ? jSnap.tilt : null;
		if (tilt !== null) rotation = flip ? tilt : -tilt;
	}
	$: if (squareToJ && jSnap) square(flip);

	// ---- Normalize (debounced) ----

	$: id = idTouched ? slugify(idInput) : slugify(name);
	$: outId = id || 'keyboard';
	let timer: ReturnType<typeof setTimeout> | undefined;
	let request = 0;
	$: schedule(placement, keepText, outlineFills, trimOn, trimX, outId);

	function schedule(..._deps: unknown[]) {
		clearTimeout(timer);
		if (!placement || !upload) {
			result = null;
			return;
		}
		timer = setTimeout(run, 150);
	}

	async function run() {
		if (!placement || !upload || !picker) return;
		const req = ++request;
		working = true;
		normError = '';
		try {
			const r = await normalizeUpload(upload.root, picker.refElement(), {
				id: outId,
				placement,
				keepText,
				outlineFills,
				trimLeftOf: trimOn ? trimX : null,
				frame: FRAME
			});
			if (req !== request) return;
			result = r;
			bounds = drawingBounds(r.inner);
		} catch (e) {
			if (req === request) normError = e instanceof Error ? e.message : String(e);
		} finally {
			if (req === request) working = false;
		}
	}

	// ---- Preview ----

	let previewRequest = 0;
	$: refreshPreview(result, compareIds, name);

	async function refreshPreview(r: Normalized | null, ids: string[], label: string) {
		if (!r) {
			previewMarkup = '';
			return;
		}
		const req = ++previewRequest;
		const items: OverlayItem[] = [{ id: PREVIEW_ID, name: label || 'New keyboard', color: '#FFFFFF' }];
		const shapes = new Map<string, string>([[PREVIEW_ID, r.inner]]);
		for (const [i, cid] of ids.entries()) {
			const kb = keyboards.find((x) => x.id === cid);
			const inner = await loadKeyboardSvg(cid);
			if (!inner) continue;
			items.push({ id: cid, name: kb?.name ?? cid, color: getKeyboardColor(i) });
			shapes.set(cid, inner);
		}
		forgetMask(PREVIEW_ID);
		const labels = await placeLabels(items, shapes, 'right', 'screen');
		if (req !== previewRequest) return;
		const axes =
			`<g stroke="#666" stroke-width="0.2" stroke-dasharray="1.5 1.5" fill="none">` +
			`<line x1="0" y1="${FRAME.y}" x2="0" y2="${FRAME.y + FRAME.h}"/>` +
			`<line x1="${FRAME.x}" y1="0" x2="${FRAME.x + FRAME.w}" y2="0"/></g>`;
		// Guides go just above the black background, under the drawings
		previewMarkup = buildOverlaySvg(items, shapes, { half: 'right', mode: 'screen', labels }).replace(
			'fill="#000"/>',
			`fill="#000"/>${axes}`
		);
	}

	function addCompare(e: Event) {
		const sel = e.currentTarget as HTMLSelectElement;
		if (sel.value && !compareIds.includes(sel.value)) compareIds = [...compareIds, sel.value];
		sel.value = '';
	}

	// ---- Checks ----

	$: outside =
		bounds &&
		(bounds.x < FRAME.x ||
			bounds.y < FRAME.y ||
			bounds.x + bounds.width > FRAME.x + FRAME.w ||
			bounds.y + bounds.height > FRAME.y + FRAME.h);
	$: pitchOff =
		scaleMode === 'file' && kMm && !nearPitch(Math.abs(kMm.x)) ? Math.abs(kMm.x) : null;
	const nearPitch = (dx: number) => Object.values(PITCH).some((p) => Math.abs(dx - p) / p < 0.03);
	$: idClash = id && existingIds.has(id);
	$: missingKeys = meta.nKeysMin === '' || meta.nKeysMax === '' || meta.nKeysMin == null || meta.nKeysMax == null;

	// ---- Export ----

	$: csvRow = buildRow(csvHeader, id, name, meta);

	function buildRow(header: string[], kid: string, kname: string, m: typeof meta): string {
		const v: Record<string, string | number> = {
			...m,
			id: kid,
			name: kname,
			include: 1,
			url_source: m.url_source || 'NA',
			url_store: m.url_store || 'NA',
		};
		return header
			.map((h) => {
				const s = String(v[h] ?? '');
				return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
			})
			.join(',');
	}

	function download() {
		if (!result) return;
		const url = URL.createObjectURL(new Blob([result.svg], { type: 'image/svg+xml' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = `${outId}.svg`;
		a.click();
		trackEvent('add-download-svg', outId);
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	$: issueUrl =
		`https://github.com/${REPO}/issues/new?labels=${encodeURIComponent('add keyboard')}` +
		`&title=${encodeURIComponent(`Add keyboard: ${name || outId}`)}` +
		`&body=${encodeURIComponent(issueBody(csvRow, placement, scaleMode, pitch, flip, outlineFills, trimOn, trimX, fileName))}`;

	// Arguments after `row` are listed so Svelte rebuilds the link when they change
	function issueBody(row: string, ..._deps: unknown[]) {
		const how = placement
			? `J = (${round(placement.j.x, 2)}, ${round(placement.j.y, 2)}), K = (${round(placement.k.x, 2)}, ` +
				`${round(placement.k.y, 2)}) in source units; rotation ${placement.rotation}°; ` +
				`${round(placement.scale, 5)} mm/unit (${scaleMode === 'file' ? 'file units' : `${pitch} mm pitch`})` +
				(flip ? '; mirrored from a left half' : '') +
				(outlineFills ? '; fills drawn as outlines' : '') +
				(trimOn ? `; trimmed left of x = ${trimX} mm` : '')
			: '';
		return (
			`I'd like to add the **${name || outId}** keyboard.\n\n` +
			`Row for \`static/data/keyboards.csv\`:\n\n\`\`\`csv\n${row}\n\`\`\`\n\n` +
			`Drawing: \`${outId}.svg\` from the Add page, attached below.\n\n` +
			`Source file: ${fileName}. ${how}\n`
		);
	}
</script>

<svelte:head>
	<title>Add a keyboard · Split Keyboard Compare</title>
</svelte:head>

<div class="add-page">
	<aside class="steps">
		<section>
			<h4>1. Upload a drawing</h4>
			<p class="hint">
				Any SVG of the keyboard at any size: an editor export, KLE, ergogen, a PCB outline.
				Right half preferred.
			</p>
			<input type="file" accept=".svg,image/svg+xml" on:change={(e) => readFile(e.currentTarget.files?.[0])} />
			{#if error}<p class="warn">{error}</p>{/if}
			{#if upload}<p class="hint">{upload.unitNote}</p>{/if}
		</section>

		<section class:off={!upload}>
			<h4>2. Click the J and K keys</h4>
			<p class="hint">
				Click the centre of the <b class="j">J</b> key, then the <b class="k">K</b> key, on the
				right half. Scroll to zoom, drag to pan.
			</p>
			<div class="row">
				<button class="btn" class:active={picking === 'j'} on:click={() => (picking = 'j')} disabled={!upload}>
					{j ? 'Move' : 'Set'} J
				</button>
				<button class="btn" class:active={picking === 'k'} on:click={() => (picking = 'k')} disabled={!upload}>
					{k ? 'Move' : 'Set'} K
				</button>
				<button class="btn" on:click={() => picker?.fit()} disabled={!upload}>Fit</button>
			</div>
			<label class="check"><input type="checkbox" bind:checked={snap} /> Snap to the key's centre</label>
			<label class="check">
				<input type="checkbox" bind:checked={flip} /> Drawing is a left half (click F, then D)
			</label>
		</section>

		<section class:off={!placement}>
			<h4>3. Scale and orientation</h4>
			<div class="radios">
				<label><input type="radio" bind:group={scaleMode} value="mx" /> MX pitch (19.05 mm)</label>
				<label><input type="radio" bind:group={scaleMode} value="choc" /> Choc pitch (18 mm)</label>
				<label>
					<input type="radio" bind:group={scaleMode} value="custom" /> Pitch
					<input class="num" type="number" step="0.05" bind:value={customPitch} disabled={scaleMode !== 'custom'} /> mm
				</label>
				<label>
					<input type="radio" bind:group={scaleMode} value="file" disabled={!upload?.mmPerUnit} /> File units
				</label>
			</div>
			<p class="hint">Pitch sets J and K one key apart side to side; their vertical offset is column stagger.</p>
			<div class="row">
				<label class="inline">
					Rotation <input class="num" type="number" step="0.1" bind:value={rotation} /> °
				</label>
				<input class="slider" type="range" min="-45" max="45" step="0.1" bind:value={rotation} />
			</div>
			<div class="row">
				<button class="btn" on:click={square} disabled={!jSnap}>Square to J key</button>
				<button class="btn" on:click={level} disabled={!j || !k}>Level J–K</button>
				<button class="btn" on:click={() => (rotation = 0)}>0°</button>
			</div>
			<label class="check"><input type="checkbox" bind:checked={squareToJ} /> Square to the J key when it is set</label>
			<p class="hint">
				{#if tilt !== null && squareToJ}The J key is drawn at {tilt}°.{/if}
				Check the preview: the dashed axes cross at J, and the J column should run along the vertical one
				(unless the board is splayed there).
			</p>
			<label class="check"><input type="checkbox" bind:checked={trimOn} /> Remove shapes left of</label>
			<label class="inline indent">
				x = <input class="num" type="number" step="5" bind:value={trimX} disabled={!trimOn} /> mm
				<span class="hint">(for files with both halves; orange line)</span>
			</label>
			<label class="check"><input type="checkbox" bind:checked={keepText} /> Keep text</label>
			<label class="check">
				<input type="checkbox" bind:checked={outlineFills} /> Draw filled shapes as outlines
			</label>

			{#if kMm}
				<p class="readout">
					K is {round(kMm.x, 2)} mm right of J and {round(-kMm.y, 2)} mm {kMm.y <= 0 ? 'above' : 'below'} it.
					{#if scale}<br />{round(scale, 5)} mm per source unit.{/if}
				</p>
			{/if}
			{#if pitchOff}
				<p class="warn">
					In file units J and K are {round(pitchOff, 2)} mm apart, not 19.05 or 18. Check the file's size or
					use a pitch.
				</p>
			{/if}
			{#if outside}
				<p class="warn">The drawing runs past the frame (x −104…161, y −83…117 mm). Check the scale and the J key.</p>
			{/if}
			{#if result?.removed}<p class="hint">Trim removed {result.removed} shapes.</p>{/if}
			{#if normError}<p class="warn">{normError}</p>{/if}
		</section>

		<section class:off={!result}>
			<h4>4. Details</h4>
			<label class="field">Name <input type="text" bind:value={name} /></label>
			<label class="field">
				Id
				<input
					type="text"
					value={id}
					on:input={(e) => {
						idTouched = true;
						idInput = e.currentTarget.value;
					}}
				/>
			</label>
			{#if idClash}<p class="warn">“{id}” is already in keyboards.csv.</p>{/if}
			{#if missingKeys}<p class="warn">Fill in the key counts (the filters use them).</p>{/if}
			<div class="grid3">
				<label class="field">Keys min <input type="number" bind:value={meta.nKeysMin} /></label>
				<label class="field">Keys max <input type="number" bind:value={meta.nKeysMax} /></label>
				<label class="field">Rows <input type="number" bind:value={meta.numRows} /></label>
			</div>
			<label class="field">
				Column stagger
				<select bind:value={meta.colStagger}>
					<option>Aggressive</option>
					<option>Moderate</option>
					<option>None</option>
				</select>
			</label>
			<div class="flags">
				{#each FLAGS as [key, label]}
					<label class="check">
						<input
							type="checkbox"
							checked={meta[key] === 1}
							on:change={(e) => (meta[key] = e.currentTarget.checked ? 1 : 0)}
						/>
						{label}
					</label>
				{/each}
			</div>
			<label class="field">Source URL <input type="url" bind:value={meta.url_source} /></label>
			<label class="field">Store URL <input type="url" bind:value={meta.url_store} /></label>
		</section>

		<section class:off={!result}>
			<h4>5. Send it</h4>
			<ol class="send">
				<li>
					<button class="btn primary" on:click={download} disabled={!result}>Download {outId}.svg</button>
				</li>
				<li>
					<a class="btn primary" href={issueUrl} target="_blank" rel="noopener" class:disabled={!result}
						on:click={() => trackEvent('add-open-issue', outId)}>Open a GitHub issue</a
					>
					<span class="hint">A new tab opens with the keyboard's details already filled in. You need a GitHub account.</span>
				</li>
				<li>Drag the downloaded <code>{outId}.svg</code> into the issue's text box, then click <b>Create</b>.</li>
			</ol>
		</section>
	</aside>

	<div class="panes">
		<div
			class="pane source"
			class:dragging
			role="region"
			aria-label="Uploaded drawing"
			on:dragover|preventDefault={() => (dragging = true)}
			on:dragleave={() => (dragging = false)}
			on:drop|preventDefault={(e) => {
				dragging = false;
				readFile(e.dataTransfer?.files?.[0]);
			}}
		>
			<div class="pane-title">
				Source{fileName ? `: ${fileName}` : ''}
				{#if picking}<span class="prompt">click the {picking.toUpperCase()} key</span>{/if}
			</div>
			<div class="picker-wrap">
				<SvgPicker
					bind:this={picker}
					{upload}
					{j}
					{k}
					{snap}
					highlight={[jSnap, kSnap]}
					trim={trimOn && toSource ? { toSource, x: trimX } : null}
					on:pick={onPick}
				/>
				{#if !upload}
					<div class="empty">Drop an SVG here or use the file picker</div>
				{/if}
			</div>
		</div>

		<div class="pane preview">
			<div class="pane-title">
				Result at true scale{working ? ' …' : ''}
				<span class="compare">
					{#each compareIds as cid (cid)}
						<button class="chip" on:click={() => (compareIds = compareIds.filter((x) => x !== cid))} title="Remove">
							{keyboards.find((x) => x.id === cid)?.name ?? cid} ×
						</button>
					{/each}
					<select on:change={addCompare}>
						<option value="">+ compare with…</option>
						{#each keyboards as kb (kb.id)}
							<option value={kb.id}>{kb.name}</option>
						{/each}
					</select>
				</span>
			</div>
			<div class="overlay">
				{#if previewMarkup}
					{@html previewMarkup}
				{:else}
					<div class="empty">The aligned drawing appears here once J and K are set</div>
				{/if}
			</div>
		</div>
	</div>
</div>

<style>
	.add-page {
		display: flex;
		flex: none;
		height: calc(100vh - 48px - 32px);
		overflow: hidden;
	}
	.steps {
		width: 330px;
		flex-shrink: 0;
		padding: 0.75rem;
		background: #111;
		border-right: 1px solid #222;
		overflow-y: auto;
		font-size: 13px;
	}
	section { margin-bottom: 1.1rem; }
	section.off { opacity: 0.45; }
	h4 {
		font-size: 15px;
		color: #fff;
		margin: 0 0 0.4rem;
	}
	.hint { color: #777; margin: 0.3rem 0; line-height: 1.4; }
	.warn { color: #f58231; margin: 0.3rem 0; line-height: 1.4; }
	.readout { color: #ccc; margin: 0.5rem 0; line-height: 1.5; }
	b.j { color: #e6194b; }
	b.k { color: #3cb44b; }
	.row { display: flex; gap: 0.4rem; align-items: center; flex-wrap: wrap; margin: 0.4rem 0; }
	.btn {
		background: #222;
		border: 1px solid #555;
		color: #ddd;
		padding: 4px 10px;
		border-radius: 3px;
		cursor: pointer;
		font-family: inherit;
		font-size: 13px;
		text-decoration: none;
	}
	.btn:hover:not(:disabled) { background: #333; color: #fff; text-decoration: none; }
	.btn.active { border-color: #fff; color: #fff; background: #333; }
	.btn.primary { background: #333; border-color: #888; color: #fff; }
	.btn:disabled, .btn.disabled { opacity: 0.4; cursor: not-allowed; pointer-events: none; }
	.check { display: flex; gap: 0.35rem; align-items: center; margin: 0.25rem 0; cursor: pointer; }
	.inline { display: inline-flex; gap: 0.3rem; align-items: center; }
	.indent { margin-left: 1.3rem; flex-wrap: wrap; }
	.radios { display: flex; flex-direction: column; gap: 0.2rem; }
	.radios label { display: flex; gap: 0.35rem; align-items: center; }
	input.num { width: 64px; }
	input.slider { flex: 1; min-width: 80px; accent-color: #999; padding: 0; border: none; }
	input, select {
		background: #000;
		border: 1px solid #444;
		color: #ddd;
		font-family: inherit;
		font-size: 13px;
		padding: 2px 4px;
		border-radius: 2px;
	}
	input[type='file'] { border: none; padding: 0; max-width: 100%; }
	.field { display: flex; flex-direction: column; gap: 0.15rem; margin: 0.35rem 0; color: #aaa; }
	.grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
	.grid3 input { width: 100%; }
	.flags { display: grid; grid-template-columns: 1fr 1fr; column-gap: 0.5rem; margin: 0.4rem 0; }
	.send { margin: 0.3rem 0; padding-left: 1.2rem; color: #ccc; line-height: 1.4; }
	.send li { margin: 0.5rem 0; }
	.send li::marker { color: #777; }
	.send .hint { display: block; }
	.send code { color: #fff; }

	.panes {
		flex: 1;
		display: flex;
		min-width: 0;
	}
	.pane {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		padding: 0.5rem;
	}
	.pane-title {
		font-size: 13px;
		color: #ccc;
		margin-bottom: 0.4rem;
		display: flex;
		gap: 0.5rem;
		align-items: center;
		flex-wrap: wrap;
		min-height: 24px;
	}
	.prompt { color: #fff; background: #333; padding: 1px 6px; border-radius: 3px; }
	.compare { display: flex; gap: 0.3rem; flex-wrap: wrap; margin-left: auto; }
	.chip {
		background: #222;
		border: 1px solid #444;
		color: #ccc;
		border-radius: 10px;
		padding: 1px 8px;
		font-size: 12px;
		cursor: pointer;
	}
	.picker-wrap { position: relative; flex: 1; min-height: 0; }
	.picker-wrap > :global(.picker) { position: absolute; inset: 0; min-height: 0; }
	.source.dragging .picker-wrap { outline: 2px dashed #888; }
	.empty {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		color: #777;
		pointer-events: none;
		text-align: center;
		padding: 1rem;
	}
	.overlay { position: relative; flex: 1; min-height: 0; border: 1px solid #333; }
	.overlay :global(svg) { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
	.overlay :global(.leader) { stroke-width: 1px; vector-effect: non-scaling-stroke; }

	.overlay :global(.kb) { stroke-width: 1.5px; }
	.overlay :global(.kb *) { vector-effect: non-scaling-stroke; }

	@media (max-width: 1100px) {
		.panes { flex-direction: column; }
	}
	@media (max-width: 760px) {
		.add-page { flex-direction: column; height: auto; overflow: visible; }
		.steps { width: auto; border-right: none; border-bottom: 1px solid #222; overflow: visible; }
		.picker-wrap { flex: none; height: 75vw; }
		.overlay { flex: none; height: calc((100vw - 1rem) * 200 / 265); }
	}
</style>
