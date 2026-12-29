import { expect, test, type Page } from '@playwright/test';
import { css } from '../src/styles';
import type { TestOptions } from './app/main';

const open = async (page: Page, path = '/', options: TestOptions = {}) => {
	await page.addInitScript((value) => void (window.options = value), options);
	await page.goto(path);
};
const heading = (page: Page) => page.locator('h1');
const systemBack = (page: Page) => page.evaluate(() => history.back());
const settled = (page: Page) => expect(page.locator('[data-gs-phase=enter], [data-gs-phase=pending]')).toHaveCount(0);
const shows = async (page: Page, name: string) => {
	await expect(heading(page)).toHaveText([name]);
	await settled(page);
};

test('opens links and goes back with the system button', async ({ page }) => {
	await open(page);
	await shows(page, 'Home');
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await expect(page).toHaveURL('/item/1');
	await page.getByText('deeper').click();
	await shows(page, 'Deep');
	await systemBack(page);
	await shows(page, 'Item 1');
	await expect(page).toHaveURL('/item/1');
	await systemBack(page);
	await shows(page, 'Home');
	await expect(page).toHaveURL('/');
});

test('system Back on the root page leaves the app', async ({ page }) => {
	await page.goto('/server.txt');
	await open(page);
	await shows(page, 'Home');
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await systemBack(page);
	await shows(page, 'Home');
	await systemBack(page);
	await expect(page).toHaveURL('/server.txt');
});

test('browser Forward reopens the page', async ({ page }) => {
	await open(page);
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await systemBack(page);
	await shows(page, 'Home');
	await page.evaluate(() => history.forward());
	await shows(page, 'Item 1');
	await systemBack(page);
	await shows(page, 'Home');
});

test('onRootBack keeps the app open', async ({ page }) => {
	await open(page, '/', { trapRoot: true });
	await shows(page, 'Home');
	for (let i = 1; i <= 2; i++) {
		await systemBack(page);
		await expect.poll(() => page.evaluate(() => window.rootBacks)).toBe(i);
		await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('active');
	}
	await shows(page, 'Home');
});

test('deep links keep query and hash, params are decoded', async ({ page }) => {
	await open(page, '/item/a%20b?tab=info#more');
	await shows(page, 'Item a b');
	await expect(page.locator('p')).toHaveText('info more');
	await expect(page).toHaveURL('/item/a%20b?tab=info#more');
});

test('$param takes one segment, $param* takes the rest', async ({ page }) => {
	await open(page, '/files/a/b/c.txt');
	await shows(page, 'Files');
	expect(await page.evaluate(() => window.glide.navigate('/item/1/2/3'))).toBe(false);
	await shows(page, 'Files');
});

test('reload restores the back stack', async ({ page }) => {
	await open(page);
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await page.getByText('deeper').click();
	await shows(page, 'Deep');
	await page.reload();
	await shows(page, 'Deep');
	await systemBack(page);
	await shows(page, 'Item 1');
	await systemBack(page);
	await shows(page, 'Home');
});

test('initialStack gives a deep link somewhere to go back to', async ({ page }) => {
	await open(page, '/item/1', { initialStack: ['/'] });
	await shows(page, 'Item 1');
	await systemBack(page);
	await shows(page, 'Home');
});

test('plain anchors are routed, other files are left to the browser', async ({ page }) => {
	await open(page);
	await page.getByText('plain item 2').click();
	await shows(page, 'Item 2');
	await expect(page).toHaveURL('/item/2?tab=info#more');
	await systemBack(page);
	await shows(page, 'Home');
	await page.getByText('server file').click();
	await expect(page.getByText('from the server')).toBeVisible();
});

test('modified clicks are left to the browser', async ({ page }) => {
	await open(page);
	await shows(page, 'Home');
	const prevented = await page.evaluate(() => {
		const results: boolean[] = [];
		const record = (event: Event) => {
			results.push(event.defaultPrevented);
			event.preventDefault();
		};
		window.addEventListener('click', record);
		for (const text of ['item 1', 'plain item 2']) {
			const link = [...document.querySelectorAll('a')].find((a) => a.textContent === text)!;
			link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }));
		}
		return results;
	});
	expect(prevented).toEqual([false, false]);
	await shows(page, 'Home');
});

test('usePageReady holds the transition', async ({ page }) => {
	await open(page, '/', { readyTimeout: 30_000 });
	await page.getByText('slow').click();
	await expect(heading(page).getByText('Slow loading')).toBeHidden();
	await page.waitForTimeout(300);
	await expect(heading(page).getByText('Home')).toBeVisible();
	await expect(page.locator('i').first()).toHaveAttribute('data-pending', 'true');
	await expect(page).toHaveURL('/');
	await page.evaluate(() => window.openSlow!());
	await shows(page, 'Slow ready');
	await expect(page).toHaveURL('/slow');
	await expect(page.locator('i')).toHaveAttribute('data-pending', 'false');
});

test('a page that never gets ready is shown after readyTimeout', async ({ page }) => {
	await open(page, '/', { readyTimeout: 300 });
	await page.getByText('slow').click();
	await shows(page, 'Slow loading');
	await expect(heading(page)).toBeVisible();
});

test('Back while a page is loading cancels it', async ({ page }) => {
	await page.goto('/server.txt');
	await open(page, '/', { readyTimeout: 30_000 });
	await page.getByText('slow').click();
	await expect(heading(page)).toHaveCount(2);
	await systemBack(page);
	await shows(page, 'Home');
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await systemBack(page);
	await shows(page, 'Home');
	await systemBack(page);
	await expect(page).toHaveURL('/server.txt');
});

test('React.lazy pages slide in once loaded', async ({ page }) => {
	await open(page);
	await page.getByText('lazy').click();
	await expect(heading(page).getByText('Home')).toBeVisible();
	await shows(page, 'Lazy');
});

test('double tap opens one page', async ({ page }) => {
	await open(page, '/', { duration: 200 });
	await shows(page, 'Home');
	await page.evaluate(() => {
		const link = [...document.querySelectorAll('a')].find((a) => a.textContent === 'item 1')!;
		link.click();
		link.click();
	});
	await shows(page, 'Item 1');
	expect(await page.evaluate(() => history.state.stack)).toEqual(['/', '/item/1']);
});

test('the latest navigation wins', async ({ page }) => {
	await open(page, '/', { duration: 200 });
	await page.getByText('slow').click();
	await page.evaluate(async () => {
		window.glide.navigate('/item/1');
		while (!document.querySelector('[data-gs-phase=enter]')) await new Promise((resolve) => setTimeout(resolve));
		window.glide.navigate('/item/2');
	});
	await shows(page, 'Item 2');
	expect(await page.evaluate(() => history.state.stack)).toEqual(['/', '/item/1', '/item/2']);
});

test('two quick Backs go back two pages', async ({ page }) => {
	await page.goto('/server.txt');
	await open(page, '/', { duration: 300 });
	await shows(page, 'Home');
	await page.evaluate(() => {
		window.glide.navigate('/item/2', { stack: ['/', '/item/1', '/item/2'] });
	});
	await shows(page, 'Item 2');
	await page.evaluate(async () => {
		history.back();
		await new Promise((resolve) => setTimeout(resolve, 60));
		history.back();
	});
	await shows(page, 'Home');
	await expect(page).toHaveURL('/');
});

test('recovers when the browser drops the step forward', async ({ page }) => {
	// Chrome on Android does this when a second Back arrives at the wrong moment.
	await open(page);
	await shows(page, 'Home');
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await page.getByText('deeper').click();
	await shows(page, 'Deep');
	await page.evaluate(() => {
		history.forward = () => void delete (history as Partial<History>).forward;
	});
	await systemBack(page);
	await shows(page, 'Item 1');
	await expect(page).toHaveURL('/item/1');
	await systemBack(page);
	await shows(page, 'Home');
	await expect(page).toHaveURL('/');
});

test('shared layouts stay mounted, only the page moves', async ({ page }) => {
	await open(page, '/tabs/a', { duration: 200 });
	await shows(page, 'Tab A');
	const mounts = await page.evaluate(() => window.layoutMounts);
	// Log which layers move: a short animation is easy to miss from outside the page.
	const moved = await page.evaluateHandle(() => {
		const layers: string[] = [];
		new MutationObserver((records) => {
			for (const { target } of records) {
				const { gsPhase, gsLayer } = (target as HTMLElement).dataset;
				if (gsPhase === 'enter') layers.push(gsLayer!);
			}
		}).observe(document.body, { subtree: true, attributeFilter: ['data-gs-phase'] });
		return layers;
	});
	await page.getByText('tab b').click();
	await expect(page.locator('nav')).toHaveAttribute('data-path', '/tabs/b');
	await shows(page, 'Tab B');
	expect(await moved.jsonValue()).toEqual(['page']);
	await expect(page.locator('nav')).toHaveCount(1);
	await page.evaluate(() => void window.glide.navigate('/tabs/c'));
	await shows(page, 'Tab C');
	await expect(page.locator('[data-inner] h1')).toHaveCount(1);
	await page.evaluate(() => void window.glide.back());
	await shows(page, 'Tab B');
	expect(await page.evaluate(() => window.layoutMounts)).toBe(mounts);
	await systemBack(page);
	await shows(page, 'Home');
});

test('state travels forward and back', async ({ page }) => {
	await open(page);
	await shows(page, 'Home');
	await page.evaluate(() => void window.glide.navigate('/item/1', { state: 'hello' }));
	await shows(page, 'Item 1');
	await expect(page.locator('output')).toContainText('"state":"hello"');
	await page.evaluate(() => void window.glide.back({ state: { picked: 7 } }));
	await shows(page, 'Home');
	await expect(page.locator('output')).toContainText('"picked":7');
});

test('canGoBack does not change on a page that is leaving', async ({ page }) => {
	await open(page, '/', { duration: 200 });
	await shows(page, 'Home');
	const seen = await page.evaluateHandle(() => {
		const log: string[] = [];
		new MutationObserver(() => {
			const leaving = document.querySelector('[data-gs-phase=leave]');
			if (!leaving) return;
			const entry = `${leaving.querySelector('h1')!.textContent} ${leaving.querySelector('i')!.dataset.back}`;
			if (log.at(-1) !== entry) log.push(entry);
		}).observe(document.body, { subtree: true, childList: true, attributes: true });
		return log;
	});
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await expect(page.locator('i')).toHaveAttribute('data-back', 'true');
	await systemBack(page);
	await shows(page, 'Home');
	await expect(page.locator('i')).toHaveAttribute('data-back', 'false');
	expect(await seen.jsonValue()).toEqual(['Home false', 'Item 1 true']);
});

test('useBackHandler holds the page until released', async ({ page }) => {
	await open(page);
	await shows(page, 'Home');
	await page.evaluate(() => void window.glide.navigate('/guarded'));
	await shows(page, 'Guarded');
	await page.getByText('hold').click();
	for (let i = 1; i <= 3; i++) {
		if (i === 2) await page.evaluate(() => void window.glide.back());
		else await systemBack(page);
		await expect(page.locator('b')).toHaveText(String(i));
		await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('active');
	}
	await expect(page).toHaveURL('/guarded');
	await page.getByText('leave').click();
	await shows(page, 'Home');
	await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('base');
});

test('useBackHandler works on the first page and lets go cleanly', async ({ page }) => {
	await page.goto('/server.txt');
	await open(page, '/guarded');
	await shows(page, 'Guarded');
	await page.getByText('hold').click();
	await systemBack(page);
	await expect(page.locator('b')).toHaveText('1');
	await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('active');
	await page.getByText('release').click();
	await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('base');
	// Browser Forward has nothing to open, and must not remount the page.
	await page.evaluate(() => history.forward());
	await page.waitForTimeout(200);
	await expect(page.locator('b')).toHaveText('1');
	await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('base');
	await systemBack(page);
	await expect(page).toHaveURL('/server.txt');
});

test('going back mirrors the transition the page was opened with', async ({ page }) => {
	await open(page, '/', { duration: 200 });
	await shows(page, 'Home');
	const classes = await page.evaluateHandle(() => {
		const log: string[] = [];
		new MutationObserver(() => {
			const name = document.querySelector('[data-gs-phase=leave]')?.className;
			if (name && log.at(-1) !== name) log.push(name);
		}).observe(document.body, { subtree: true, childList: true, attributes: true });
		return log;
	});
	await page.evaluate(() => void window.glide.navigate('/item/1', { transition: 'modal' }));
	await shows(page, 'Item 1');
	await systemBack(page);
	await shows(page, 'Home');
	expect(await classes.jsonValue()).toEqual(['gs-modal-forward', 'gs-modal-back']);
});

test('replace swaps the current page', async ({ page }) => {
	await open(page);
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	await page.evaluate(() => void window.glide.navigate('/item/2', { replace: true }));
	await shows(page, 'Item 2');
	await systemBack(page);
	await shows(page, 'Home');
});

test('scroll position is restored on the way back', async ({ page }) => {
	await open(page);
	await page.getByText('far item').click();
	await shows(page, 'Item 9');
	await systemBack(page);
	await shows(page, 'Home');
	expect(await page.locator('[data-gs-layer=page]').evaluate((element) => element.scrollTop)).toBeGreaterThan(1000);
});

test('works under a base path', async ({ page }) => {
	await open(page, '/app/item/1', { base: '/app', initialStack: ['/'] });
	await shows(page, 'Item 1');
	await page.getByText('deeper').click();
	await shows(page, 'Deep');
	await expect(page).toHaveURL('/app/item/1/deep');
	await systemBack(page);
	await systemBack(page);
	await shows(page, 'Home');
	await expect(page.getByText('item 1', { exact: true })).toHaveAttribute('href', '/app/item/1');
});

test('Telegram Back button follows the stack', async ({ page }) => {
	await open(page, '/#tgWebAppData=secret');
	await shows(page, 'Home');
	await expect(page.locator('output')).toContainText('"href":"/"');
	expect(await page.evaluate(() => window.telegram.visible)).toBe(false);
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
	expect(await page.evaluate(() => window.telegram.visible)).toBe(true);
	await page.evaluate(() => window.telegram.click!());
	await shows(page, 'Home');
	expect(await page.evaluate(() => window.telegram.visible)).toBe(false);
	await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('base');
});

test('does not touch other data-state elements', async ({ page }) => {
	await open(page);
	await shows(page, 'Home');
	const position = await page.evaluate(() => {
		const element = document.body.appendChild(document.createElement('div'));
		element.dataset.state = 'open';
		return getComputedStyle(element).position;
	});
	expect(position).toBe('static');
});

test('styles are added once and go before your own', async ({ page }) => {
	await page.route('/', async (route) => {
		const response = await route.fetch();
		const body = (await response.text()).replace('</head>', '<style>:root { --gs-background: red }</style></head>');
		await route.fulfill({ response, body });
	});
	await open(page);
	await shows(page, 'Home');
	await expect(page.locator('style[data-glidestack]')).toHaveCount(1);
	const layer = page.locator('[data-gs-layer]');
	await expect(layer).toHaveCSS('position', 'absolute');
	await expect(layer).toHaveCSS('background-color', 'rgb(255, 0, 0)');
});

test('styles are not added when style.css is already loaded', async ({ page }) => {
	await page.route('/', async (route) => {
		const response = await route.fetch();
		const body = (await response.text()).replace('</head>', `<style>${css}</style></head>`);
		await route.fulfill({ response, body });
	});
	await open(page);
	await shows(page, 'Home');
	await expect(page.locator('style[data-glidestack]')).toHaveCount(0);
});

test('nonce lets the styles through a strict CSP', async ({ page }) => {
	await page.route('/', async (route) => {
		const response = await route.fetch();
		const headers = { ...response.headers(), 'content-security-policy': "style-src 'nonce-abc'" };
		await route.fulfill({ response, headers });
	});
	await open(page, '/', { nonce: 'abc' });
	await shows(page, 'Home');
	await expect(page.locator('[data-gs-layer]')).toHaveCSS('position', 'absolute');
});

test('respects reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await open(page, '/', { duration: 10_000 });
	await page.getByText('item 1', { exact: true }).click();
	await shows(page, 'Item 1');
});

for (const transition of ['slide', 'push', 'modal', 'fade', 'none'] as const) {
	test(`transition: ${transition}`, async ({ page }) => {
		await open(page, '/', { transition, duration: 100 });
		await page.getByText('item 1', { exact: true }).click();
		await shows(page, 'Item 1');
		await systemBack(page);
		await shows(page, 'Home');
	});
}

test('imports and renders on the server', async () => {
	const { createElement } = await import('react');
	const { renderToString } = await import('react-dom/server');
	const { Route, Router } = await import('../src/index');
	const route = createElement(Route, { path: '/', element: 'page' });
	expect(renderToString(createElement(Router, { fallback: 'splash', children: route }))).toBe('splash');
});
