<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	export let min: number;
	export let max: number;
	export let step: number = 1;
	export let low: number;
	export let high: number;

	const dispatch = createEventDispatcher<{ change: { low: number; high: number } }>();

	$: lowPct = ((low - min) / (max - min)) * 100;
	$: highPct = ((high - min) / (max - min)) * 100;

	function onLowInput(e: Event) {
		const v = +(e.target as HTMLInputElement).value;
		low = Math.min(v, high);
		dispatch('change', { low, high });
	}

	function onHighInput(e: Event) {
		const v = +(e.target as HTMLInputElement).value;
		high = Math.max(v, low);
		dispatch('change', { low, high });
	}
</script>

<div class="dual-range" style="--low: {lowPct}%; --high: {highPct}%">
	<div class="track">
		<div class="fill"></div>
	</div>
	<input type="range" {min} {max} {step} value={low} on:input={onLowInput} />
	<input type="range" {min} {max} {step} value={high} on:input={onHighInput} />
</div>

<style>
	.dual-range {
		position: relative;
		height: 20px;
		display: flex;
		align-items: center;
	}

	.track {
		position: absolute;
		left: 0;
		right: 0;
		height: 4px;
		background: #333;
		border-radius: 2px;
		pointer-events: none;
	}

	.fill {
		position: absolute;
		left: var(--low);
		right: calc(100% - var(--high));
		height: 100%;
		background: #777;
		border-radius: 2px;
	}

	input[type='range'] {
		position: absolute;
		left: 0;
		width: 100%;
		height: 4px;
		appearance: none;
		-webkit-appearance: none;
		background: transparent;
		pointer-events: none;
		margin: 0;
		padding: 0;
	}

	/* High handle sits on top so it's always reachable */
	input[type='range']:last-of-type {
		z-index: 1;
	}

	input[type='range']::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: #999;
		cursor: pointer;
		pointer-events: all;
		border: none;
		transition: background 0.15s;
	}
	input[type='range']::-webkit-slider-thumb:hover {
		background: #ccc;
	}

	input[type='range']::-moz-range-thumb {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: #999;
		cursor: pointer;
		pointer-events: all;
		border: none;
		transition: background 0.15s;
	}
	input[type='range']::-moz-range-thumb:hover {
		background: #ccc;
	}
</style>
