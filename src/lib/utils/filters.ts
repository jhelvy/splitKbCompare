import type { Keyboard } from '$lib/data/keyboards';

export interface FilterState {
	numKeys: [number, number];
	numRows: [number, number];
	// One-var filters (value = selected options array, empty = all)
	hasNumRow: number[];      // 0 or 1
	colStagger: string[];     // 'Aggressive' | 'Moderate' | 'None'
	rowStagger: number[];
	rotaryEncoder: number[];
	wireless: number[];
	onePiece: number[];
	openSource: number[];
	// Multi-var filters (selected column names that must all be 1)
	switchType: string[];     // 'mxCompatible' | 'chocV1' | 'chocV2'
	availability: string[];   // 'diy' | 'prebuilt'
}

export const DEFAULT_FILTER_STATE: FilterState = {
	numKeys: [30, 120],
	numRows: [3, 6],
	hasNumRow: [],
	colStagger: [],
	rowStagger: [],
	rotaryEncoder: [],
	wireless: [],
	onePiece: [],
	openSource: [],
	switchType: [],
	availability: []
};

type KeyboardNumericKey = keyof {
	[K in keyof Keyboard as Keyboard[K] extends number ? K : never]: Keyboard[K];
};

export function filterKeyboards(keyboards: Keyboard[], filter: FilterState): Keyboard[] {
	return keyboards.filter((kb) => {
		// Range filters
		if (kb.nKeysMin < filter.numKeys[0] || kb.nKeysMax > filter.numKeys[1]) return false;
		if (kb.numRows < filter.numRows[0] || kb.numRows > filter.numRows[1]) return false;

		// One-var filters
		const oneVarChecks: Array<[keyof Keyboard, (number | string)[]]> = [
			['hasNumRow', filter.hasNumRow],
			['colStagger', filter.colStagger],
			['rowStagger', filter.rowStagger],
			['rotaryEncoder', filter.rotaryEncoder],
			['wireless', filter.wireless],
			['onePiece', filter.onePiece],
			['openSource', filter.openSource]
		];
		for (const [col, selected] of oneVarChecks) {
			if (selected.length > 0 && !selected.includes(kb[col] as never)) return false;
		}

		// Multi-var filters: ALL selected columns must equal 1
		const allSwitchCols = [...filter.switchType, ...filter.availability];
		for (const col of allSwitchCols) {
			if ((kb as unknown as Record<string, unknown>)[col] !== 1) return false;
		}

		return true;
	});
}

export function sortKeyboards(keyboards: Keyboard[], sortBy: 'name' | 'keys'): Keyboard[] {
	return [...keyboards].sort((a, b) => {
		if (sortBy === 'name') {
			return a.id.localeCompare(b.id);
		}
		// Sort by # keys desc, then name
		if (b.nKeysMax !== a.nKeysMax) return b.nKeysMax - a.nKeysMax;
		if (b.nKeysMin !== a.nKeysMin) return b.nKeysMin - a.nKeysMin;
		return a.id.localeCompare(b.id);
	});
}
