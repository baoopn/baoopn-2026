// Draw a QR code from uqr's module matrix: an SVG string for the preview and
// a PNG for download. Plain JS so `node --test` can load the SVG part.
import { encode } from 'uqr';

/** @typedef {import('./presets.js').QrDots} QrDots */
/** @typedef {{ href: string | null; w: number; h: number }} QrLogoRef */
/** @typedef {{ x: number; y: number; w: number; h: number }} Box */
/**
 * @typedef {{
 *   fg: string;
 *   bg: string;
 *   dots?: QrDots;
 *   logo?: QrLogoRef | null;
 *   quiet?: number;
 *   size?: number;
 * }} SvgOptions
 */

/** Share of the symbol width the logo plate covers. ECC H recovers up to 30%. */
export const PLATE_SHARE = 0.22;

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Module matrix for a payload, without a quiet zone. With a logo the code
 * uses error correction H so the modules under the plate can go; without, M.
 * @param {string} text
 * @param {{ logo?: boolean }} [opts]
 * @returns {boolean[][]}
 */
export function qrMatrix(text, { logo = false } = {}) {
	return encode(text, { ecc: logo ? 'H' : 'M', border: 0 }).data;
}

/**
 * Where the logo plate and the logo sit, in modules from the symbol's top
 * left (quiet zone excluded). The plate snaps to whole modules and has the
 * same parity as the symbol, so it stays centred on the grid.
 * @param {number} n modules per side
 * @param {{ w: number; h: number }} logo intrinsic logo size, for its aspect ratio
 */
export function plateLayout(n, logo) {
	let p = Math.max(3, Math.round(n * PLATE_SHARE));
	if ((n - p) % 2 !== 0) p += 1;
	const start = (n - p) / 2;
	const pad = p * 0.14;
	const inner = p - 2 * pad;
	const ratio = logo.w > 0 && logo.h > 0 ? logo.w / logo.h : 1;
	const w = ratio >= 1 ? inner : inner * ratio;
	const h = ratio >= 1 ? inner / ratio : inner;
	return {
		plate: { x: start, y: start, w: p, h: p },
		logo: { x: start + (p - w) / 2, y: start + (p - h) / 2, w, h }
	};
}

/**
 * Logo box for toPng, in viewBox units (quiet zone included).
 * @param {number} n modules per side
 * @param {{ w: number; h: number }} logo
 * @param {number} [quiet]
 */
export function logoBox(n, logo, quiet = 4) {
	const l = plateLayout(n, logo).logo;
	return {
		box: { x: l.x + quiet, y: l.y + quiet, w: l.w, h: l.h },
		total: n + 2 * quiet
	};
}

/** @param {string} s */
function escapeAttr(s) {
	return s.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c
	);
}

/**
 * Only web and same-origin URLs reach the SVG.
 * @param {string} href
 */
function safeHref(href) {
	if (/^https?:\/\//i.test(href) || /^\/(?!\/)/.test(href)) return escapeAttr(href);
	throw new Error('Logo URL must be http(s) or a same-origin path');
}

/**
 * Centres of the alignment patterns (row, column) for an n-module symbol,
 * including the ones that overlap the finders (callers drop those).
 * @param {number} n
 * @returns {[number, number][]}
 */
export function alignmentCentres(n) {
	const version = (n - 17) / 4;
	if (version < 2) return [];
	const count = Math.floor(version / 7) + 2;
	const step = version === 32 ? 26 : Math.ceil((n - 13) / (2 * count - 2)) * 2;
	/** @type {number[]} */
	const pos = [6];
	for (let p = n - 7; pos.length < count; p -= step) pos.splice(1, 0, p);
	/** @type {[number, number][]} */
	const out = [];
	for (const r of pos) for (const c of pos) out.push([r, c]);
	return out;
}

/** @param {number} v */
const num = (v) => String(Math.round(v * 1000) / 1000);

/**
 * Rounded rectangle path, so the finder rings can be one even-odd path.
 * @param {number} x
 * @param {number} y
 * @param {number} s side
 * @param {number} r corner radius
 */
function roundRect(x, y, s, r) {
	const e = s - 2 * r;
	return (
		`M${num(x + r)} ${num(y)}h${num(e)}a${num(r)} ${num(r)} 0 0 1 ${num(r)} ${num(r)}` +
		`v${num(e)}a${num(r)} ${num(r)} 0 0 1 ${num(-r)} ${num(r)}h${num(-e)}` +
		`a${num(r)} ${num(r)} 0 0 1 ${num(-r)} ${num(-r)}v${num(-e)}a${num(r)} ${num(r)} 0 0 1 ${num(r)} ${num(-r)}z`
	);
}

/**
 * QR code as an SVG string. Every interpolated value is a number, a checked
 * #rrggbb colour or an escaped URL, so it is safe to inline with {@html}.
 * With logo.href null the plate is drawn empty (toPng paints the logo).
 * @param {boolean[][]} matrix
 * @param {SvgOptions} opts
 */
export function toSvg(matrix, { fg, bg, dots = 'square', logo = null, quiet = 4, size }) {
	if (!HEX.test(fg) || !HEX.test(bg)) throw new Error('Colours must be #rrggbb');
	const n = matrix.length;
	const total = n + 2 * quiet;
	const layout = logo ? plateLayout(n, logo) : null;
	const p = layout?.plate;
	/** @type {(r: number, c: number) => boolean} */
	const cleared = (r, c) => !!p && r >= p.y && r < p.y + p.h && c >= p.x && c < p.x + p.w;
	/** @type {(r: number, c: number) => boolean} */
	const finder = (r, c) => (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7);

	let d = '';
	if (dots === 'rounded') {
		const rad = 0.45;
		// Only the rings drawn below: patterns under the finders or the plate keep the usual rules.
		const align = alignmentCentres(n).filter(([r, c]) => !finder(r, c) && !cleared(r, c));
		/** @type {(r: number, c: number) => boolean} */
		const inAlign = (r, c) =>
			align.some(([ar, ac]) => Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2);
		for (let r = 0; r < n; r++) {
			for (let c = 0; c < n; c++) {
				if (!matrix[r][c] || finder(r, c) || inAlign(r, c) || cleared(r, c)) continue;
				const cx = c + quiet + 0.5 - rad;
				const cy = r + quiet + 0.5;
				d += `M${num(cx)} ${num(cy)}a${rad} ${rad} 0 1 0 ${rad * 2} 0a${rad} ${rad} 0 1 0 ${-rad * 2} 0z`;
			}
		}
		for (const [fr, fc] of [
			[0, 0],
			[0, n - 7],
			[n - 7, 0]
		]) {
			const x = fc + quiet;
			const y = fr + quiet;
			d += roundRect(x, y, 7, 2) + roundRect(x + 1, y + 1, 5, 1.4) + roundRect(x + 2, y + 2, 3, 1);
		}
		// Alignment patterns stay solid rings: scanners use them to correct
		// perspective, and loose dots there hurt detection.
		for (const [ar, ac] of align) {
			const x = ac - 2 + quiet;
			const y = ar - 2 + quiet;
			d +=
				roundRect(x, y, 5, 1.2) + roundRect(x + 1, y + 1, 3, 0.6) + roundRect(x + 2, y + 2, 1, 0.5);
		}
	} else {
		// One subpath per horizontal run keeps the path short and seam-free.
		for (let r = 0; r < n; r++) {
			let c = 0;
			while (c < n) {
				if (!matrix[r][c] || cleared(r, c)) {
					c++;
					continue;
				}
				const from = c;
				while (c < n && matrix[r][c] && !cleared(r, c)) c++;
				d += `M${from + quiet} ${r + quiet}h${c - from}v1h${from - c}z`;
			}
		}
	}

	const dim = size ? ` width="${num(size)}" height="${num(size)}"` : '';
	const crisp = dots === 'square' ? ' shape-rendering="crispEdges"' : '';
	let out =
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}"${dim}>` +
		`<rect width="${total}" height="${total}" fill="${bg}"/>` +
		`<path d="${d}" fill="${fg}" fill-rule="evenodd"${crisp}/>`;
	if (layout) {
		const pl = layout.plate;
		out += `<rect x="${num(pl.x + quiet)}" y="${num(pl.y + quiet)}" width="${pl.w}" height="${pl.h}" rx="${num(pl.w * 0.18)}" fill="${bg}"/>`;
		if (logo?.href) {
			const l = layout.logo;
			out += `<image href="${safeHref(logo.href)}" x="${num(l.x + quiet)}" y="${num(l.y + quiet)}" width="${num(l.w)}" height="${num(l.h)}"/>`;
		}
	}
	return out + '</svg>';
}

/**
 * Load an image for the PNG export. crossOrigin keeps the canvas readable
 * when the media host sends CORS headers. The ?cors=1 query gives the
 * request its own cache entry, so the browser never reuses a copy it cached
 * without CORS headers (from the preview's plain <image>), which would taint
 * the canvas.
 * @param {string} src
 * @returns {Promise<HTMLImageElement>}
 */
export function loadImage(src) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.decoding = 'async';
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error('Could not load the logo'));
		const url = new URL(src, location.href);
		url.searchParams.set('cors', '1');
		img.src = url.href;
	});
}

/**
 * Rasterise an SVG from toSvg to a PNG. Pass the SVG with logo.href null and
 * the loaded logo with its box (in viewBox units, quiet zone included): an
 * SVG drawn through <img> cannot load its own external images. Rejects with
 * a SecurityError when the logo taints the canvas; retry without it.
 * @param {string} svg
 * @param {number} size output width and height in pixels
 * @param {{ img: CanvasImageSource; box: Box; total: number } | null} [logo]
 * @returns {Promise<Blob>}
 */
export async function toPng(svg, size, logo = null) {
	const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
	try {
		const img = new Image();
		img.src = url;
		await img.decode();
		const canvas = document.createElement('canvas');
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('Canvas is not available');
		ctx.drawImage(img, 0, 0, size, size);
		if (logo) {
			const s = size / logo.total;
			const b = logo.box;
			ctx.drawImage(logo.img, b.x * s, b.y * s, b.w * s, b.h * s);
		}
		return await new Promise((resolve, reject) => {
			canvas.toBlob(
				(blob) => (blob ? resolve(blob) : reject(new Error('Could not make the PNG'))),
				'image/png'
			);
		});
	} finally {
		URL.revokeObjectURL(url);
	}
}
