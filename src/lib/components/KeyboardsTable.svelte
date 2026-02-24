<script lang="ts">
	import type { Keyboard } from '$lib/data/keyboards';

	export let keyboards: Keyboard[] = [];

	let search = '';
	let sortCol: keyof Keyboard | 'keys' = 'name';
	let sortDir: 1 | -1 = 1;

	function toggleSort(col: typeof sortCol) {
		if (sortCol === col) sortDir = sortDir === 1 ? -1 : 1;
		else { sortCol = col; sortDir = 1; }
	}

	function arrow(col: typeof sortCol) {
		if (sortCol !== col) return '';
		return sortDir === 1 ? ' ▲' : ' ▼';
	}

	$: filtered = keyboards.filter((kb) =>
		kb.name.toLowerCase().includes(search.toLowerCase())
	);

	$: sorted = [...filtered].sort((a, b) => {
		let av: string | number, bv: string | number;
		if (sortCol === 'keys') {
			av = a.nKeysMax; bv = b.nKeysMax;
		} else {
			av = (a[sortCol] as string | number) ?? '';
			bv = (b[sortCol] as string | number) ?? '';
		}
		if (av < bv) return -sortDir;
		if (av > bv) return sortDir;
		return 0;
	});

	const check = '✓';
	function c(v: number) { return v === 1 ? check : ''; }
	function keyRange(kb: Keyboard) {
		return kb.nKeysMin === kb.nKeysMax
			? String(kb.nKeysMin)
			: `${kb.nKeysMin}–${kb.nKeysMax}`;
	}
</script>

<div class="table-container">
	<input
		class="search-box"
		type="text"
		placeholder="Search keyboards…"
		bind:value={search}
	/>
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th on:click={() => toggleSort('name')}>Name{arrow('name')}</th>
					<th on:click={() => toggleSort('keys')}># Keys{arrow('keys')}</th>
					<th on:click={() => toggleSort('numRows')}># Rows{arrow('numRows')}</th>
					<th on:click={() => toggleSort('colStagger')}>Col Stagger{arrow('colStagger')}</th>
					<th>Row?</th>
					<th>Num Row?</th>
					<th>DIY?</th>
					<th>Pre-built?</th>
					<th>Encoder?</th>
					<th>Wireless?</th>
					<th>One-piece?</th>
					<th>MX?</th>
					<th>Choc V1?</th>
					<th>Choc V2?</th>
					<th>Links</th>
					<th>PDF</th>
				</tr>
			</thead>
			<tbody>
				{#each sorted as kb (kb.id)}
					<tr>
						<td>{kb.name}</td>
						<td>{keyRange(kb)}</td>
						<td>{kb.numRows}</td>
						<td>{kb.colStagger}</td>
						<td>{c(kb.rowStagger)}</td>
						<td>{c(kb.hasNumRow)}</td>
						<td>{c(kb.diy)}</td>
						<td>{c(kb.prebuilt)}</td>
						<td>{c(kb.rotaryEncoder)}</td>
						<td>{c(kb.wireless)}</td>
						<td>{c(kb.onePiece)}</td>
						<td>{c(kb.mxCompatible)}</td>
						<td>{c(kb.chocV1)}</td>
						<td>{c(kb.chocV2)}</td>
						<td class="links-cell">
							{#if kb.url_source}
								<a href={kb.url_source} target="_blank" rel="noopener" title="Source">
									<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.6.11.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>
								</a>
							{/if}
							{#if kb.url_store}
								<a href={kb.url_store} target="_blank" rel="noopener" title="Store">
									<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96C5 16.1 6.9 18 9 18h12v-2H9.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63H19c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0023.46 5H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/></svg>
								</a>
							{/if}
						</td>
						<td class="links-cell">
							{#if kb.pdf_path_a4}
								<a href="/images{kb.pdf_path_a4}" target="_blank" title="A4 PDF">A4</a>
							{/if}
							{#if kb.pdf_path_letter}
								<a href="/images{kb.pdf_path_letter}" target="_blank" title="Letter PDF">Ltr</a>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.table-container {
		display: flex;
		flex-direction: column;
		height: 100%;
		gap: 0.75rem;
	}
	.search-box {
		background: #111;
		border: 1px solid #333;
		color: #fff;
		padding: 6px 10px;
		font-size: 14px;
		border-radius: 3px;
		width: 280px;
	}
	.search-box::placeholder { color: #555; }
	.table-wrap {
		overflow: auto;
		flex: 1;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		background: #060606;
		font-size: 13px;
		color: #999;
	}
	thead tr {
		border-bottom: 2px solid #333;
	}
	th {
		padding: 6px 8px;
		text-align: left;
		color: #fff;
		font-family: Exo, sans-serif;
		white-space: nowrap;
		cursor: pointer;
		user-select: none;
	}
	th:hover { color: #ccc; }
	td {
		padding: 4px 8px;
		border-bottom: 1px solid #1a1a1a;
		white-space: nowrap;
	}
	tbody tr:hover td { background: #111; }
	.links-cell {
		display: flex;
		gap: 0.4rem;
		align-items: center;
	}
	.links-cell a { color: #999; text-decoration: none; }
	.links-cell a:hover { color: #fff; }
	.icon { width: 16px; height: 16px; vertical-align: middle; }
</style>
