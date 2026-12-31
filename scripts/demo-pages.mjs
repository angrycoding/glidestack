// GitHub Pages answers unknown paths with a 404 status, which search engines skip.
// Give every demo a real page with its own title and description, plus a sitemap.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SITE = 'https://angrycoding.github.io/glidestack/';
const PAGES = {
	'': [
		'glidestack: React router with page transitions for PWAs and Telegram Mini Apps',
		'Live demos of a stack router for React: native-feeling page transitions, a Back button you control, nested layouts that stay mounted.',
	],
	motion: [
		'Page transitions in React: slide, modal, drop, fade and custom | glidestack',
		'Try six built-in page transitions and two custom CSS ones. Going back plays the same animation in reverse.',
	],
	layouts: [
		'Persistent nested layouts in React | glidestack',
		'Layouts shared by two pages stay mounted and keep their state. Only the part that differs is animated.',
	],
	back: [
		'Handle the Back button in a React PWA or Telegram Mini App | glidestack',
		'Ask about unsaved changes, close a sheet, or require a second press before leaving, with one React hook.',
	],
	loading: [
		'Wait for data before a page transition in React | glidestack',
		'The next page loads out of sight and slides in complete. Works with your own data and with React.lazy.',
	],
	stack: [
		'A back stack you can push, replace and rewrite | glidestack',
		'Control where Back leads, return a result to the previous page, and keep the stack across reloads.',
	],
	clouds: [
		'Example mobile app in React with tabs, details and a sheet | glidestack',
		'A small cloud spotting app that puts transitions, tabs, layouts and forms together.',
	],
};

const dist = new URL('../demo/dist/', import.meta.url);
const template = readFileSync(new URL('index.html', dist), 'utf8');
const swap = (html, pattern, value) => {
	if (!pattern.test(html)) throw new Error(`demo/index.html has no ${pattern}`);
	return html.replace(pattern, value);
};

for (const [path, [title, description]] of Object.entries(PAGES)) {
	const url = SITE + (path && `${path}/`);
	let html = swap(template, /<title>.*?<\/title>/s, `<title>${title}</title>`);
	html = swap(
		html,
		/<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
		`<meta name="description" content="${description}" />
		<link rel="canonical" href="${url}" />
		<meta property="og:type" content="website" />
		<meta property="og:title" content="${title}" />
		<meta property="og:description" content="${description}" />
		<meta property="og:url" content="${url}" />
		<meta property="og:image" content="${SITE}social.png" />
		<meta name="twitter:card" content="summary_large_image" />`,
	);
	mkdirSync(new URL(`${path || '.'}/`, dist), { recursive: true });
	writeFileSync(new URL(`${path && `${path}/`}index.html`, dist), html);
}

writeFileSync(new URL('404.html', dist), template);
copyFileSync(new URL('../llms.txt', import.meta.url), new URL('llms.txt', dist));
const urls = Object.keys(PAGES).map((path) => `<url><loc>${SITE}${path && `${path}/`}</loc></url>`);
writeFileSync(
	new URL('sitemap.xml', dist),
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>
`,
);
