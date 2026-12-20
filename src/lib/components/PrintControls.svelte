<script lang="ts">
	import { selectedIds, half } from '$lib/stores/compareStore';
	import { loadKeyboards } from '$lib/data/keyboards';
	import { getKeyboardColor } from '$lib/utils/colors';
	import { buildOverlayPdf } from '$lib/utils/pdf';
	import type { OverlayItem } from '$lib/utils/overlay';
	import { trackEvent } from '$lib/utils/analytics';

	let pageSize: 'a4' | 'letter' = 'a4';
	let pages: 'current' | 'both' = 'current';
	let lines: 'color' | 'black' = 'color';
	let busy = false;

	async function downloadPdf(ids: string[], filename: string) {
		if (ids.length === 0 || busy) return;
		busy = true;
		try {
			const kbs = await loadKeyboards();
			const names = new Map(kbs.map((kb) => [kb.id, kb.name]));
			const items: OverlayItem[] = ids.map((id) => ({
				id,
				name: names.get(id) ?? id,
				color: lines === 'black' ? '#000000' : getKeyboardColor($selectedIds.indexOf(id))
			}));
			const pdf = await buildOverlayPdf(items, {
				pageSize,
				halves: pages === 'both' ? ['right', 'left'] : [$half]
			});
			pdf.save(filename);
			trackEvent(ids.length > 1 ? 'pdf-overlay' : 'pdf-single', ids.join(', '));
		} catch (e) {
			console.error('PDF export failed', e);
			alert('Sorry, the PDF could not be built. See the browser console for details.');
		} finally {
			busy = false;
		}
	}
</script>

<div class="print-controls">
	<h4>View</h4>
	<div class="control-row">
		<div class="radio-group">
			<label><input type="radio" bind:group={$half} value="right" /> Right</label>
			<label><input type="radio" bind:group={$half} value="left" /> Left (mirrored)</label>
		</div>
	</div>

	<h4>Print to Scale</h4>

	<div class="control-row">
		<span class="control-label">Page size</span>
		<div class="radio-group">
			<label><input type="radio" bind:group={pageSize} value="a4" /> A4</label>
			<label><input type="radio" bind:group={pageSize} value="letter" /> Letter</label>
		</div>
	</div>

	<div class="control-row">
		<span class="control-label">Pages</span>
		<div class="radio-group stacked">
			<label><input type="radio" bind:group={pages} value="current" /> Current half</label>
			<label><input type="radio" bind:group={pages} value="both" /> Both halves</label>
		</div>
	</div>

	<div class="control-row">
		<span class="control-label">Lines</span>
		<div class="radio-group">
			<label><input type="radio" bind:group={lines} value="color" /> Color</label>
			<label><input type="radio" bind:group={lines} value="black" /> Black</label>
		</div>
	</div>

	<button
		class="btn-primary"
		on:click={() => downloadPdf($selectedIds, `splitkb-compare-${$selectedIds.join('-')}.pdf`)}
		disabled={$selectedIds.length === 0 || busy}
	>
		{busy ? 'Building PDF…' : 'Download Overlay PDF'}
	</button>

	{#if $selectedIds.length > 0}
		<div class="individual-pdfs">
			<p class="control-label">Individual PDFs:</p>
			{#each $selectedIds as id}
				<div class="pdf-row">
					<span>{id}</span>
					<button class="link" disabled={busy} on:click={() => downloadPdf([id], `${id}-${pageSize}.pdf`)}>
						PDF
					</button>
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
	.radio-group.stacked {
		flex-direction: column;
		gap: 0.15rem;
	}
	h4 + .control-row + h4 { margin-top: 0.9rem; }
	.link {
		background: none;
		border: none;
		padding: 0;
		color: #999;
		text-decoration: underline;
		cursor: pointer;
		font-size: 13px;
	}
	.link:hover:not(:disabled) { color: #fff; }
	.link:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
