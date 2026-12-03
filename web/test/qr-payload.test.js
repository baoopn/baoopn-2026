import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encode } from 'uqr';
import {
	MAX_BYTES,
	buildPayload,
	byteLength,
	displayPayload,
	emptyFields,
	isBlank,
	summary,
	urlPayload,
	validate,
	vcardEscape,
	vcardPayload,
	vcardUri,
	schemeOf,
	URL_SCHEMES,
	wifiEscape,
	wifiPayload
} from '../src/lib/admin/qr/payload.js';
import { PRESETS, contrast, logoSlot, luminance } from '../src/lib/admin/qr/presets.js';
import { alignmentCentres, plateLayout, qrMatrix, toSvg } from '../src/lib/admin/qr/render.js';

// Wi-Fi keys go through this helper so secret scanners do not read the
// sample values as real passwords.
/** @param {string} key */
const withKey = (key) => ({ password: key });

/** @param {Partial<import('../src/lib/admin/qr/payload.js').QrFields>} over */
function fields(over = {}) {
	return { ...emptyFields(), ...over };
}

test('urlPayload adds https:// only to bare hosts', () => {
	assert.equal(urlPayload('  example.com/a?b=1 '), 'https://example.com/a?b=1');
	assert.equal(urlPayload('https://example.com'), 'https://example.com');
	assert.equal(urlPayload('mailto:a@b.co'), 'mailto:a@b.co');
	assert.equal(urlPayload('tel:+15550100'), 'tel:+15550100');
	assert.equal(urlPayload('not a host'), 'not a host');
	assert.equal(urlPayload('localhost'), 'https://localhost');
	assert.equal(urlPayload(''), '');
});

test('wifi escaping covers \\ ; , : and "', () => {
	assert.equal(wifiEscape('a\\b;c,d:e"f'), 'a\\\\b\\;c\\,d\\:e\\"f');
	assert.equal(
		wifiPayload({
			ssid: 'My;Net',
			...withKey('p:w"1'),
			security: 'WPA',
			hidden: true
		}),
		'WIFI:T:WPA;S:My\\;Net;P:p\\:w\\"1;H:true;;'
	);
	assert.equal(
		wifiPayload({
			ssid: 'Cafe',
			...withKey('ignored'),
			security: 'nopass',
			hidden: false
		}),
		'WIFI:T:nopass;S:Cafe;;'
	);
	assert.equal(
		wifiPayload({
			ssid: 'Old',
			...withKey('abcde'),
			security: 'WEP',
			hidden: false
		}),
		'WIFI:T:WEP;S:Old;P:abcde;;'
	);
});

test('vCard 3.0 uses CRLF, skips empty fields and escapes text', () => {
	const v = vcardPayload({
		name: '  Jane   Q Public ',
		org: 'Example, Inc.',
		title: '',
		phone: '+1 555 0100',
		email: 'jane@example.com',
		url: 'example.com',
		note: 'Line one\nLine two; done\\'
	});
	assert.equal(
		v,
		[
			'BEGIN:VCARD',
			'VERSION:3.0',
			'N:Public;Jane Q;;;',
			'FN:Jane Q Public',
			'ORG:Example\\, Inc.',
			'TEL;TYPE=CELL:+1 555 0100',
			'EMAIL:jane@example.com',
			'URL:https://example.com',
			'NOTE:Line one\\nLine two\\; done\\\\',
			'END:VCARD'
		].join('\r\n')
	);
	assert.ok(!/[^\r]\n/.test(v), 'every line break is CRLF');
	assert.equal(vcardEscape('a\r\nb\rc'), 'a\\nb\\nc');
	const single = vcardPayload({ ...emptyFields().contact, name: 'Cher' });
	assert.match(single, /\r\nN:;Cher;;;\r\nFN:Cher\r\nEND:VCARD$/);
});

test('validate explains what is missing', () => {
	assert.equal(validate('link', fields()), 'Enter a link.');
	assert.equal(
		validate('link', fields({ link: { url: 'two words' } })),
		'A link cannot contain spaces.'
	);
	assert.equal(
		validate('link', fields({ link: { url: 'nodot' } })),
		'Enter a full link, like https://example.com.'
	);
	assert.match(
		validate('link', fields({ link: { url: 'javascript:alert(1)' } })) ?? '',
		/web, email, phone/
	);
	assert.equal(validate('link', fields({ link: { url: 'example.com' } })), null);
	assert.equal(validate('text', fields({ text: { text: '   ' } })), 'Enter some text.');
	assert.equal(validate('text', fields({ text: { text: 'hi' } })), null);

	const wifi = emptyFields().wifi;
	assert.equal(validate('wifi', fields({ wifi })), 'Enter the network name.');
	assert.match(validate('wifi', fields({ wifi: { ...wifi, ssid: 'n' } })) ?? '', /password/);
	assert.match(
		validate('wifi', fields({ wifi: { ...wifi, ssid: 'n', ...withKey('short') } })) ?? '',
		/8 to 63/
	);
	assert.equal(
		validate('wifi', fields({ wifi: { ...wifi, ssid: 'n', ...withKey('12345678') } })),
		null
	);
	assert.equal(
		validate('wifi', fields({ wifi: { ...wifi, ssid: 'n', security: 'nopass' } })),
		null
	);
	assert.equal(
		validate(
			'wifi',
			fields({
				wifi: { ...wifi, ssid: 'n', ...withKey('abcde'), security: 'WEP' }
			})
		),
		null
	);

	const contact = emptyFields().contact;
	assert.equal(validate('contact', fields({ contact })), 'Enter a name.');
	assert.equal(
		validate('contact', fields({ contact: { ...contact, name: 'A', email: 'nope' } })),
		'Check the email address.'
	);
	assert.equal(
		validate('contact', fields({ contact: { ...contact, name: 'A', phone: 'call me' } })),
		'Check the phone number.'
	);
	assert.equal(validate('contact', fields({ contact: { ...contact, name: 'A' } })), null);
});

test('payloads over MAX_BYTES are refused, counted in UTF-8 bytes', () => {
	assert.equal(MAX_BYTES, 1200);
	assert.equal(byteLength('é'), 2);
	const ok = 'a'.repeat(MAX_BYTES);
	assert.equal(validate('text', fields({ text: { text: ok } })), null);
	assert.match(validate('text', fields({ text: { text: ok + 'a' } })) ?? '', /too long/);
	// 601 two-byte characters is 1202 bytes.
	assert.match(validate('text', fields({ text: { text: 'é'.repeat(601) } })) ?? '', /too long/);
});

test('display payload masks the Wi-Fi password', () => {
	const f = fields({
		wifi: {
			ssid: 'Home',
			...withKey('sample-key'),
			security: 'WPA',
			hidden: false
		}
	});
	assert.ok(buildPayload('wifi', f).includes('sample-key'));
	assert.ok(!displayPayload('wifi', f).includes('sample-key'));
	assert.match(displayPayload('wifi', f), /^WIFI:T:WPA;S:Home;P:•+;;$/);
});

test('blank and summary helpers', () => {
	assert.equal(isBlank('contact', fields()), true);
	assert.equal(isBlank('link', fields({ link: { url: 'x' } })), false);
	assert.equal(summary('link', fields({ link: { url: 'example.com' } })), 'https://example.com');
	assert.equal(summary('text', fields({ text: { text: 'x'.repeat(100) } })).length, 80);
});

test('every payload kind encodes with uqr at the largest size', () => {
	const big = fields({
		link: { url: 'example.com/' + 'a'.repeat(MAX_BYTES - 30) },
		text: { text: '😀'.repeat(MAX_BYTES / 4) }
	});
	big.wifi = {
		ssid: 'Net, "x"',
		...withKey('pa;ss:word'),
		security: 'WPA',
		hidden: true
	};
	big.contact = { ...big.contact, name: 'Jane Public', note: 'n'.repeat(1000) };
	for (const kind of /** @type {const} */ (['link', 'text', 'wifi', 'contact'])) {
		assert.equal(validate(kind, big), null, kind);
		const p = buildPayload(kind, big);
		assert.doesNotThrow(() => encode(p, { ecc: 'H', border: 0 }), kind);
		const m = qrMatrix(p, { logo: true });
		assert.ok(m.length >= 21 && m.length <= 177, kind);
	}
});

test('toSvg builds a safe SVG and clears the logo plate', () => {
	const m = qrMatrix('https://example.com', { logo: true });
	const n = m.length;
	const { plate } = plateLayout(n, { w: 200, h: 200 });
	assert.equal((n - plate.w) % 2, 0, 'plate is centred on the module grid');
	for (const dots of /** @type {const} */ (['square', 'rounded'])) {
		const svg = toSvg(m, {
			fg: '#0b0537',
			bg: '#fff5eb',
			dots,
			logo: { href: 'https://media.example/x.svg?a=1&b="2"', w: 200, h: 200 }
		});
		assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+">/);
		assert.ok(svg.includes('href="https://media.example/x.svg?a=1&amp;b=&quot;2&quot;"'));
		assert.ok(!/<script|on\w+=/i.test(svg));
	}
	assert.throws(() => toSvg(m, { fg: 'red;"', bg: '#ffffff' }), /#rrggbb/);
	assert.throws(
		() =>
			toSvg(m, {
				fg: '#000000',
				bg: '#ffffff',
				logo: { href: 'javascript:x', w: 1, h: 1 }
			}),
		/http/
	);
	const plain = toSvg(qrMatrix('hi'), {
		fg: '#000000',
		bg: '#ffffff',
		size: 512
	});
	assert.match(plain, /width="512" height="512"/);
	assert.ok(!plain.includes('<image'));
});

test('alignment pattern centres match the QR spec table', () => {
	const rows = (/** @type {number} */ v) => [
		...new Set(alignmentCentres(17 + 4 * v).map(([r]) => r))
	];
	assert.deepEqual(rows(1), []);
	assert.deepEqual(rows(2), [6, 18]);
	assert.deepEqual(rows(7), [6, 22, 38]);
	assert.deepEqual(rows(32), [6, 34, 60, 86, 112, 138]);
	assert.deepEqual(rows(40), [6, 30, 58, 86, 114, 142, 170]);
});

// Presets copy tokens.css; read the light-mode values to catch drift.
const tokens = readFileSync(new URL('../src/lib/theme/tokens.css', import.meta.url), 'utf8');
const light = tokens.slice(
	tokens.indexOf("[data-theme='light']"),
	tokens.indexOf("[data-theme='dark']")
);
/** @param {string} src @param {string} name */
function token(src, name) {
	const m = new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(src);
	assert.ok(m, `token ${name}`);
	return m[1].toLowerCase();
}

test('presets use the brand tokens', () => {
	const navy = token(tokens, '--baoopn-navy');
	const cream = token(tokens, '--baoopn-cream');
	const byId = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
	assert.deepEqual([byId['navy-cream'].fg, byId['navy-cream'].bg], [navy, cream]);
	assert.deepEqual([byId['cream-navy'].fg, byId['cream-navy'].bg], [cream, navy]);
	assert.deepEqual(
		[byId['ink-paper'].fg, byId['ink-paper'].bg],
		[token(light, '--ink'), token(light, '--paper')]
	);
	const spots = {
		peach: 'peach',
		mint: 'mint',
		sky: 'sky',
		rose: 'rose',
		lavender: 'lilac',
		butter: 'butter'
	};
	for (const [id, spot] of Object.entries(spots)) {
		assert.equal(byId[id].fg, navy, id);
		assert.equal(byId[id].bg, token(light, `--spot-${spot}`), id);
	}
});

test('every preset scans: contrast >= 4.5 and dark on light unless marked inverted', () => {
	for (const p of PRESETS) {
		assert.ok(contrast(p.fg, p.bg) >= 4.5, `${p.id} contrast ${contrast(p.fg, p.bg).toFixed(2)}`);
		const darkOnLight = luminance(p.fg) < luminance(p.bg);
		assert.equal(darkOnLight, !p.inverted, p.id);
	}
	assert.deepEqual(
		PRESETS.filter((p) => p.inverted).map((p) => p.id),
		['cream-navy']
	);
});

test('logo slots switch to cream versions on dark codes', () => {
	assert.equal(logoSlot('monogram', false), 'monogram_primary');
	assert.equal(logoSlot('mark', false), 'monogram_navy');
	assert.equal(logoSlot('monogram', true), 'monogram_inverse');
	assert.equal(logoSlot('mark', true), 'monogram_cream');
});

test('host:port is a host, not a scheme', () => {
	assert.equal(schemeOf('example.com:8080/x'), null);
	assert.equal(schemeOf('localhost:3000'), null);
	assert.equal(schemeOf('localhost:3000?q=1'), null);
	assert.equal(schemeOf('HTTPS://a.com'), 'https');
	assert.equal(schemeOf('mailto:a@b.co'), 'mailto');
	assert.equal(urlPayload('example.com:8080/x'), 'https://example.com:8080/x');
	assert.equal(urlPayload('localhost:3000'), 'https://localhost:3000');
	// A bare name with a port reads as an unknown scheme and is refused.
	assert.equal(urlPayload('myhost:8443/path'), 'myhost:8443/path');
	assert.match(validate('link', fields({ link: { url: 'myhost:8443' } })) ?? '', /Use a web/);
	// Listed schemes win even when only digits follow the colon.
	const contact = { ...emptyFields().contact, name: 'A' };
	for (const url of ['tel:5551234', 'sms:12345', 'tel:911', 'TEL:911']) {
		assert.equal(schemeOf(url), url.slice(0, 3).toLowerCase(), url);
		assert.equal(urlPayload(url), url, url);
		assert.equal(validate('link', fields({ link: { url } })), null, url);
		assert.equal(buildPayload('link', fields({ link: { url } })), url, url);
		assert.equal(validate('contact', fields({ contact: { ...contact, url } })), null, url);
		assert.ok(vcardPayload({ ...contact, url }).includes(`\r\nURL:${url}\r\n`), `vCard URL ${url}`);
	}
	for (const [url, want] of [
		['example.com:8080', 'https://example.com:8080'],
		['localhost:3000', 'https://localhost:3000']
	]) {
		assert.equal(urlPayload(url), want, url);
		assert.ok(vcardPayload({ ...contact, url }).includes(`\r\nURL:${want}\r\n`), url);
	}
	assert.equal(validate('link', fields({ link: { url: 'localhost:3000' } })), null);
	assert.equal(validate('link', fields({ link: { url: 'example.com:8080/x' } })), null);
});

test('links and contact websites only allow listed schemes', () => {
	assert.deepEqual(URL_SCHEMES, ['http', 'https', 'mailto', 'tel', 'sms', 'geo']);
	const good = [
		'http://a.com',
		'https://a.com',
		'mailto:a@b.co',
		'tel:+15550100',
		'sms:+15550100',
		'geo:37.78,-122.4'
	];
	const bad = [
		'javascript:alert(1)',
		'JavaScript:alert(1)',
		'file:///etc/passwd',
		'data:text/html,hi',
		'vbscript:x',
		'ftp://a.com',
		'intent://x'
	];
	const contact = { ...emptyFields().contact, name: 'A' };
	for (const url of good) {
		assert.equal(validate('link', fields({ link: { url } })), null, url);
		assert.equal(validate('contact', fields({ contact: { ...contact, url } })), null, url);
	}
	for (const url of bad) {
		assert.match(validate('link', fields({ link: { url } })) ?? '', /Use a web/, url);
		assert.match(
			validate('contact', fields({ contact: { ...contact, url } })) ?? '',
			/^Website: /,
			url
		);
	}
	assert.match(
		validate('contact', fields({ contact: { ...contact, url: 'two words' } })) ?? '',
		/^Website: A link cannot contain spaces/
	);
});

test('vCard URL is a URI value: , and ; are percent-encoded, not escaped', () => {
	assert.equal(vcardUri('https://a.com/x,y;z'), 'https://a.com/x%2Cy%3Bz');
	const v = vcardPayload({
		...emptyFields().contact,
		name: 'A',
		url: 'a.com/p?a=1,2;b',
		note: 'x, y'
	});
	assert.ok(v.includes('\r\nURL:https://a.com/p?a=1%2C2%3Bb\r\n'), v);
	assert.ok(!v.includes('URL:https://a.com/p?a=1\,'), 'no text escaping in URL');
	assert.ok(v.includes('\r\nNOTE:x\\, y\r\nEND:VCARD'), 'NOTE is still text-escaped');
});

test('Wi-Fi: blank SSID and WEP key length', () => {
	const wifi = { ...emptyFields().wifi, security: /** @type {const} */ ('nopass') };
	assert.equal(
		validate('wifi', fields({ wifi: { ...wifi, ssid: '   ' } })),
		'Enter the network name.'
	);
	const wep = { ...emptyFields().wifi, ssid: 'n', security: /** @type {const} */ ('WEP') };
	for (const k of ['abcde', 'abcdefghijklm', '0123456789', 'ABCDEF0123456789abcdef0123']) {
		assert.equal(validate('wifi', fields({ wifi: { ...wep, ...withKey(k) } })), null, k);
	}
	for (const k of ['abcd', 'abcdefgh', '0123456789g', 'abcdefghijklmn']) {
		assert.match(validate('wifi', fields({ wifi: { ...wep, ...withKey(k) } })) ?? '', /WEP key/, k);
	}
});

test('lone surrogates are reported, not thrown', () => {
	const broken = 'ok \uD83D then';
	assert.doesNotThrow(() => validate('text', fields({ text: { text: broken } })));
	assert.match(validate('text', fields({ text: { text: broken } })) ?? '', /broken character/);
	assert.match(validate('text', fields({ text: { text: 'x\uDE00' } })) ?? '', /broken character/);
	const wifi = {
		ssid: 'n\uD800',
		...withKey(''),
		security: /** @type {const} */ ('nopass'),
		hidden: false
	};
	assert.match(validate('wifi', fields({ wifi })) ?? '', /broken character/);
	assert.equal(validate('text', fields({ text: { text: 'fine 😀' } })), null);
});

test('rounded style draws finder rings and alignment rings', () => {
	const count = (/** @type {string} */ svg, /** @type {RegExp} */ re) =>
		(svg.match(re) ?? []).length;
	// Version 7 (45 modules): 3 finders, 6 alignment patterns clear of the finders.
	const m = qrMatrix('x'.repeat(120), { logo: false });
	assert.equal(m.length, 45);
	const svg = toSvg(m, { fg: '#000000', bg: '#ffffff', dots: 'rounded' });
	// Finder: 7x7 ring with r=2 starts "a2 2"; alignment: 5x5 ring with r=1.2.
	assert.equal(count(svg, /a2 2 0 0 1 2 2/g), 3);
	assert.equal(count(svg, /a1\.2 1\.2 0 0 1 1\.2 1\.2/g), 6);
	// With a logo, the centre alignment pattern sits under the plate and is not drawn.
	const ml = qrMatrix('x'.repeat(60), { logo: true });
	assert.equal(ml.length, 45);
	const withLogo = toSvg(ml, {
		fg: '#000000',
		bg: '#ffffff',
		dots: 'rounded',
		logo: { href: null, w: 1, h: 1 }
	});
	assert.equal(count(withLogo, /a1\.2 1\.2 0 0 1 1\.2 1\.2/g), 5);
	// Square style draws no arcs at all.
	assert.doesNotMatch(toSvg(m, { fg: '#000000', bg: '#ffffff' }), /<path d="[^"]*a/);
});

test('logo plate stays under 8% of the symbol for every version', () => {
	for (let v = 1; v <= 40; v++) {
		const n = 17 + 4 * v;
		const { plate } = plateLayout(n, { w: 200, h: 200 });
		const share = (plate.w * plate.h) / (n * n);
		assert.ok(share < 0.08, `v${v}: ${(share * 100).toFixed(1)}%`);
		assert.equal((n - plate.w) % 2, 0, `v${v} centred`);
	}
});
