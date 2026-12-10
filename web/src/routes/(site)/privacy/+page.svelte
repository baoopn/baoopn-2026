<script lang="ts">
	import Seo from '#lib/site/components/Seo.svelte';

	// Change both when the policy changes.
	const UPDATED_ISO = '2026-12-10';
	const UPDATED_TEXT = '10 December 2026';
	const CONTACT = 'me@baoopn.com';
</script>

<Seo
	title="Privacy"
	description="What baoopn.com and its apps collect, why, who else sees it, how long it is kept, and how to have it deleted."
/>

<div class="mx-auto max-w-6xl px-4 sm:px-6">
	<header class="border-b border-ink pt-12 pb-6 sm:pt-16">
		<p class="label text-ink-soft">Fine print · Privacy</p>
		<h1 class="mt-3 font-display text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">
			Privacy policy
		</h1>
		<p class="mt-3 max-w-2xl text-lg text-ink-soft">
			Short version: no ads, no tracking cookies, no selling data. Here is exactly what the site
			keeps and why.
		</p>
		<p class="label mt-4 text-ink-soft">
			Last updated <time datetime={UPDATED_ISO}>{UPDATED_TEXT}</time>
		</p>
	</header>

	<div class="prose max-w-[68ch] py-10">
		<h2 id="who">Who runs this site</h2>
		<p>
			baoopn.com is run by Bao Nguyen, a private individual. This policy covers baoopn.com and the
			apps on its subdomains that share its sign-in, including the listening site at
			listening.baoopn.com. Questions go to <a href="mailto:{CONTACT}">{CONTACT}</a>.
		</p>

		<h2 id="analytics">Page analytics</h2>
		<p>
			When a page loads, your browser sends the site one small message with the page path, the
			website that linked you here (only its host name, such as <code>google.com</code>), and your
			window width. When you leave or switch tabs, it sends how long the page was visible. The
			server adds your country (from Cloudflare's country header) and works out your device type
			(phone, tablet or desktop) and browser family (such as Chrome or Firefox).
		</p>
		<p>
			To count unique visitors without knowing who they are, the server hashes your IP address and
			browser user-agent together with the date and a secret salt derived from the server's
			<code>SECRETS_KEY</code>, and keeps only a short piece of that hash. The salt never leaves the
			server and the date changes every day (UTC), so the same visitor gets an unrelated ID the next
			day and IDs cannot be traced back to an IP address. Your IP address and user-agent themselves
			are not stored.
		</p>
		<ul>
			<li>No cookies, local storage or fingerprinting are used for analytics.</li>
			<li>No third-party analytics or advertising scripts run on this site.</li>
			<li>Known bots and automated browsers are ignored.</li>
			<li>
				Analytics are stored as hourly and daily totals and deleted after 400 days. The server's
				request logs record the method, path and status of each request, not your IP address.
			</li>
		</ul>

		<h2 id="browser-storage">What is stored in your browser</h2>
		<p>
			The public site sets no cookies. If you pick a colour theme or light/dark mode, that choice is
			saved in your browser's local storage (<code>baoopn:palette</code> and
			<code>baoopn:mode</code>) and never sent to the server. Signing in to an admin area uses
			cookies set by Clerk, described below.
		</p>

		<h2 id="contact">Contact form and email</h2>
		<p>
			The <a href="/contact">contact form</a> sends your name, email address, subject and message. They
			are stored in the site's database so I can read and answer them, and I get an email
			notification. If automatic replies are on, you get a short acknowledgement email; to limit
			abuse, the site keeps a record of the address it was sent to for 30 days.
		</p>
		<p>
			To stop spam the form uses Cloudflare Turnstile. Turnstile runs a check in your browser, and
			the server sends the resulting token and your IP address to Cloudflare to confirm it. See
			<a href="https://www.cloudflare.com/privacypolicy/" rel="noopener noreferrer"
				>Cloudflare's privacy policy</a
			>.
		</p>
		<p>
			My replies are sent by email through a self-hosted
			<a href="https://usesend.com" rel="noopener noreferrer">useSend</a> mail server, with a
			reply-to address at reply.baoopn.com. When you answer, Cloudflare Email Routing passes your
			email to the site, which adds it to the same conversation. Emails to reply.baoopn.com that
			cannot be matched to a conversation are logged (sender, recipient, subject and reason) for 90
			days to debug delivery.
		</p>
		<p>
			Conversations are kept until I delete them. Ask me and I will delete yours.
		</p>

		<h2 id="sign-in">Admin sign-in (Clerk and Google)</h2>
		<p>
			Only the site owner and invited administrators sign in. Sign-in for the baoopn.com admin
			dashboard and the listening site's admin is handled by
			<a href="https://clerk.com/legal/privacy" rel="noopener noreferrer">Clerk</a> at
			clerk.baoopn.com, with an email address or a Google account. Visitors who only read the site
			never sign in.
		</p>
		<p>
			When you sign in with Google, the site receives only your name, email address and profile
			picture (the <code>openid</code>, <code>email</code> and <code>profile</code> scopes). Clerk
			stores your account; the site's own database does not. The site uses this information only to
			sign you in and to check that your account is allowed admin access. It is not sold, not shared
			for advertising, and not used for anything else.
		</p>
		<p>
			baoopn.com's use and transfer of information received from Google APIs adheres to the
			<a
				href="https://developers.google.com/terms/api-services-user-data-policy"
				rel="noopener noreferrer">Google API Services User Data Policy</a
			>, including the Limited Use requirements.
		</p>

		<h2 id="third-parties">Services this site uses</h2>
		<ul>
			<li>
				<strong>Clerk</strong>: admin sign-in and accounts.
			</li>
			<li>
				<strong>Google</strong>: optional "Sign in with Google" for admins, through Clerk.
			</li>
			<li>
				<strong>Cloudflare</strong>: Turnstile on the contact form, email routing for replies,
				storage for images and files served from media.baoopn.com (R2), and encrypted database
				backups.
			</li>
			<li>
				<strong>useSend</strong> (self-hosted): sends the site's emails.
			</li>
			<li>
				<strong>Spotify</strong>: the home page shows what I'm listening to and embeds a Spotify
				playlist player. Album art loads from Spotify's servers, and the embedded player is run by
				Spotify under
				<a href="https://www.spotify.com/legal/privacy-policy/" rel="noopener noreferrer"
					>its own privacy policy</a
				>.
			</li>
		</ul>
		<p>Nothing is sold or shared for advertising.</p>

		<h2 id="backups">Backups</h2>
		<p>
			The database is backed up once a day. Backups are encrypted before they leave the server and
			are kept for about 30 days, so something deleted from the site can remain in a backup until it
			ages out.
		</p>

		<h2 id="your-rights">Seeing or deleting your data</h2>
		<p>
			Email <a href="mailto:{CONTACT}">{CONTACT}</a> to ask what the site holds about you, to correct
			it, or to have it deleted: contact messages, email replies, or an admin account. Analytics
			cannot be tied to a person, so there is nothing in them to look up. You can also remove
			baoopn.com's access from your Google account at
			<a href="https://myaccount.google.com/permissions" rel="noopener noreferrer"
				>myaccount.google.com/permissions</a
			>.
		</p>

		<h2 id="changes">Changes</h2>
		<p>
			If this policy changes, this page is updated and the date at the top changes with it.
		</p>
	</div>
</div>
