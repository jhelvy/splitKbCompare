<script lang="ts">
	import { onMount } from 'svelte';
	import KeyboardsTable from '$lib/components/KeyboardsTable.svelte';
	import { loadKeyboards } from '$lib/data/keyboards';
	import type { Keyboard } from '$lib/data/keyboards';

	let keyboards: Keyboard[] = [];

	onMount(async () => {
		keyboards = await loadKeyboards();
	});
</script>

<div class="keyboards-page">
	<h2>Keyboards</h2>
	<KeyboardsTable {keyboards} />
</div>

<style>
	.keyboards-page {
		padding: 1rem 1.5rem;
		display: flex;
		flex-direction: column;
		flex: 1;
		overflow: hidden;
	}
	h2 {
		font-family: Exo, sans-serif;
		font-size: 1.4em;
		color: #fff;
		margin: 0 0 0.75rem;
	}
	@media (max-width: 760px) {
		.keyboards-page { padding: 0.75rem; }
		.keyboards-page :global(.search-box) { width: 100%; }
	}
</style>
