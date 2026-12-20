<script lang="ts">
	import { page } from '$app/stores';
	import { asset, resolve } from '$app/paths';

	const links = [
		{ href: resolve('/compare'), label: 'Compare' },
		{ href: resolve('/keyboards'), label: 'Keyboards' },
		{ href: resolve('/add'), label: 'Add' },
		{ href: resolve('/about'), label: 'About' }
	];
</script>

<nav class="navbar">
	<a class="brand" href={resolve('/compare')}>
		<img src={asset('/favicon.svg')} alt="" class="brand-icon" />
		<span>Split Keyboard Compare</span>
	</a>
	<ul class="nav-links">
		{#each links as { href, label }}
			<li>
				<a {href} class:active={$page.url.pathname === href}>{label}</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.navbar {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		padding: 0.6rem 1.2rem;
		background: #111;
		border-bottom: 1px solid #222;
		font-family: Exo, sans-serif;
		font-size: 18px;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: #fff;
		text-decoration: none;
		font-weight: 600;
		white-space: nowrap;
	}
	.brand:hover { color: #fff; }
	.brand-icon { height: 28px; width: auto; }
	.nav-links {
		display: flex;
		gap: 1rem;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.nav-links a {
		color: #999;
		text-decoration: none;
		padding: 0.2rem 0.4rem;
	}
	.nav-links a:hover,
	.nav-links a.active { color: #fff; }
	@media (max-width: 760px) {
		.navbar { gap: 0.6rem; padding: 0.5rem 0.75rem; font-size: 15px; flex-wrap: wrap; }
		.nav-links { gap: 0.4rem; }
	}
	@media (max-width: 480px) {
		.brand span { display: none; }
	}
</style>
