<script lang="ts">
	import '../app.css';
	import Navbar from '$lib/components/Navbar.svelte';

	let { children } = $props();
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
	footer a:hover { color: #fff; }
</style>
