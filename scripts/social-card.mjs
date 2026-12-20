// Builds static/social-card.png (1200×630), the preview image for links on social
// media (og:image / twitter:image in src/routes/+layout.svelte).
// Draws real keyboards from static/images/svg, so regenerate after big changes:
//   npm run social-card
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const W = 1200;
const H = 630;

// Keyboards in the overlay, coloured like the site's first picks (colors.ts PALETTE[1..])
const KEYBOARDS = [
	['moonlander', 'Moonlander', '#4363D8'],
	['kyria', 'Kyria', '#FFE119'],
	['sofle_v2', 'Sofle', '#3CB44B'],
	['corne', 'Corne', '#E6194B']
];

// Drawing placement: mm (J-key origin) to card pixels
const SCALE = 2.9; // px per mm
const ORIGIN = [868, 262]; // card position of the right-half J key

const inner = (id) => {
	const s = readFileSync(`static/images/svg/${id}.svg`, 'utf8');
	return s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>'));
};

const drawing = KEYBOARDS.map(
	([id, , color]) => `<g color="${color}" fill="none" stroke="currentColor">${inner(id)}</g>`
).join('');

const keyboards = `
	<g transform="translate(${ORIGIN[0]} ${ORIGIN[1]}) scale(${SCALE})" stroke-width="${0.85}"
		stroke-linecap="round" stroke-linejoin="round">
		<g filter="url(#glow)" opacity="0.55">${drawing}</g>
		${drawing}
	</g>`;

// Key-pitch dot grid (19.05 mm) behind everything, centred on the J key
const pitch = 19.05 * SCALE;
const dots = `
	<pattern id="dots" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse"
		x="${ORIGIN[0] - pitch / 2}" y="${ORIGIN[1] - pitch / 2}">
		<circle cx="${pitch / 2}" cy="${pitch / 2}" r="1.3" fill="#2a2a2a" />
	</pattern>`;

// Legend, right-aligned under the drawing (Exo 20px is about 10.5 px a character)
let lx = W - 60 - KEYBOARDS.reduce((w, [, name]) => w + 22 + name.length * 10.5, 0) - 26 * 3;
const legend = KEYBOARDS.map(([, name, color]) => {
	const item = `<circle cx="${lx + 6}" cy="590" r="6" fill="${color}" />
		<text x="${lx + 20}" y="597" font-size="20" fill="#9a9a9a">${name}</text>`;
	lx += 22 + name.length * 10.5 + 26;
	return item;
}).join('');

// Accent under the title: one bar per keyboard colour
const accent = KEYBOARDS.map(
	([, , color], i) => `<rect x="${74 + i * 30}" y="284" width="24" height="5" rx="2.5" fill="${color}" />`
).join('');

const features = [
	'Overlay layouts at true scale',
	'Print 1:1 vector PDFs',
	'Add your own from any SVG'
]
	.map(
		(t, i) => `<text x="72" y="${372 + i * 46}" font-size="26" fill="#cfcfcf">
			<tspan fill="#666">—</tspan>  ${t}</text>`
	)
	.join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"
	font-family="Exo">
	<defs>
		${dots}
		<radialGradient id="halo" cx="${ORIGIN[0] + 30}" cy="${ORIGIN[1] + 40}" r="420" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#1b1b24" />
			<stop offset="1" stop-color="#000" />
		</radialGradient>
		<linearGradient id="fade" x1="0" x2="1">
			<stop offset="0.38" stop-color="#000" stop-opacity="1" />
			<stop offset="0.58" stop-color="#000" stop-opacity="0" />
		</linearGradient>
		<filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
			<feGaussianBlur stdDeviation="1.6" />
		</filter>
	</defs>
	<rect width="${W}" height="${H}" fill="url(#halo)" />
	<rect width="${W}" height="${H}" fill="url(#dots)" />
	<rect width="${W}" height="${H}" fill="url(#fade)" />
	${keyboards}

	<text x="72" y="168" font-size="76" font-weight="700" fill="#fff">Split Keyboard</text>
	<text x="72" y="252" font-size="76" font-weight="700" fill="#fff">Compare</text>
	${accent}
	${features}
	<text x="72" y="597" font-size="22" fill="#777">jhelvy.github.io/splitKbCompare</text>
	${legend}
</svg>`;

const png = new Resvg(svg, {
	fitTo: { mode: 'width', value: W },
	font: {
		loadSystemFonts: false,
		defaultFontFamily: 'Exo',
		fontFiles: ['400', '600', '700'].map((w) => `scripts/fonts/Exo-${w}.ttf`)
	}
})
	.render()
	.asPng();

writeFileSync('static/social-card.png', png);
console.log(`static/social-card.png  ${W}×${H}  ${(png.length / 1024).toFixed(0)} KB`);
