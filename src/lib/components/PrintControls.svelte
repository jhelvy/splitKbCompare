<script lang="ts">
	import { selectedIds, imageCache } from '$lib/stores/compareStore';
	import { composeOverlay } from '$lib/utils/canvas';

	let pageSize: 'a4' | 'letter' = 'a4';
	let pages: 'combined' | 'separate' = 'combined';
	let half: 'left' | 'right' | 'both' = 'both';

	async function downloadPdf() {
		if ($selectedIds.length === 0) return;

		// Dynamically import jsPDF to keep bundle lean
		const { jsPDF } = await import('jspdf');

		const isA4 = pageSize === 'a4';
		// A4: 210×297mm, Letter: 215.9×279.4mm, landscape
		const [pw, ph] = isA4 ? [297, 210] : [279.4, 215.9];

		const tmpCanvas = document.createElement('canvas');
		tmpCanvas.width = 1566;
		tmpCanvas.height = 1180;

		// Scale bar in scale.png is 295px = 5cm (ticks every 59px), so 1px = 50/295 mm.
		// Matches the overlays.ai artboard: 1566px across 751.181pt (265.0mm).
		const mmPerPx = 50 / 295;
		const imgW = tmpCanvas.width * mmPerPx;  // ~265mm
		const imgH = tmpCanvas.height * mmPerPx; // ~200mm

		const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: pageSize });

		const halves: Array<'left' | 'right' | 'both'> =
			pages === 'separate' ? ['left', 'right'] : [half];

		halves.forEach((h, i) => {
			composeOverlay(tmpCanvas, $selectedIds, $imageCache, { half: h, print: true });
			const dataUrl = tmpCanvas.toDataURL('image/png');
			if (i > 0) pdf.addPage([pw, ph], 'landscape');
			// Center at true scale on the page
			const xOffset = (pw - imgW) / 2;
			const yOffset = (ph - imgH) / 2;
			pdf.addImage(dataUrl, 'PNG', xOffset, yOffset, imgW, imgH);
		});

		pdf.save(`splitkb-compare-${$selectedIds.join('-')}.pdf`);
	}

	// Download individual keyboard PDF
	function individualPdfUrl(id: string): string {
		return `/images/pdf/${pageSize}/${id}.pdf`;
	}
</script>

<div class="print-controls">
	<h4>Print to Scale</h4>

	<div class="control-row">
		<span class="control-label">Page size</span>
		<div class="radio-group">
			<label><input type="radio" bind:group={pageSize} value="a4" /> A4</label>
			<label><input type="radio" bind:group={pageSize} value="letter" /> Letter</label>
		</div>
	</div>

	<div class="control-row">
		<span class="control-label">Overlay pages</span>
		<div class="radio-group">
			<label><input type="radio" bind:group={pages} value="combined" /> Combined</label>
			<label><input type="radio" bind:group={pages} value="separate" /> Separate L/R</label>
		</div>
	</div>

	{#if pages === 'combined'}
	<div class="control-row">
		<span class="control-label">Show half</span>
		<div class="radio-group">
			<label><input type="radio" bind:group={half} value="both" /> Both</label>
			<label><input type="radio" bind:group={half} value="left" /> Left</label>
			<label><input type="radio" bind:group={half} value="right" /> Right</label>
		</div>
	</div>
	{/if}

	<button class="btn-primary" on:click={downloadPdf} disabled={$selectedIds.length === 0}>
		Download Overlay PDF
	</button>

	{#if $selectedIds.length > 0}
		<div class="individual-pdfs">
			<p class="control-label">Individual PDFs:</p>
			{#each $selectedIds as id}
				<div class="pdf-row">
					<span>{id}</span>
					<a href={individualPdfUrl(id)} target="_blank" download>A4</a>
					<a href="/images/pdf/letter/{id}.pdf" target="_blank" download>Letter</a>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.print-controls {
		width: 200px;
		flex-shrink: 0;
		padding: 0.75rem;
		background: #111;
		border-left: 1px solid #222;
		overflow-y: auto;
	}
	h4 {
		font-family: Exo, sans-serif;
		font-size: 16px;
		color: #fff;
		margin: 0 0 0.6rem;
	}
	.control-row { margin-bottom: 0.5rem; }
	.control-label {
		display: block;
		font-family: Exo, sans-serif;
		font-size: 14px;
		color: #fff;
		margin-bottom: 0.2rem;
	}
	.radio-group {
		display: flex;
		gap: 0.8rem;
		font-size: 13px;
		color: #999;
	}
	.radio-group label {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		cursor: pointer;
	}
	.radio-group label:hover { color: #fff; }
	.btn-primary {
		background: #333;
		border: 1px solid #666;
		color: #fff;
		padding: 6px 14px;
		cursor: pointer;
		border-radius: 3px;
		font-family: Exo, sans-serif;
		font-size: 14px;
		margin-top: 0.4rem;
		margin-bottom: 0.6rem;
	}
	.btn-primary:hover:not(:disabled) { background: #444; }
	.btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }
	.individual-pdfs { margin-top: 0.4rem; }
	.pdf-row {
		display: flex;
		gap: 0.6rem;
		align-items: center;
		font-size: 13px;
		color: #999;
		padding: 1px 0;
	}
	.pdf-row span { flex: 1; }
	.pdf-row a { color: #999; }
	.pdf-row a:hover { color: #fff; }
</style>
