<script lang="ts">
	import Seo from '#lib/site/components/Seo.svelte';

	// Change both when the terms change.
	const UPDATED_ISO = '2026-12-10';
	const UPDATED_TEXT = '10 December 2026';
	const CONTACT = 'me@baoopn.com';
</script>

<Seo
	title="Terms"
	description="The terms for using baoopn.com and its apps: content, the contact form, admin accounts and links to other sites."
/>

<div class="mx-auto max-w-6xl px-4 sm:px-6">
	<header class="border-b border-ink pt-12 pb-6 sm:pt-16">
		<p class="label text-ink-soft">Fine print · Terms</p>
		<h1 class="mt-3 font-display text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">
			Terms of use
		</h1>
		<p class="mt-3 max-w-2xl text-lg text-ink-soft">
			A personal site with a few simple rules. By using it you agree to them.
		</p>
		<p class="label mt-4 text-ink-soft">
			Last updated <time datetime={UPDATED_ISO}>{UPDATED_TEXT}</time>
		</p>
	</header>

	<div class="prose max-w-[68ch] py-10">
		<h2 id="who">Who runs this site</h2>
		<p>
			baoopn.com is a personal portfolio and blog run by Bao Nguyen. These terms cover baoopn.com and
			the apps on its subdomains, including the listening site at listening.baoopn.com. Questions go
			to <a href="mailto:{CONTACT}">{CONTACT}</a>.
		</p>

		<h2 id="content">Content</h2>
		<p>
			Posts, project write-ups, images and other content on this site are mine unless they say
			otherwise. You are welcome to read, link to and quote them with credit and a link back. Please
			ask before republishing them in full. Code in my projects is covered by the licence in each
			project's repository.
		</p>

		<h2 id="contact-form">Contact form</h2>
		<p>
			Use the <a href="/contact">contact form</a> to get in touch, not to send spam, abuse, malware or
			anything unlawful. Messages that break this rule may be deleted without a reply.
		</p>

		<h2 id="accounts">Admin accounts</h2>
		<p>
			Signing in is only for the site owner and people I have invited. Admin access can be removed
			at any time. Don't try to get into the admin areas, or any other part of the site, without
			permission.
		</p>

		<h2 id="acceptable-use">Acceptable use</h2>
		<p>
			Don't attack, overload or try to break the site, and don't scrape it in a way that slows it
			down for others.
		</p>

		<h2 id="links">Other sites</h2>
		<p>
			The site links to and embeds other services, such as Spotify and GitHub. They have their own
			terms, and I'm not responsible for their content.
		</p>

		<h2 id="no-warranty">No warranty</h2>
		<p>
			The site and its content are provided as they are, for general information. I try to keep
			things accurate and working but can't promise that they always are. To the extent the law
			allows, I'm not liable for losses that come from using the site or relying on its content.
		</p>

		<h2 id="privacy">Privacy</h2>
		<p>
			How the site handles data is explained in the <a href="/privacy">privacy policy</a>.
		</p>

		<h2 id="changes">Changes</h2>
		<p>
			If these terms change, this page is updated and the date at the top changes with it.
		</p>
	</div>
</div>
