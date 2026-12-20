<script lang="ts">
	import type { Keyboard } from '$lib/data/keyboards';
	import { selectedIds, sortBy } from '$lib/stores/compareStore';
	import { trackEvent } from '$lib/utils/analytics';
	import { getKeyboardColor } from '$lib/utils/colors';

	export let keyboards: Keyboard[] = [];

	function toggle(id: string) {
		// Keyboard popularity: count ticks only (not "All" or bookmarked URLs)
		if (!$selectedIds.includes(id)) trackEvent(`select/${id}`);
		selectedIds.update((ids) =>
			ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
		);
	}

	function selectAll() {
		selectedIds.set(keyboards.map((kb) => kb.id));
	}

	function reset() {
		selectedIds.set([]);
	}

	// Color for each selected id (in order of selection)
	function colorFor(id: string): string {
		const idx = $selectedIds.indexOf(id);
		return idx >= 0 ? getKeyboardColor(idx) : 'transparent';
	}
</script>

<div class="keyboard-list">
	<div class="list-header">
		<span class="control-label">Keyboards</span>
		<div class="sort-controls">
			<label>
				<input type="radio" bind:group={$sortBy} value="name" />
				Name
			</label>
			<label>
				<input type="radio" bind:group={$sortBy} value="keys" />
				# Keys
			</label>
		</div>
		<div class="action-buttons">
			<button on:click={selectAll} class="btn-sm">All</button>
			<button on:click={reset} class="btn-sm">Reset</button>
		</div>
	</div>

	<ul class="kb-list">
		{#each keyboards as kb (kb.id)}
			{@const selected = $selectedIds.includes(kb.id)}
			<li>
				<label class:selected>
					<span class="color-dot" style="background:{selected ? colorFor(kb.id) : 'transparent'}"></span>
					<input type="checkbox" checked={selected} on:change={() => toggle(kb.id)} />
					<span class="kb-name">{kb.nameKeys}</span>
				</label>
			</li>
		{/each}
	</ul>

	{#if keyboards.length === 0}
		<p class="no-results">No keyboards match the current filters.</p>
	{/if}
</div>

<style>
	.keyboard-list {
		display: flex;
		flex-direction: column;
		padding: 0.75rem;
		background: #111;
		min-width: 220px;
		max-width: 260px;
		border-right: 1px solid #222;
		overflow-y: auto;
	}
	.list-header {
		margin-bottom: 0.5rem;
	}
	.control-label {
		display: block;
		font-family: Exo, sans-serif;
		font-size: 16px;
		color: #fff;
		margin-bottom: 0.4rem;
	}
	.sort-controls {
		display: flex;
		gap: 0.8rem;
		font-size: 13px;
		color: #999;
		margin-bottom: 0.4rem;
	}
	.sort-controls label {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		cursor: pointer;
	}
	.sort-controls label:hover { color: #fff; }
	.action-buttons {
		display: flex;
		gap: 0.4rem;
		margin-bottom: 0.25rem;
	}
	.btn-sm {
		background: #222;
		border: 1px solid #444;
		color: #999;
		font-size: 12px;
		padding: 2px 8px;
		cursor: pointer;
		border-radius: 3px;
	}
	.btn-sm:hover { color: #fff; border-color: #999; }
	.kb-list {
		list-style: none;
		margin: 0;
		padding: 0;
		flex: 1;
		overflow-y: auto;
	}
	.kb-list li { margin: 0; }
	label {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		padding: 2px 0;
		cursor: pointer;
		font-size: 13px;
		color: #999;
	}
	label:hover { color: #fff; }
	label.selected { color: #fff; }
	.color-dot {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		border: 1px solid #444;
		flex-shrink: 0;
	}
	.kb-name { flex: 1; }
	input[type="checkbox"] { flex-shrink: 0; }
	.no-results {
		color: #666;
		font-size: 13px;
		font-style: italic;
		padding: 0.5rem 0;
	}
</style>
