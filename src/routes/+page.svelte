<script lang="ts">
	// The root has no page of its own. Redirect in the app (not a meta refresh), so
	// the visitor's original referrer (e.g. Reddit) still reaches the analytics.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	onMount(() => goto(resolve('/compare') + location.search, { replaceState: true }));
</script>

<p class="redirect"><a href={resolve('/compare')}>Go to Compare</a></p>

<style>
	.redirect { padding: 1rem; }
</style>
