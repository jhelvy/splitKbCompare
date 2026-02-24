<script lang="ts">
	import { filterState } from '$lib/stores/compareStore';
	import type { FilterState } from '$lib/utils/filters';

	// Reactive copies for two-way binding
	let numKeysMin: number;
	let numKeysMax: number;
	let numRowsMin: number;
	let numRowsMax: number;

	filterState.subscribe((s) => {
		numKeysMin = s.numKeys[0];
		numKeysMax = s.numKeys[1];
		numRowsMin = s.numRows[0];
		numRowsMax = s.numRows[1];
	});

	function update(patch: Partial<FilterState>) {
		filterState.update((s) => ({ ...s, ...patch }));
	}

	function toggleOption<T>(arr: T[], val: T): T[] {
		return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
	}

	const colStaggerOpts = ['Aggressive', 'Moderate', 'None'];
	const switchTypeOpts = [
		{ label: 'Cherry MX', value: 'mxCompatible' },
		{ label: 'Kailh Choc V1', value: 'chocV1' },
		{ label: 'Kailh Choc V2', value: 'chocV2' }
	];
	const availabilityOpts = [
		{ label: 'DIY', value: 'diy' },
		{ label: 'Pre-built', value: 'prebuilt' }
	];
</script>

<aside class="filter-panel">
	<h4>Filters</h4>

	<div class="filter-group">
		<span class="control-label">Number of Keys: {numKeysMin}–{numKeysMax}</span>
		<div class="range-row">
			<input
				type="range" min="10" max="120" step="1"
				bind:value={numKeysMin}
				on:input={() => update({ numKeys: [numKeysMin, numKeysMax] })}
			/>
			<input
				type="range" min="10" max="120" step="1"
				bind:value={numKeysMax}
				on:input={() => update({ numKeys: [numKeysMin, numKeysMax] })}
			/>
		</div>
	</div>

	<div class="filter-group">
		<span class="control-label">Number of Rows: {numRowsMin}–{numRowsMax}</span>
		<div class="range-row">
			<input
				type="range" min="1" max="6" step="1"
				bind:value={numRowsMin}
				on:input={() => update({ numRows: [numRowsMin, numRowsMax] })}
			/>
			<input
				type="range" min="1" max="6" step="1"
				bind:value={numRowsMax}
				on:input={() => update({ numRows: [numRowsMin, numRowsMax] })}
			/>
		</div>
	</div>

	<div class="filter-group">
		<span class="control-label">Column Stagger</span>
		<div class="check-group">
			{#each colStaggerOpts as opt}
				<label>
					<input
						type="checkbox"
						checked={$filterState.colStagger.includes(opt)}
						on:change={() => update({ colStagger: toggleOption($filterState.colStagger, opt) })}
					/>
					{opt}
				</label>
			{/each}
		</div>
	</div>

	<div class="filter-group">
		<span class="control-label">Switch Type</span>
		<div class="check-group">
			{#each switchTypeOpts as { label, value }}
				<label>
					<input
						type="checkbox"
						checked={$filterState.switchType.includes(value)}
						on:change={() => update({ switchType: toggleOption($filterState.switchType, value) })}
					/>
					{label}
				</label>
			{/each}
		</div>
	</div>

	<div class="filter-group">
		<span class="control-label">Availability</span>
		<div class="check-group">
			{#each availabilityOpts as { label, value }}
				<label>
					<input
						type="checkbox"
						checked={$filterState.availability.includes(value)}
						on:change={() => update({ availability: toggleOption($filterState.availability, value) })}
					/>
					{label}
				</label>
			{/each}
		</div>
	</div>

	<div class="filter-group">
		<span class="control-label">Features</span>
		<div class="check-group">
			<label>
				<input
					type="checkbox"
					checked={$filterState.hasNumRow.includes(1)}
					on:change={() => update({ hasNumRow: toggleOption($filterState.hasNumRow, 1) })}
				/>
				Number row
			</label>
			<label>
				<input
					type="checkbox"
					checked={$filterState.rowStagger.includes(1)}
					on:change={() => update({ rowStagger: toggleOption($filterState.rowStagger, 1) })}
				/>
				Row stagger
			</label>
			<label>
				<input
					type="checkbox"
					checked={$filterState.rotaryEncoder.includes(1)}
					on:change={() => update({ rotaryEncoder: toggleOption($filterState.rotaryEncoder, 1) })}
				/>
				Rotary encoder
			</label>
			<label>
				<input
					type="checkbox"
					checked={$filterState.wireless.includes(1)}
					on:change={() => update({ wireless: toggleOption($filterState.wireless, 1) })}
				/>
				Wireless
			</label>
			<label>
				<input
					type="checkbox"
					checked={$filterState.onePiece.includes(1)}
					on:change={() => update({ onePiece: toggleOption($filterState.onePiece, 1) })}
				/>
				One-piece board
			</label>
			<label>
				<input
					type="checkbox"
					checked={$filterState.openSource.includes(1)}
					on:change={() => update({ openSource: toggleOption($filterState.openSource, 1) })}
				/>
				Open source
			</label>
		</div>
	</div>
</aside>

<style>
	.filter-panel {
		padding: 0.75rem;
		background: #111;
		border-right: 1px solid #222;
		min-width: 200px;
		max-width: 220px;
		overflow-y: auto;
	}
	h4 {
		font-family: Exo, sans-serif;
		font-size: 16px;
		color: #fff;
		margin: 0 0 0.75rem;
	}
	.filter-group {
		margin-bottom: 1rem;
	}
	:global(.control-label), .control-label {
		display: block;
		font-family: Exo, sans-serif;
		font-size: 14px;
		color: #fff;
		margin-bottom: 0.3rem;
	}
	.range-row {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	input[type="range"] {
		width: 100%;
		accent-color: #999;
	}
	.check-group {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.check-group label {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 13px;
		color: #999;
		cursor: pointer;
	}
	.check-group label:hover { color: #fff; }
</style>
