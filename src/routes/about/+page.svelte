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
			Click the "Download Overlay PDF" button to download a printable PDF of the true-to-scale
			keyboard layouts (A4 or Letter sizes).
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
			This is a static SvelteKit app — all image compositing happens in the browser via the Canvas
			API. No server required. Keyboard layout PNGs are colorized and overlaid in real time as you
			select keyboards.
		</p>
		<p>
			The original app was built with
			<a href="https://shiny.posit.co/" target="_blank" rel="noopener">R Shiny</a>
			and used the
			<a
				href="https://cran.r-project.org/web/packages/magick/vignettes/intro.html"
				target="_blank"
				rel="noopener">magick</a
			>
			library for image processing.
		</p>
		<p>
			<a href="https://github.com/jhelvy/splitKbCompare" target="_blank" rel="noopener"
				>Open source on GitHub</a
			>
			· Copyright &copy; 2020 John Helveston · MIT License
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
