<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { selectedIds, half } from '$lib/stores/compareStore';
	import { loadKeyboards } from '$lib/data/keyboards';
	import { getKeyboardColor } from '$lib/utils/colors';
	import { buildOverlaySvg, loadKeyboardSvgs, type OverlayItem } from '$lib/utils/overlay';

	let names = new Map<string, string>();
	let shapes = new Map<string, string>();
	let loading = true;
	let request = 0;

	onMount(async () => {
		const kbs = await loadKeyboards();
		names = new Map(kbs.map((kb) => [kb.id, kb.name]));
	});

	// Fetch drawings for the current selection (cached after the first load);
	// ignore results from a selection that has since changed
	$: if (browser) load($selectedIds);
	async function load(ids: string[]) {
		const n = ++request;
		const result = await loadKeyboardSvgs(ids);
		if (n !== request) return;
		shapes = result;
		loading = false;
	}

	$: items = $selectedIds.map(
		(id, i): OverlayItem => ({ id, name: names.get(id) ?? id, color: getKeyboardColor(i) })
	);
	$: markup = buildOverlaySvg(items, shapes, { half: $half, mode: 'screen' });
	$: missing = $selectedIds.filter((id) => !loading && !shapes.has(id));
</script>

<div class="overlay-wrap">
	{#if loading}
		<div class="loading">Loading…</div>
	{:else}
		{@html markup}
	{/if}
	{#if missing.length}
		<div class="missing">No drawing for: {missing.join(', ')}</div>
	{/if}
</div>

<style>
	.overlay-wrap {
		flex: 1;
		min-width: 0;
		min-height: 0;
		position: relative;
		background: #000;
		overflow: hidden;
	}
	.overlay-wrap :global(svg.kb-overlay) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	/* Constant on-screen line weight at any zoom */
	.overlay-wrap :global(.kb) {
		stroke-width: 1.5px;
	}
	.overlay-wrap :global(.kb *) {
		vector-effect: non-scaling-stroke;
	}
	.loading,
	.missing {
		position: absolute;
		left: 0.75rem;
		bottom: 0.5rem;
		color: #666;
		font-size: 13px;
	}
</style>
