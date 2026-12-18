import { writable } from 'svelte/store';
import type { FilterState } from '$lib/utils/filters';
import { DEFAULT_FILTER_STATE } from '$lib/utils/filters';
import type { Half } from '$lib/utils/overlay';

export const selectedIds = writable<string[]>(['kyria']);
export const filterState = writable<FilterState>({ ...DEFAULT_FILTER_STATE });
export const sortBy = writable<'name' | 'keys'>('name');
// Keyboard drawings are right halves; 'left' mirrors them
export const half = writable<Half>('right');
