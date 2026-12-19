import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		adapter: adapter({
			fallback: '404.html'
		}),
		// GitHub Pages serves the site under the repo name (/splitKbCompare);
		// the deploy workflow sets BASE_PATH. Empty for local dev and preview.
		paths: {
			base: process.env.BASE_PATH ?? ''
		}
	}
};

export default config;
