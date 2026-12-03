// Brand colour presets for QR codes. Hex values copy src/lib/theme/tokens.css
// (light mode); test/qr-payload.test.js checks they still match and that each
// pair has enough contrast to scan.

/** @typedef {{ id: string; label: string; fg: string; bg: string; inverted?: boolean }} QrPreset */
/** @typedef {'none' | 'monogram' | 'mark'} QrLogo */
/** @typedef {'square' | 'rounded'} QrDots */

const NAVY = '#0b0537'; // --baoopn-navy
const CREAM = '#fff5eb'; // --baoopn-cream

/** @type {QrPreset[]} */
export const PRESETS = [
	{ id: 'navy-cream', label: 'Navy on cream', fg: NAVY, bg: CREAM },
	{
		id: 'cream-navy',
		label: 'Cream on navy',
		fg: CREAM,
		bg: NAVY,
		inverted: true
	},
	{ id: 'ink-paper', label: 'Ink on paper', fg: '#3b3552', bg: '#fbf7f2' }, // --ink / --paper
	{ id: 'peach', label: 'Peach', fg: NAVY, bg: '#ffd6c4' }, // --spot-peach
	{ id: 'mint', label: 'Mint', fg: NAVY, bg: '#c8ecd9' }, // --spot-mint
	{ id: 'sky', label: 'Sky', fg: NAVY, bg: '#cfe5fb' }, // --spot-sky
	{ id: 'rose', label: 'Rose', fg: NAVY, bg: '#f9cfdc' }, // --spot-rose
	{ id: 'lavender', label: 'Lavender', fg: NAVY, bg: '#e3d7fb' }, // --spot-lilac
	{ id: 'butter', label: 'Butter', fg: NAVY, bg: '#fbedb3' } // --spot-butter
];

/** @param {string} id */
export function presetById(id) {
	return PRESETS.find((p) => p.id === id) ?? PRESETS[0];
}

/** @type {{ value: QrLogo; label: string }[]} */
export const LOGOS = [
	{ value: 'none', label: 'None' },
	{ value: 'monogram', label: 'Monogram' },
	{ value: 'mark', label: 'Mark' }
];

/**
 * Brand slot for a logo choice: the monogram is the badge, the mark is the
 * bare glasses. Light-on-dark codes get the cream versions.
 * @param {Exclude<QrLogo, 'none'>} logo
 * @param {boolean} dark
 * @returns {'monogram_primary' | 'monogram_inverse' | 'monogram_navy' | 'monogram_cream'}
 */
export function logoSlot(logo, dark) {
	if (logo === 'monogram') return dark ? 'monogram_inverse' : 'monogram_primary';
	return dark ? 'monogram_cream' : 'monogram_navy';
}

/**
 * WCAG relative luminance of a #rrggbb colour.
 * @param {string} hex
 */
export function luminance(hex) {
	const n = parseInt(hex.slice(1), 16);
	const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
		const c = v / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG contrast ratio of two #rrggbb colours.
 * @param {string} a
 * @param {string} b
 */
export function contrast(a, b) {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}
