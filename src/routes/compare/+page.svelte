<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import FilterPanel from '$lib/components/FilterPanel.svelte';
	import KeyboardList from '$lib/components/KeyboardList.svelte';
	import SvgOverlay from '$lib/components/SvgOverlay.svelte';
	import PrintControls from '$lib/components/PrintControls.svelte';
	import { loadKeyboards } from '$lib/data/keyboards';
	import { selectedIds, filterState, sortBy } from '$lib/stores/compareStore';
	import { filterKeyboards, sortKeyboards } from '$lib/utils/filters';
	import type { Keyboard } from '$lib/data/keyboards';

	let allKeyboards: Keyboard[] = [];
	let initialized = false;

	onMount(async () => {
		allKeyboards = await loadKeyboards();

		// Read URL params on first load
		const params = $page.url.searchParams;
		const kbParam = params.get('keyboards');
		if (kbParam) {
			const ids = kbParam.split(';').filter((id) => allKeyboards.some((kb) => kb.id === id));
			if (ids.length > 0) selectedIds.set(ids);
		}
		initialized = true;
	});

	// Update URL when selection changes (after init)
	$: if (initialized && browser) {
		const q = $selectedIds.length > 0 ? `?keyboards=${$selectedIds.join(';')}` : '?';
		goto(q, { replaceState: true, noScroll: true, keepFocus: true });
	}

	$: filteredKeyboards = sortKeyboards(
		filterKeyboards(allKeyboards, $filterState),
		$sortBy
	);
</script>

<div class="compare-layout">
	<FilterPanel />
	<KeyboardList keyboards={filteredKeyboards} />
	<SvgOverlay />
	<PrintControls />
</div>

<style>
	.compare-layout {
		display: flex;
		flex: 1;
		overflow: hidden;
		height: calc(100vh - 48px - 32px); /* subtract navbar + footer */
	}

	/* Phones: one column, the overlay on top at the frame's aspect ratio */
	@media (max-width: 760px) {
		.compare-layout {
			flex-direction: column;
			height: auto;
			overflow: visible;
		}
		.compare-layout :global(.overlay-wrap) {
			order: -1;
			flex: none;
			height: calc(100vw * 200 / 265);
		}
		.compare-layout :global(.filter-panel),
		.compare-layout :global(.keyboard-list),
		.compare-layout :global(.print-controls) {
			min-width: 0;
			max-width: none;
			width: auto;
			border-right: none;
			border-left: none;
			border-bottom: 1px solid #222;
		}
		.compare-layout :global(.keyboard-list) {
			max-height: 50vh;
		}
	}
</style>
