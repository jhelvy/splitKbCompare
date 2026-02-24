export interface Keyboard {
	id: string;
	name: string;
	nameKeys: string;
	include: number;
	nKeysMin: number;
	nKeysMax: number;
	numRows: number;
	hasNumRow: number;
	hasFuncRow: number;
	colStagger: string;
	rowStagger: number;
	rotaryEncoder: number;
	wireless: number;
	onePiece: number;
	diy: number;
	prebuilt: number;
	mxCompatible: number;
	chocV1: number;
	chocV2: number;
	mxSpacing: number;
	chocSpacing: number;
	openSource: number;
	url_source: string;
	url_store: string;
	pdf_path_a4: string;
	pdf_path_letter: string;
}

function parseCSV(text: string): Keyboard[] {
	const lines = text.trim().split('\n');
	const headers = lines[0].split(',').map((h) => h.trim());

	return lines
		.slice(1)
		.map((line) => {
			// Handle commas inside quoted fields
			const values: string[] = [];
			let current = '';
			let inQuotes = false;
			for (const ch of line) {
				if (ch === '"') {
					inQuotes = !inQuotes;
				} else if (ch === ',' && !inQuotes) {
					values.push(current);
					current = '';
				} else {
					current += ch;
				}
			}
			values.push(current);

			const obj: Record<string, string> = {};
			headers.forEach((h, i) => {
				obj[h] = (values[i] ?? '').trim();
			});

			const num = (k: string) => {
				const v = obj[k];
				return v === 'NA' || v === '' ? 0 : Number(v);
			};

			const kb: Keyboard = {
				id: obj.id,
				name: obj.name,
				nameKeys: '',
				include: num('include'),
				nKeysMin: num('nKeysMin'),
				nKeysMax: num('nKeysMax'),
				numRows: num('numRows'),
				hasNumRow: num('hasNumRow'),
				hasFuncRow: num('hasFuncRow'),
				colStagger: obj.colStagger ?? '',
				rowStagger: num('rowStagger'),
				rotaryEncoder: num('rotaryEncoder'),
				wireless: num('wireless'),
				onePiece: num('onePiece'),
				diy: num('diy'),
				prebuilt: num('prebuilt'),
				mxCompatible: num('mxCompatible'),
				chocV1: num('chocV1'),
				chocV2: num('chocV2'),
				mxSpacing: num('mxSpacing'),
				chocSpacing: num('chocSpacing'),
				openSource: num('openSource'),
				url_source: obj.url_source === 'NA' ? '' : (obj.url_source ?? ''),
				url_store: obj.url_store === 'NA' ? '' : (obj.url_store ?? ''),
				pdf_path_a4: obj.pdf_path_a4 ?? '',
				pdf_path_letter: obj.pdf_path_letter ?? ''
			};

			kb.nameKeys =
				kb.nKeysMin === kb.nKeysMax
					? `${kb.name} (${kb.nKeysMin})`
					: `${kb.name} (${kb.nKeysMin} - ${kb.nKeysMax})`;

			return kb;
		})
		.filter((kb) => kb.include === 1);
}

let _keyboards: Keyboard[] | null = null;

export async function loadKeyboards(): Promise<Keyboard[]> {
	if (_keyboards) return _keyboards;
	const res = await fetch('/data/keyboards.csv');
	const text = await res.text();
	_keyboards = parseCSV(text);
	return _keyboards;
}
