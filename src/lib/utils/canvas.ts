import { getKeyboardColor } from './colors';

// Pre-load an image from a URL, returns a promise
export function loadImage(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = reject;
		img.src = src;
	});
}

// Pre-load all keyboard images into a map
export async function loadAllImages(ids: string[]): Promise<Map<string, HTMLImageElement>> {
	const allIds = ['scale', 'border', ...ids];
	const results = await Promise.allSettled(
		allIds.map(async (id) => {
			const img = await loadImage(`/images/png/${id}.png`);
			return [id, img] as [string, HTMLImageElement];
		})
	);
	const entries = results
		.filter((r): r is PromiseFulfilledResult<[string, HTMLImageElement]> => r.status === 'fulfilled')
		.map((r) => r.value);
	return new Map(entries);
}

// Colorize an image: replace all non-transparent pixels with the given color
// Mirrors R's image_colorize(opacity=100, color=...)
export function colorizeImage(img: HTMLImageElement, color: string): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = img.naturalWidth;
	c.height = img.naturalHeight;
	const ctx = c.getContext('2d')!;
	ctx.drawImage(img, 0, 0);
	ctx.globalCompositeOperation = 'source-atop';
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, c.width, c.height);
	return c;
}

export interface ComposeOptions {
	half?: 'left' | 'right' | 'both';
	print?: boolean; // true = black lines on transparent background
}

// Compose the overlay image on a canvas element
// Screen mode: black background, each keyboard colorized, scale/border white
// Print mode:  transparent background, all lines black
export function composeOverlay(
	canvas: HTMLCanvasElement,
	selectedIds: string[],
	imageCache: Map<string, HTMLImageElement>,
	options: ComposeOptions = {}
): void {
	const scale = imageCache.get('scale');
	const border = imageCache.get('border');
	if (!scale || !border) return;

	const print = options.print ?? false;
	const ctx = canvas.getContext('2d')!;
	const W = canvas.width;
	const H = canvas.height;

	ctx.clearRect(0, 0, W, H);

	if (!print) {
		// Screen: black background
		ctx.fillStyle = '#000000';
		ctx.fillRect(0, 0, W, H);
	}

	// Flip for right half
	const half = options.half ?? 'both';
	if (half === 'right') {
		ctx.save();
		ctx.translate(W, 0);
		ctx.scale(-1, 1);
	}

	// Draw scale
	const scaleColored = colorizeImage(scale, print ? '#000000' : '#FFFFFF');
	ctx.drawImage(scaleColored, 0, 0, W, H);

	// Draw each keyboard
	selectedIds.forEach((id, i) => {
		const img = imageCache.get(id);
		if (!img) return;
		const color = print ? '#000000' : getKeyboardColor(i);
		const colored = colorizeImage(img, color);
		ctx.globalCompositeOperation = 'source-over';
		ctx.drawImage(colored, 0, 0, W, H);
	});

	// Draw border
	const borderColored = colorizeImage(border, print ? '#000000' : '#FFFFFF');
	ctx.globalCompositeOperation = 'source-over';
	ctx.drawImage(borderColored, 0, 0, W, H);

	if (half === 'right') {
		ctx.restore();
	}
}
