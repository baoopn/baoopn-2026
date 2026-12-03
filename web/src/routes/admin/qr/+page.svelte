<script lang="ts">
	import { page } from '$app/state';
	import PageHeader from '#lib/admin/components/PageHeader.svelte';
	import QrForm, { type QrState } from '#lib/admin/qr/QrForm.svelte';
	import QrPreview from '#lib/admin/qr/QrPreview.svelte';
	import {
		buildPayload,
		byteLength,
		displayPayload,
		emptyFields,
		isBlank,
		summary,
		validate
	} from '#lib/admin/qr/payload.js';
	import { logoSlot, presetById } from '#lib/admin/qr/presets.js';
	import { qrMatrix, toSvg } from '#lib/admin/qr/render.js';
	import { brandSize, brandSrc } from '#lib/brand.js';

	// In memory only: nothing here is saved, sent or put in the URL.
	let form = $state<QrState>({
		kind: 'link',
		fields: emptyFields(),
		preset: 'navy-cream',
		logo: 'none',
		dots: 'square'
	});

	const preset = $derived(presetById(form.preset));
	const payload = $derived(buildPayload(form.kind, form.fields));
	const blank = $derived(isBlank(form.kind, form.fields));
	const invalid = $derived(validate(form.kind, form.fields));

	const logo = $derived.by(() => {
		if (form.logo === 'none') return null;
		const slot = logoSlot(form.logo, !!preset.inverted);
		const { width, height } = brandSize(page.data.brand, slot, 200, 200);
		return { href: brandSrc(page.data.brand, slot), w: width, h: height };
	});

	const encoded = $derived.by((): { matrix: boolean[][] | null; error: string | null } => {
		if (invalid) return { matrix: null, error: invalid };
		try {
			return { matrix: qrMatrix(payload, { logo: !!logo }), error: null };
		} catch {
			return { matrix: null, error: 'This text cannot go in a QR code. Check for odd characters.' };
		}
	});

	const svg = $derived.by(() => {
		if (!encoded.matrix) return null;
		const opts = { fg: preset.fg, bg: preset.bg, dots: form.dots };
		try {
			return toSvg(encoded.matrix, { ...opts, logo });
		} catch {
			// toSvg refuses a logo URL that is not http(s) or same-origin: draw the plate only.
			return toSvg(encoded.matrix, { ...opts, logo: logo && { ...logo, href: null } });
		}
	});
</script>

<PageHeader title="QR codes" eyebrow="Tools" description="Make a QR code in your brand colours." />

<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
	<div class="min-w-0">
		<QrForm bind:form error={blank ? null : encoded.error} bytes={byteLength(payload)} />
	</div>
	<div class="min-w-0 xl:sticky xl:top-20">
		<QrPreview
			matrix={encoded.matrix}
			{svg}
			{preset}
			dots={form.dots}
			{logo}
			kind={form.kind}
			label={summary(form.kind, form.fields)}
			shown={displayPayload(form.kind, form.fields)}
			message={blank ? 'Fill in the form to see your code.' : 'Fix the form to see your code.'}
		/>
	</div>
</div>
