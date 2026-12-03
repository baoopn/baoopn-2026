// QR code payload builders. Plain JS so `node --test` can load it.
// Everything here runs in the browser only: nothing the admin types is sent
// or stored anywhere.

/** @typedef {'link' | 'text' | 'wifi' | 'contact'} QrKind */
/** @typedef {'WPA' | 'WEP' | 'nopass'} WifiSecurity */
/** @typedef {{ url: string }} LinkFields */
/** @typedef {{ text: string }} TextFields */
/** @typedef {{ ssid: string; password: string; security: WifiSecurity; hidden: boolean }} WifiFields */
/** @typedef {{ name: string; org: string; title: string; phone: string; email: string; url: string; note: string }} ContactFields */
/** @typedef {{ link: LinkFields; text: TextFields; wifi: WifiFields; contact: ContactFields }} QrFields */

/** Largest payload we encode. At error correction H a bigger code gets too dense to scan. */
export const MAX_BYTES = 1200;

/** @type {QrKind[]} */
export const KINDS = ['link', 'text', 'wifi', 'contact'];

/**
 * Empty fields for every kind.
 * @returns {QrFields}
 */
export function emptyFields() {
	return {
		link: { url: '' },
		text: { text: '' },
		wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
		contact: {
			name: '',
			org: '',
			title: '',
			phone: '',
			email: '',
			url: '',
			note: ''
		}
	};
}

/**
 * UTF-8 size of a string, which is what the QR code stores.
 * @param {string} s
 */
export function byteLength(s) {
	return new TextEncoder().encode(s).length;
}

/** Link schemes a QR code may open. */
export const URL_SCHEMES = ['http', 'https', 'mailto', 'tel', 'sms', 'geo'];

/**
 * The scheme of a link in lower case, or null. A listed scheme always wins
 * ("tel:911"). Otherwise digits after the colon are a port when the host has
 * a dot or is localhost ("example.com:8080/x", "localhost:3000").
 * @param {string} v
 */
export function schemeOf(v) {
	const m = /^([a-z][a-z0-9+.-]*):(.*)$/is.exec(v);
	if (!m) return null;
	const scheme = m[1].toLowerCase();
	if (URL_SCHEMES.includes(scheme)) return scheme;
	const port = /^\d+(?:[/?#]|$)/.test(m[2]);
	if (port && (scheme.includes('.') || scheme === 'localhost')) return null;
	return scheme;
}

/**
 * The link as typed, trimmed. A bare host such as "example.com/x" or
 * "localhost:3000" gets https:// in front; anything else is left alone.
 * @param {string} s
 */
export function urlPayload(s) {
	const v = s.trim();
	if (!v || schemeOf(v)) return v;
	const host = /^[^\s/?#]+/.exec(v)?.[0] ?? '';
	const name = host.replace(/:\d+$/, '');
	if (!/\s/.test(v) && (name.includes('.') || name === 'localhost' || name !== host)) {
		return 'https://' + v;
	}
	return v;
}

/**
 * Problem with a link, or null. Only the schemes in URL_SCHEMES pass.
 * @param {string} raw
 * @returns {string | null}
 */
export function urlError(raw) {
	const v = raw.trim();
	if (/\s/.test(v)) return 'A link cannot contain spaces.';
	const scheme = schemeOf(urlPayload(v));
	if (!scheme) return 'Enter a full link, like https://example.com.';
	if (!URL_SCHEMES.includes(scheme)) {
		return 'Use a web, email, phone, SMS or map link, like https://example.com.';
	}
	return null;
}

/**
 * True when the string has a lone UTF-16 surrogate, which cannot be encoded.
 * @param {string} s
 */
function brokenText(s) {
	return /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
}

/** @param {string} s */
export function textPayload(s) {
	return s.trim();
}

/**
 * Wi-Fi QR fields escape \ ; , : and " with a backslash.
 * @param {string} s
 */
export function wifiEscape(s) {
	return s.replace(/[\\;,:"]/g, (c) => '\\' + c);
}

/**
 * Wi-Fi network in the format phone cameras read:
 * WIFI:T:WPA;S:<ssid>;P:<password>;H:true;;
 * @param {WifiFields} f
 */
export function wifiPayload({ ssid, password, security, hidden }) {
	let out = `WIFI:T:${security};S:${wifiEscape(ssid)};`;
	if (security !== 'nopass') out += `P:${wifiEscape(password)};`;
	if (hidden) out += 'H:true;';
	return out + ';';
}

/**
 * vCard text value: escape \ , ; and turn line breaks into \n (RFC 6350).
 * @param {string} s
 */
export function vcardEscape(s) {
	return s.replace(/[\\,;]/g, (c) => '\\' + c).replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * vCard URI value: percent-encode the , and ; that separate vCard values.
 * @param {string} s
 */
export function vcardUri(s) {
	return s.replace(/,/g, '%2C').replace(/;/g, '%3B');
}

/**
 * Contact card as vCard 3.0 with CRLF line ends. Empty fields are left out.
 * The name splits on its last space into given and family names.
 * @param {ContactFields} f
 */
export function vcardPayload(f) {
	const name = f.name.trim().replace(/\s+/g, ' ');
	const cut = name.lastIndexOf(' ');
	const given = cut > 0 ? name.slice(0, cut) : name;
	const family = cut > 0 ? name.slice(cut + 1) : '';
	const lines = [
		'BEGIN:VCARD',
		'VERSION:3.0',
		`N:${vcardEscape(family)};${vcardEscape(given)};;;`,
		`FN:${vcardEscape(name)}`
	];
	/** @type {[string, string][]} */
	const rest = [
		['ORG', f.org],
		['TITLE', f.title],
		['TEL;TYPE=CELL', f.phone],
		['EMAIL', f.email],
		['URL', f.url],
		['NOTE', f.note]
	];
	for (const [key, value] of rest) {
		const v = value.trim();
		if (!v) continue;
		// URL is a URI value, not text: percent-encode its , and ; instead of escaping them.
		lines.push(`${key}:${key === 'URL' ? vcardUri(urlPayload(v)) : vcardEscape(v)}`);
	}
	lines.push('END:VCARD');
	return lines.join('\r\n');
}

/**
 * The text the QR code stores for one kind.
 * @param {QrKind} kind
 * @param {QrFields} fields
 */
export function buildPayload(kind, fields) {
	switch (kind) {
		case 'link':
			return urlPayload(fields.link.url);
		case 'text':
			return textPayload(fields.text.text);
		case 'wifi':
			return wifiPayload(fields.wifi);
		case 'contact':
			return vcardPayload(fields.contact);
	}
}

/**
 * The payload with the Wi-Fi password masked, for showing on screen.
 * @param {QrKind} kind
 * @param {QrFields} fields
 */
export function displayPayload(kind, fields) {
	if (kind !== 'wifi' || fields.wifi.security === 'nopass' || !fields.wifi.password) {
		return buildPayload(kind, fields);
	}
	return wifiPayload({ ...fields.wifi, password: '•'.repeat(8) });
}

/**
 * True while the admin has typed nothing for this kind, so the form can
 * hold back its error until there is something to check.
 * @param {QrKind} kind
 * @param {QrFields} fields
 */
export function isBlank(kind, fields) {
	switch (kind) {
		case 'link':
			return !fields.link.url.trim();
		case 'text':
			return !fields.text.text.trim();
		case 'wifi':
			return !fields.wifi.ssid && !fields.wifi.password;
		case 'contact':
			return Object.values(fields.contact).every((v) => !v.trim());
	}
}

/**
 * Plain-English problem with the fields, or null when they make a code.
 * @param {QrKind} kind
 * @param {QrFields} fields
 * @returns {string | null}
 */
export function validate(kind, fields) {
	const err = fieldError(kind, fields);
	if (err) return err;
	const payload = buildPayload(kind, fields);
	if (brokenText(payload)) return 'Part of the text is a broken character. Retype it.';
	if (byteLength(payload) > MAX_BYTES) {
		return `This is too long for a QR code. Keep it under ${MAX_BYTES} bytes.`;
	}
	return null;
}

/**
 * @param {QrKind} kind
 * @param {QrFields} fields
 * @returns {string | null}
 */
function fieldError(kind, fields) {
	switch (kind) {
		case 'link': {
			const v = fields.link.url.trim();
			if (!v) return 'Enter a link.';
			return urlError(v);
		}
		case 'text':
			return fields.text.text.trim() ? null : 'Enter some text.';
		case 'wifi': {
			const w = fields.wifi;
			if (!w.ssid.trim()) return 'Enter the network name.';
			if (w.security === 'nopass') return null;
			if (!w.password) return 'Enter the password, or pick No password.';
			if (w.security === 'WPA' && (w.password.length < 8 || w.password.length > 63)) {
				return 'A WPA password has 8 to 63 characters.';
			}
			if (
				w.security === 'WEP' &&
				!/^(?:.{5}|.{13}|[0-9a-f]{10}|[0-9a-f]{26})$/is.test(w.password)
			) {
				return 'A WEP key has 5 or 13 characters, or 10 or 26 hex digits.';
			}
			return null;
		}
		case 'contact': {
			const c = fields.contact;
			if (!c.name.trim()) return 'Enter a name.';
			const email = c.email.trim();
			if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Check the email address.';
			const phone = c.phone.trim();
			if (phone && !/^\+?[\d\s().-]{3,}$/.test(phone)) return 'Check the phone number.';
			const site = c.url.trim() ? urlError(c.url) : null;
			if (site) return `Website: ${site}`;
			return null;
		}
	}
}

/**
 * Short description of the code for screen readers and the caption.
 * @param {QrKind} kind
 * @param {QrFields} fields
 */
export function summary(kind, fields) {
	switch (kind) {
		case 'link':
			return urlPayload(fields.link.url);
		case 'text': {
			const t = textPayload(fields.text.text).replace(/\s+/g, ' ');
			return t.length > 80 ? t.slice(0, 79) + '…' : t;
		}
		case 'wifi':
			return `Wi-Fi network ${fields.wifi.ssid}`;
		case 'contact':
			return `contact card for ${fields.contact.name.trim()}`;
	}
}
