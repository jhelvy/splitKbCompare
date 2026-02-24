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
		const lines = text.trim().split('\n').slice(1);
		allKbIds = lines
			.map((l) => l.split(',')[0])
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
		width={1600}
		height={560}
		class:hidden={loading}
	></canvas>
</div>

<style>
	.canvas-wrap {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #000;
		overflow: hidden;
		min-height: 200px;
	}
	canvas {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}
	.hidden { display: none; }
	.loading {
		color: #666;
		font-size: 14px;
	}
</style>
