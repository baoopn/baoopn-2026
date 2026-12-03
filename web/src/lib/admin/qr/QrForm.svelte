<script module lang="ts">
	import type { QrFields, QrKind } from './payload.js';
	import type { QrDots, QrLogo } from './presets.js';

	/** Everything the admin picks on the page. Lives in memory only. */
	export type QrState = {
		kind: QrKind;
		fields: QrFields;
		preset: string;
		logo: QrLogo;
		dots: QrDots;
	};
</script>

<script lang="ts">
	import { Eye, EyeOff } from '@lucide/svelte';
	import Segmented from '../components/Segmented.svelte';
	import { MAX_BYTES, type WifiSecurity } from './payload.js';
	import { LOGOS, PRESETS } from './presets.js';

	let {
		form = $bindable(),
		error,
		bytes
	}: {
		form: QrState;
		/** Problem to show under the fields, or null. */
		error: string | null;
		/** UTF-8 size of the current payload. */
		bytes: number;
	} = $props();

	const kindOptions: { value: QrKind; label: string }[] = [
		{ value: 'link', label: 'Link' },
		{ value: 'text', label: 'Text' },
		{ value: 'wifi', label: 'Wi-Fi' },
		{ value: 'contact', label: 'Contact' }
	];
	const securityOptions: { value: WifiSecurity; label: string }[] = [
		{ value: 'WPA', label: 'WPA' },
		{ value: 'WEP', label: 'WEP' },
		{ value: 'nopass', label: 'No password' }
	];
	const dotOptions: { value: QrDots; label: string }[] = [
		{ value: 'square', label: 'Square' },
		{ value: 'rounded', label: 'Rounded' }
	];

	let showPassword = $state(false);
</script>

<section class="card flex min-w-0 flex-col gap-6 p-4 sm:p-5" aria-labelledby="qr-content-h">
	<div class="flex min-w-0 flex-col gap-5">
		<div>
			<h2 id="qr-content-h" class="eyebrow">Content</h2>
			<p class="hint mt-1">What the code opens. Nothing you type leaves this page.</p>
		</div>

		<!-- Text-only options so all four fit a 360px phone without wrapping or scrolling. -->
		<div>
			<Segmented options={kindOptions} bind:value={form.kind} label="Code type" />
		</div>

		{#if form.kind === 'link'}
			<div>
				<label class="field-label" for="qr-url">Link</label>
				<input
					id="qr-url"
					class="input font-mono"
					type="url"
					inputmode="url"
					autocomplete="off"
					spellcheck="false"
					placeholder="https://example.com"
					bind:value={form.fields.link.url}
					aria-describedby="qr-error qr-bytes"
				/>
				<p class="hint">A bare address like example.com gets https:// in front.</p>
			</div>
		{:else if form.kind === 'text'}
			<div>
				<label class="field-label" for="qr-text">Text</label>
				<textarea
					id="qr-text"
					class="input"
					rows="5"
					autocomplete="off"
					bind:value={form.fields.text.text}
					aria-describedby="qr-error qr-bytes"></textarea>
			</div>
		{:else if form.kind === 'wifi'}
			<div>
				<label class="field-label" for="qr-ssid">Network name</label>
				<input
					id="qr-ssid"
					class="input"
					type="text"
					autocomplete="off"
					spellcheck="false"
					bind:value={form.fields.wifi.ssid}
					aria-describedby="qr-error"
				/>
			</div>
			<div>
				<p class="field-label">Security</p>
				<Segmented
					options={securityOptions}
					bind:value={form.fields.wifi.security}
					label="Wi-Fi security"
				/>
				<p class="hint">Pick WPA for WPA2 and WPA3 networks too.</p>
			</div>
			{#if form.fields.wifi.security !== 'nopass'}
				<div>
					<label class="field-label" for="qr-password">Password</label>
					<div class="flex items-center gap-2">
						<input
							id="qr-password"
							class="input font-mono"
							type={showPassword ? 'text' : 'password'}
							autocomplete="off"
							spellcheck="false"
							bind:value={form.fields.wifi.password}
							aria-describedby="qr-error"
						/>
						<button
							type="button"
							class="btn btn-ghost btn-icon btn-sm shrink-0"
							aria-label="Show password"
							aria-pressed={showPassword}
							aria-controls="qr-password"
							onclick={() => (showPassword = !showPassword)}
						>
							{#if showPassword}<EyeOff class="size-4" aria-hidden="true" />{:else}<Eye
									class="size-4"
									aria-hidden="true"
								/>{/if}
						</button>
					</div>
				</div>
			{/if}
			<label class="check" for="qr-hidden">
				<input id="qr-hidden" type="checkbox" bind:checked={form.fields.wifi.hidden} />
				Hidden network
			</label>
		{:else}
			<div class="grid gap-4 sm:grid-cols-2">
				<div class="sm:col-span-2">
					<label class="field-label" for="qr-name">Name</label>
					<input
						id="qr-name"
						class="input"
						type="text"
						autocomplete="off"
						bind:value={form.fields.contact.name}
						aria-describedby="qr-error"
					/>
				</div>
				<div>
					<label class="field-label" for="qr-org">Company</label>
					<input
						id="qr-org"
						class="input"
						type="text"
						autocomplete="off"
						bind:value={form.fields.contact.org}
					/>
				</div>
				<div>
					<label class="field-label" for="qr-title">Job title</label>
					<input
						id="qr-title"
						class="input"
						type="text"
						autocomplete="off"
						bind:value={form.fields.contact.title}
					/>
				</div>
				<div>
					<label class="field-label" for="qr-phone">Phone</label>
					<input
						id="qr-phone"
						class="input"
						type="tel"
						autocomplete="off"
						bind:value={form.fields.contact.phone}
						aria-describedby="qr-error"
					/>
				</div>
				<div>
					<label class="field-label" for="qr-email">Email</label>
					<input
						id="qr-email"
						class="input"
						type="email"
						autocomplete="off"
						spellcheck="false"
						bind:value={form.fields.contact.email}
						aria-describedby="qr-error"
					/>
				</div>
				<div class="sm:col-span-2">
					<label class="field-label" for="qr-website">Website</label>
					<input
						id="qr-website"
						class="input font-mono"
						type="url"
						inputmode="url"
						autocomplete="off"
						spellcheck="false"
						bind:value={form.fields.contact.url}
						aria-describedby="qr-error"
					/>
				</div>
				<div class="sm:col-span-2">
					<label class="field-label" for="qr-note">Note</label>
					<textarea
						id="qr-note"
						class="input"
						rows="3"
						autocomplete="off"
						bind:value={form.fields.contact.note}
						aria-describedby="qr-error qr-bytes"></textarea>
				</div>
			</div>
		{/if}

		<div>
			<!-- Always in the DOM so screen readers hear each new message. -->
			<p id="qr-error" class="field-error" aria-live="polite">{error ?? ''}</p>
			<p id="qr-bytes" class={['hint num', bytes > MAX_BYTES && 'text-danger']}>
				{bytes} / {MAX_BYTES} bytes
			</p>
		</div>
	</div>

	<div class="flex min-w-0 flex-col gap-5 border-t border-rule pt-5">
		<h2 class="eyebrow">Style</h2>

		<fieldset class="min-w-0">
			<legend class="field-label">Colours</legend>
			<div class="flex flex-wrap gap-2">
				{#each PRESETS as p (p.id)}
					<label
						for="qr-preset-{p.id}"
						class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-rule bg-paper py-1.5 pr-3 pl-1.5 text-sm transition-colors duration-150 hover:border-ink-soft has-checked:border-ink has-checked:bg-paper-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
					>
						<input
							id="qr-preset-{p.id}"
							type="radio"
							name="qr-preset"
							aria-label={p.label}
							value={p.id}
							bind:group={form.preset}
							class="sr-only"
						/>
						<span
							class="flex size-8 shrink-0 items-center justify-center rounded-md border border-rule"
							style:background={p.bg}
							aria-hidden="true"
						>
							<span class="size-3.5 rounded-[3px]" style:background={p.fg}></span>
						</span>
						{p.label}
					</label>
				{/each}
			</div>
		</fieldset>

		<div>
			<p class="field-label">Logo</p>
			<Segmented options={LOGOS} bind:value={form.logo} label="Logo" />
			<p class="hint">
				A logo makes the code a little denser, so it uses stronger error correction.
			</p>
		</div>

		<div>
			<p class="field-label">Dots</p>
			<Segmented options={dotOptions} bind:value={form.dots} label="Dot shape" />
		</div>
	</div>
</section>
