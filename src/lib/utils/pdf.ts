// True-scale vector PDF of the keyboard overlay: the overlay frame (265 x 200 mm)
// centred on a landscape page, one page per half. Browser only.

import type { jsPDF } from 'jspdf';
import { buildOverlaySvg, loadKeyboardSvgs, placeLabels, FRAME, type Half, type OverlayItem } from './overlay';

export interface PdfOptions {
	pageSize: 'a4' | 'letter';
	halves: Half[];
}

export async function buildOverlayPdf(items: OverlayItem[], opts: PdfOptions): Promise<jsPDF> {
	const [{ jsPDF }, shapes] = await Promise.all([
		import('jspdf'),
		loadKeyboardSvgs(items.map((it) => it.id)),
		import('svg2pdf.js') // adds pdf.svg()
	]);

	const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: opts.pageSize });
	const pw = pdf.internal.pageSize.getWidth();
	const ph = pdf.internal.pageSize.getHeight();

	// svg2pdf reads computed styles, so the SVG must be in the document while it renders
	const host = document.createElement('div');
	host.style.cssText = 'position:absolute;left:-10000px;top:0;width:0;height:0;overflow:hidden';
	document.body.appendChild(host);
	try {
		for (let i = 0; i < opts.halves.length; i++) {
			const half = opts.halves[i];
			if (i > 0) pdf.addPage(opts.pageSize, 'landscape');
			const labels = await placeLabels(items, shapes, half, 'print');
			host.innerHTML = buildOverlaySvg(items, shapes, { half, mode: 'print', labels });
			await pdf.svg(host.firstElementChild as SVGSVGElement, {
				x: (pw - FRAME.w) / 2,
				y: (ph - FRAME.h) / 2,
				width: FRAME.w,
				height: FRAME.h
			});
			pdf.setFontSize(8);
			pdf.setTextColor(120);
			pdf.text(
				`${half === 'right' ? 'Right half' : 'Left half (mirrored)'} · ` +
					'print at 100% / actual size · check: scale bar = 5 cm',
				pw / 2,
				ph - 4,
				{ align: 'center' }
			);
		}
	} finally {
		host.remove();
	}
	return pdf;
}
