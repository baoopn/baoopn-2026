<script lang="ts">
	import { Copy, Download, LoaderCircle } from '@lucide/svelte';
	import { toasts } from '../toast.svelte';
	import { errorMessage } from '../format';
	import type { QrKind } from './payload.js';
	import type { QrDots, QrPreset } from './presets.js';
	import { loadImage, logoBox, toPng, toSvg } from './render.js';

	let {
		matrix,
		svg,
		preset,
		dots,
		logo,
		kind,
		label,
		shown,
		message
	}: {
		/** Module matrix, or null while the form is blank or invalid. */
		matrix: boolean[][] | null;
		/** Preview SVG built by toSvg from the matrix. */
		svg: string | null;
		preset: QrPreset;
		dots: QrDots;
		logo: { href: string; w: number; h: number } | null;
		kind: QrKind;
		/** Short description for the text alternative. */
		label: string;
		/** Encoded text to show, with any password masked. */
		shown: string;
		/** Placeholder text when there is no code. */
		message: string;
	} = $props();

	const SIZES = [512, 1024, 2048] as const;
	let size = $state<number>(1024);
	/** Which export is running; both buttons wait while either runs. */
	let busy = $state<'download' | 'copy' | null>(null);

	const canCopy =
		typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function';

	const SHOWN_MAX = 240;
	const shownShort = $derived(
		shown.length > SHOWN_MAX ? shown.slice(0, SHOWN_MAX - 1) + '…' : shown
	);
	/** Pixels per module at the chosen size; under 8 gets hard to scan from print. */
	const pxPerModule = $derived(matrix ? size / (matrix.length + 8) : 0);

	function stamp(d = new Date()): string {
		const p = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
	}

	/**
	 * PNG of the current code. The logo is painted on the canvas from a CORS
	 * image; if it fails to load or taints the canvas, the code goes out
	 * without it (the plate stays clear, and ECC H still covers it).
	 */
	async function makePng(m: boolean[][]): Promise<{ blob: Blob; dropped: boolean }> {
		const ref = logo ? { href: null, w: logo.w, h: logo.h } : null;
		const plain = toSvg(m, { fg: preset.fg, bg: preset.bg, dots, logo: ref, size });
		if (logo) {
			try {
				const img = await loadImage(logo.href);
				const blob = await toPng(plain, size, { img, ...logoBox(m.length, logo) });
				return { blob, dropped: false };
			} catch {
				// Fall through to the export without the logo.
			}
		}
		return { blob: await toPng(plain, size), dropped: !!logo };
	}

	function warnDropped(dropped: boolean) {
		if (dropped) {
			toasts.warning('Saved without the logo', 'The logo could not be loaded into the image.');
		}
	}

	async function download() {
		if (!matrix || busy) return;
		busy = 'download';
		try {
			const { blob, dropped } = await makePng(matrix);
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = `qr-${kind}-${stamp()}.png`;
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			warnDropped(dropped);
		} catch (err) {
			toasts.error('Could not make the PNG', errorMessage(err));
		} finally {
			busy = null;
		}
	}

	async function copy() {
		if (!matrix || busy) return;
		busy = 'copy';
		let dropped = false;
		const m = matrix;
		try {
			// Pass a promise so Safari keeps the click's permission while the PNG renders.
			const blob = makePng(m).then((r) => {
				dropped = r.dropped;
				return r.blob;
			});
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
			toasts.success('Copied', 'The QR code is on your clipboard.');
			warnDropped(dropped);
		} catch (err) {
			toasts.error('Could not copy the image', errorMessage(err));
		} finally {
			busy = null;
		}
	}
</script>

<section class="card flex min-w-0 flex-col gap-5 p-4 sm:p-5" aria-labelledby="qr-preview-h">
	<h2 id="qr-preview-h" class="eyebrow">Preview</h2>

	<figure class="flex min-w-0 flex-col gap-3">
		{#if svg && matrix}
			<div
				class="mx-auto w-full max-w-sm overflow-hidden rounded-lg border border-rule [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
				role="img"
				aria-label="QR code for: {label}"
			>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- built by toSvg from numbers, checked #rrggbb colours and an escaped brand URL; no user text -->
				{@html svg}
			</div>
		{:else}
			<div
				class="mx-auto flex aspect-square w-full max-w-sm items-center justify-center rounded-lg border border-dashed border-rule-strong bg-paper p-6 text-center text-sm text-ink-soft"
			>
				{message}
			</div>
		{/if}
		<figcaption class="min-w-0">
			{#if svg && matrix}
				<p class="sr-only">Encoded text:</p>
				<p
					class="max-h-32 overflow-hidden font-mono text-xs break-all whitespace-pre-wrap text-ink-soft"
				>
					{shownShort}
				</p>
			{:else}
				<p class="hint mt-0">The encoded text shows here.</p>
			{/if}
		</figcaption>
	</figure>

	{#if preset.inverted}
		<p class="hint mt-0">Some older scanners can't read light-on-dark codes.</p>
	{/if}

	<div class="flex min-w-0 flex-col gap-3 border-t border-rule pt-5">
		<div>
			<label class="field-label" for="qr-size">PNG size</label>
			<select id="qr-size" class="input" bind:value={size} aria-describedby="qr-size-hint">
				{#each SIZES as s (s)}
					<option value={s}>{s} × {s} px</option>
				{/each}
			</select>
			<p id="qr-size-hint" class="hint">
				{#if matrix && pxPerModule < 8}
					<span class="text-warn">
						This code is dense. Pick a larger size or shorten the content so it scans.
					</span>
				{:else}
					Pick 2048 for print.
				{/if}
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-3">
			<button type="button" class="btn btn-primary" disabled={!matrix || !!busy} onclick={download}>
				{#if busy === 'download'}<LoaderCircle
						class="size-4 animate-spin"
						aria-hidden="true"
					/>{:else}<Download class="size-4" aria-hidden="true" />{/if}
				Download PNG
			</button>
			{#if canCopy}
				<button type="button" class="btn btn-secondary" disabled={!matrix || !!busy} onclick={copy}>
					{#if busy === 'copy'}<LoaderCircle
							class="size-4 animate-spin"
							aria-hidden="true"
						/>{:else}<Copy class="size-4" aria-hidden="true" />{/if}
					Copy image
				</button>
			{/if}
		</div>
		{#if !canCopy}
			<p class="hint mt-0">This browser can't copy images. Download the PNG instead.</p>
		{/if}
	</div>
</section>
