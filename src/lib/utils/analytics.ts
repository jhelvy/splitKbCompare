// GoatCounter (https://splitkbcompare.goatcounter.com): cookie-free page views and events.
// The script tag is in app.html with no_onload, so page views are counted here on every
// SvelteKit navigation. GoatCounter skips localhost by itself, so dev is never counted.
// If the script is blocked (ad blocker), nothing is sent and nothing breaks.
import { browser } from '$app/environment';

type GoatCounter = { count?: (vars: Record<string, unknown>) => void };

declare global {
	interface Window {
		goatcounter?: GoatCounter;
	}
}

const queue: Record<string, unknown>[] = [];

function flush() {
	const count = window.goatcounter?.count;
	if (count) for (const vars of queue.splice(0)) count(vars);
}

function send(vars: Record<string, unknown>) {
	if (!browser) return;
	queue.push(vars);
	if (window.goatcounter?.count) flush();
	else {
		// The script loads async: count once it has run
		document.getElementById('goatcounter')?.addEventListener('load', flush, { once: true });
	}
}

/** A page view; `path` without the query string, so /compare?keyboards=… counts as /compare. */
export function trackPage(path: string) {
	send({ path });
}

/** An event, e.g. trackEvent('pdf-overlay', 'corne, kyria'). Listed beside pages in the dashboard. */
export function trackEvent(name: string, title?: string) {
	send({ path: name, title: title ?? name, event: true });
}
