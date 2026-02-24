import { writable } from 'svelte/store';
import type { FilterState } from '$lib/utils/filters';
import { DEFAULT_FILTER_STATE } from '$lib/utils/filters';

export const selectedIds = writable<string[]>(['kyria']);
export const filterState = writable<FilterState>({ ...DEFAULT_FILTER_STATE });
export const sortBy = writable<'name' | 'keys'>('name');
export const imageCache = writable<Map<string, HTMLImageElement>>(new Map());
