import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';

// The root has no page of its own; prerendered as a redirect to /compare
export function load() {
	redirect(308, resolve('/compare'));
}
