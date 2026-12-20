// 20-color palette ported from code/functions.R (palette2)
// Index 0 is white (used for border/scale), keyboard colors start at index 1
export const PALETTE: string[] = [
	'#FFFFFF',
	'#E6194B',
	'#FFE119',
	'#3CB44B',
	'#4363D8',
	'#F58231',
	'#911EB4',
	'#46F0F0',
	'#BCF60C',
	'#FABEBE',
	'#008080',
	'#E6BEFF',
	'#9A6324',
	'#FFFAC8',
	'#AAFFC3',
	'#808000',
	'#FFD8B1',
	'#F032E6',
	'#800000',
	'#000075'
];

export function getKeyboardColor(index: number): string {
	// index 0 → first keyboard color (palette[1])
	// wraps around if more keyboards than colors
	return PALETTE[((index % (PALETTE.length - 1)) + 1)];
}
