<script lang="ts">
	import { onMount } from 'svelte';
	import { selectedIds, imageCache } from '$lib/stores/compareStore';
	import { loadAllImages, composeOverlay } from '$lib/utils/canvas';

	export let half: 'left' | 'right' | 'both' = 'both';

	let canvas: HTMLCanvasElement;
	let loading = true;
	let allKbIds: string[] = [];

	onMount(async () => {
		// Load all keyboard images upfront
		const res = await fetch('/data/keyboards.csv');
		const text = await res.text();
		const lines = text.trim().split('\n');
		const headers = lines[0].split(',');
		const idIdx = headers.indexOf('id');
		const includeIdx = headers.indexOf('include');
		allKbIds = lines
			.slice(1)
			.filter((l) => {
				const cols = l.split(',');
				return cols[includeIdx]?.trim() === '1';
			})
			.map((l) => l.split(',')[idIdx])
			.filter(Boolean);

		try {
			const cache = await loadAllImages(allKbIds);
			imageCache.set(cache);
		} catch (e) {
			console.warn('Some images failed to load', e);
		}
		loading = false;
	});

	// Re-compose whenever selectedIds or cache changes
	$: if (!loading && canvas && $imageCache.size > 0) {
		composeOverlay(canvas, $selectedIds, $imageCache, { half });
	}
</script>

<div class="canvas-wrap">
	{#if loading}
		<div class="loading">Loading images…</div>
	{/if}
	<canvas
		bind:this={canvas}
		width={1566}
		height={1180}
		class:hidden={loading}
	></canvas>
</div>

<style>
	.canvas-wrap {
		flex: 1;
		min-width: 0;
		min-height: 0;
		position: relative;
		background: #000;
		overflow: hidden;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		object-position: left top;
	}
	.hidden { display: none; }
	.loading {
		color: #666;
		font-size: 14px;
	}
</style>
