<script lang="ts">
	import '../app.css';
	import Navbar from '$lib/components/Navbar.svelte';

	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { trackPage } from '$lib/utils/analytics';

	let { children } = $props();

	// Small-screen notice, shown until dismissed (remembered on this device)
	let showNotice = $state(false);
	onMount(() => {
		showNotice = localStorage.getItem('hideSmallScreenNotice') !== '1';
	});
	// One page view per page; changing the ?keyboards= selection is not a new view
	afterNavigate(({ from, to, type }) => {
		if (!to || (type !== 'enter' && from?.url.pathname === to.url.pathname)) return;
		if (to.route.id === '/') return; // the root only redirects to /compare
		trackPage(to.url.pathname);
	});
	function dismiss() {
		showNotice = false;
		localStorage.setItem('hideSmallScreenNotice', '1');
	}
</script>

<svelte:head>
	<title>Split Keyboard Compare</title>
	<meta name="description" content="Compare split ergonomic keyboard layouts at true scale" />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link href="https://fonts.googleapis.com/css2?family=Exo:wght@400;600&display=swap" rel="stylesheet" />
</svelte:head>

<div class="app">
	<Navbar />
	{#if showNotice}
		<div class="small-screen">
			<span>This site works best on a larger screen. On a phone the overlay is small, but true-scale PDFs still print at full size.</span>
			<button onclick={dismiss} aria-label="Dismiss">×</button>
		</div>
	{/if}
	<main>
		{@render children()}
	</main>
	<footer>
		<p>
			<a href="https://github.com/jhelvy/splitKbCompare" target="_blank" rel="noopener">GitHub</a>
			&nbsp;·&nbsp;
			Built with <a href="https://kit.svelte.dev" target="_blank" rel="noopener">SvelteKit</a>
		</p>
	</footer>
</div>

<style>
	.app {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}
	main {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	footer {
		padding: 0.5rem 1rem;
		background: #111;
		border-top: 1px solid #222;
		text-align: center;
		font-size: 12px;
		color: #555;
	}
	footer a { color: #777; }
	.small-screen { display: none; }
	@media (max-width: 760px) {
		.small-screen {
			display: flex;
			gap: 0.5rem;
			align-items: flex-start;
			padding: 0.5rem 0.75rem;
			background: #1a1a1a;
			border-bottom: 1px solid #333;
			color: #ccc;
			font-size: 13px;
			line-height: 1.4;
		}
		.small-screen span { flex: 1; }
		.small-screen button {
			background: none;
			border: none;
			color: #999;
			font-size: 18px;
			line-height: 1;
			cursor: pointer;
			padding: 0 0.2rem;
		}
	}
	footer a:hover { color: #fff; }
</style>
