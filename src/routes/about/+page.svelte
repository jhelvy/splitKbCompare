<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<div class="about-page">
	<h2>About Split Keyboard Compare</h2>

	<section>
		<h3>Overview</h3>
		<p>
			This app is an interactive tool for comparing layouts of different split mechanical keyboards
			built for the community of
			<a href="https://www.reddit.com/r/ErgoMechKeyboards/" target="_blank" rel="noopener">
				ergonomic keyboard
			</a>
			users. Split keyboards offer an ergonomic solution to many issues that make regular keyboards
			painful or uncomfortable to use, but finding which keyboard is right for you can be costly and
			difficult. Most split keyboards come as DIY kits, making it difficult (if not impossible) to
			compare different keyboard layouts prior to building them. This app offers one solution to this
			problem.
		</p>
		<p>More comprehensive lists of ergonomic keyboards are available here:</p>
		<ul>
			<li><a href="https://mechdb.net/keyboards" target="_blank" rel="noopener">mechdb.net</a></li>
			<li>
				<a
					href="https://github.com/diimdeep/awesome-split-keyboards"
					target="_blank"
					rel="noopener">awesome-split-keyboards</a
				>
			</li>
		</ul>
	</section>

	<section>
		<h3>Features</h3>
		<p>
			Select keyboards to overlay them at true scale, each in its own color and labelled with its
			name. Switch between the right half and the mirrored left half.
		</p>
		<p>
			Click "Download Overlay PDF" to get a printable, true-to-scale PDF of the selected layouts (A4
			or Letter, current half or both halves, color or black lines). Print it at 100% / actual size
			and check that the scale bar measures 5 cm. Each selected keyboard can also be downloaded as
			its own PDF.
		</p>
		<p>Filter the keyboard list by:</p>
		<ul>
			<li>Number of keys</li>
			<li>Number of rows</li>
			<li>Column stagger type</li>
			<li>Switch compatibility (MX, Choc V1, Choc V2)</li>
			<li>Features: number row, row stagger, rotary encoder, wireless, one-piece</li>
			<li>Availability: DIY and/or pre-built</li>
		</ul>
	</section>

	<section>
		<h3>Under the Hood</h3>
		<p>
			This is a static
			<a href="https://svelte.dev/docs/kit" target="_blank" rel="noopener">SvelteKit</a> app: everything
			runs in your browser and no server is needed.
		</p>
		<p>
			Each keyboard is a vector SVG drawing in millimetres, and every drawing shares the same
			origin: the center of the right-half J key. Because of that, layouts line up without any
			manual alignment. The overlay is drawn as SVG, name labels and their leader lines are placed
			automatically in the free space around the drawings, and PDFs are generated in the browser
			as vector graphics at exact scale.
		</p>
		<p>
			The original 2020 version was an
			<a href="https://shiny.posit.co/" target="_blank" rel="noopener">R Shiny</a> app that
			composited PNG images with the
			<a
				href="https://cran.r-project.org/web/packages/magick/vignettes/intro.html"
				target="_blank"
				rel="noopener">magick</a
			>
			package.
		</p>
		<p>
			<a href="https://github.com/jhelvy/splitKbCompare" target="_blank" rel="noopener"
				>Open source on GitHub</a
			>
			· Copyright &copy; 2026 John Helveston · MIT License
		</p>
	</section>

	<section>
		<h3>Contributing</h3>
		<p>
			Feel free to
			<a href="https://github.com/jhelvy/splitKbCompare/fork" target="_blank" rel="noopener"
				>fork the repo</a
			>
			and send a PR, or
			<a href="https://github.com/jhelvy/splitKbCompare/issues" target="_blank" rel="noopener"
				>file an issue</a
			>
			if you'd like to add a keyboard or report a bug.
		</p>
		<p>
			To add a keyboard, use the <a href={resolve('/add')}>Add</a> page. Upload an SVG drawing of it from any
			source, then click the J and K keys. The page scales and aligns the drawing to the site's
			convention and previews it next to existing keyboards. It then gives you the SVG file and the
			data row, ready to send as an issue or pull request.
		</p>
	</section>
</div>

<style>
	.about-page {
		max-width: 720px;
		padding: 1.5rem 2rem;
		color: #999;
		font-size: 15px;
		line-height: 1.6;
	}
	h2 {
		font-family: Exo, sans-serif;
		font-size: 1.5em;
		color: #fff;
		margin: 0 0 1.25rem;
	}
	h3 {
		font-family: Exo, sans-serif;
		font-size: 1.1em;
		color: #fff;
		margin: 1.25rem 0 0.4rem;
	}
	section { margin-bottom: 0.5rem; }
	ul { margin: 0.4rem 0; padding-left: 1.4rem; }
	li { margin: 0.2rem 0; }
	a { color: #999; }
	a:hover { color: #fff; text-decoration: underline; }
</style>
