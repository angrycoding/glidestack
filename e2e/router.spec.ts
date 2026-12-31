import { expect, test, type Page } from '@playwright/test';
import { css } from '../src/styles';
import type { TestOptions } from './app/main';

const open = async (page: Page, path = '/', options: TestOptions = {}) => {
	await page.addInitScript((value) => void (window.options = value), options);
	await page.goto(path);
};
const heading = (page: Page) => page.locator('h1');
const systemBack = (page: Page) => page.evaluate(() => history.back());
const isBusy = (page: Page, busy: boolean) =>
	expect(page.locator('html')).toHaveAttribute('data-gs-busy', String(busy));
const settled = async (page: Page) => {
	await expect(page.locator('[data-gs-phase=enter], [data-gs-phase=pending]')).toHaveCount(0);
	await isBusy(page, false);
};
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

test('initialStack gets the path without the query and hash', async ({ page }) => {
	await open(page, '/?from=bot#top', { initialStack: ['/'] });
	await shows(page, 'Home');
	expect(await page.evaluate(() => window.glide.canGoBack())).toBe(false);
	await expect(page).toHaveURL('/?from=bot#top');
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

test('data-gs-busy is on while a page loads and moves', async ({ page }) => {
	await open(page, '/', { readyTimeout: 30_000, transition: 'slide', duration: 600 });
	await shows(page, 'Home');
	await page.evaluate(() => {
		const seen: string[] = ((window as any).seen = []);
		new MutationObserver(() => {
			const phases = [...document.querySelectorAll('[data-gs-phase]')].map((layer) =>
				layer.getAttribute('data-gs-phase'),
			);
			const phase = ['pending', 'enter'].find((name) => phases.includes(name)) ?? 'idle';
			const entry = `${phase} ${document.documentElement.getAttribute('data-gs-busy')}`;
			if (seen.at(-1) !== entry) seen.push(entry);
		}).observe(document, { subtree: true, childList: true, attributeFilter: ['data-gs-phase', 'data-gs-busy'] });
	});
	await page.getByText('slow').click();
	// Right after the click, without waiting: this is what makes it safe to use in a test.
	expect(await page.evaluate(() => document.documentElement.getAttribute('data-gs-busy'))).toBe('true');
	await page.evaluate(() => window.openSlow!());
	await shows(page, 'Slow ready');
	await systemBack(page);
	await shows(page, 'Home');
	expect(await page.evaluate(() => (window as any).seen)).toEqual([
		'pending true',
		'enter true',
		'idle false',
		'pending true',
		'enter true',
		'idle false',
	]);
});

test('data-gs-busy goes off when a loading page is cancelled', async ({ page }) => {
	await open(page, '/', { readyTimeout: 30_000 });
	await shows(page, 'Home');
	await page.getByText('slow').click();
	await isBusy(page, true);
	await systemBack(page);
	await isBusy(page, false);
	await shows(page, 'Home');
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

const visible = (page: Page) => page.locator('[data-gs-layer=page]:not([data-gs-phase=hidden]) h1');
const go = async (page: Page, to: string, name: string, options: object = {}) => {
	await page.evaluate(([to, options]) => void window.glide.navigate(to, options), [to, options] as const);
	await expect(visible(page)).toHaveText([name]);
	await settled(page);
};
const back = async (page: Page, name: string, options: object = {}) => {
	await page.evaluate((options) => void window.glide.back(options), options);
	await expect(visible(page)).toHaveText([name]);
	await settled(page);
};
const formMounts = (page: Page) => page.evaluate(() => window.formMounts);

for (const motion of ['no-preference', 'reduce'] as const) {
	test(`scrollToTop moves only the open page: ${motion}`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: motion });
		await open(page, '/form');
		const layer = (name: string) =>
			page.locator('[data-gs-layer=page]').filter({ has: page.getByLabel(name, { exact: true }) });
		const scrollTop = (name: string) => layer(name).evaluate((element) => element.scrollTop);
		const scrollDown = (name: string) => layer(name).evaluate((element) => void (element.scrollTop = 900));
		await scrollDown('Form');
		await go(page, '/tabs/form', 'Tab Form');
		await scrollDown('Tab Form');

		const first = await page.evaluate(() => {
			window.glide.scrollToTop();
			return document.querySelector('section [data-gs-layer=page]')!.scrollTop;
		});
		expect(first === 0).toBe(motion === 'reduce');
		await expect.poll(() => scrollTop('Tab Form')).toBe(0);
		expect(await scrollTop('Form')).toBe(900);
	});
}

test('tapping the open tab scrolls up and keeps the page', async ({ page }) => {
	await open(page, '/tabs/form');
	await page.getByLabel('Tab Form').fill('draft');
	const layer = page.locator('section [data-gs-layer=page]');
	await layer.evaluate((element) => void (element.scrollTop = 900));
	await page.getByText('form tab').click();
	await expect.poll(() => layer.evaluate((element) => element.scrollTop)).toBe(0);
	await expect(page.getByLabel('Tab Form')).toHaveValue('draft');
	expect(await formMounts(page)).toBe(1);
});

test('replacing only the query keeps the page mounted', async ({ page }) => {
	await page.goto('/server.txt');
	await open(page);
	await go(page, '/form', 'Form');
	await page.getByLabel('Form').fill('draft');
	await page.getByText('hold').click();
	await page.evaluate(() => {
		(window as any).phases = [];
		const note = () => {
			for (const layer of document.querySelectorAll('[data-gs-phase]'))
				(window as any).phases.push(layer.getAttribute('data-gs-phase'));
		};
		new MutationObserver(note).observe(document.body, { subtree: true, childList: true, attributes: true });
		window.glide.navigate('?q=tea', { replace: true, state: 'filter' });
	});
	await expect(page.locator('output')).toHaveText('{"href":"/form?q=tea","state":"filter"}');
	await expect(page).toHaveURL('/form?q=tea');
	await expect(page.getByLabel('Form')).toHaveValue('draft');
	expect(await formMounts(page)).toBe(1);
	expect(await page.evaluate(() => [...new Set((window as any).phases)])).toEqual(['idle']);

	// Back is still held, and the stack has not grown.
	await systemBack(page);
	await expect(page.locator('b')).toHaveText('1');
	await expect(page).toHaveURL('/form?q=tea');
	await page.getByText('release').click();
	await systemBack(page);
	await shows(page, 'Home');
	await systemBack(page);
	await expect(page).toHaveURL('/server.txt');
});

test('a new query opens a new page when pushed or given a transition', async ({ page }) => {
	await open(page, '/form');
	await page.getByLabel('Form').fill('draft');
	await go(page, '/form?q=1', 'Form', { replace: true, transition: 'fade' });
	await expect(page.getByLabel('Form')).toHaveValue('');
	await go(page, '/item/1?tab=a', 'Item 1');
	await go(page, '/item/1?tab=b', 'Item 1');
	await expect(page.locator('p')).toHaveText(['b ']);
	await back(page, 'Item 1');
	await expect(page.locator('p')).toHaveText(['a ']);
});

test('keepAlive keeps the page until it is closed', async ({ page }) => {
	await open(page);
	await go(page, '/form', 'Form');
	await page.getByLabel('Form').fill('draft');
	const layer = page.locator('[data-gs-layer=page]').filter({ has: page.getByLabel('Form') });
	await layer.evaluate((element) => {
		element.scrollTop = 700;
		(element as any).same = true;
	});
	await go(page, '/item/1', 'Item 1');
	await go(page, '/item/1/deep', 'Deep');
	await expect(layer).toHaveAttribute('data-gs-phase', 'hidden');
	await expect(page.getByLabel('Form')).toBeHidden();
	await expect(page.getByRole('heading')).toHaveText(['Deep']);

	await systemBack(page);
	await expect(visible(page)).toHaveText(['Item 1']);
	await settled(page);
	await back(page, 'Form', { state: 'result' });
	await expect(page.getByLabel('Form')).toHaveValue('draft');
	expect(await layer.evaluate((element) => [element.scrollTop, (element as any).same])).toEqual([700, true]);
	await expect(page.locator('output')).toHaveText('{"href":"/form","state":"result"}');

	await back(page, 'Home');
	await expect.poll(() => formMounts(page)).toBe(0);
	await go(page, '/form', 'Form');
	await expect(page.getByLabel('Form')).toHaveValue('');
});

test('keepAlive keeps the layouts around the page', async ({ page }) => {
	await open(page, '/tabs/form');
	await expect(visible(page)).toHaveText(['Tab Form']);
	await page.getByLabel('Tab Form').fill('draft');
	const mounts = await page.evaluate(() => window.layoutMounts);
	await go(page, '/item/1', 'Item 1');
	await expect(page.locator('nav')).toBeHidden();
	// The same layout on top of the hidden page: still one copy.
	await go(page, '/tabs/a', 'Tab A');
	await expect(page.locator('nav')).toHaveCount(1);
	await expect(page.locator('nav')).toBeVisible();
	await expect(page.getByLabel('Tab Form')).toBeHidden();
	await back(page, 'Item 1');
	await back(page, 'Tab Form');
	await expect(page.getByLabel('Tab Form')).toHaveValue('draft');
	expect(await page.evaluate(() => window.layoutMounts)).toBe(mounts);
});

test('keepAlive works with tabs that rewrite the stack', async ({ page }) => {
	await open(page, '/tabs/form');
	await page.getByLabel('Tab Form').fill('draft');
	await go(page, '/tabs/a', 'Tab A', { stack: ['/tabs/form', '/tabs/a'] });
	await go(page, '/tabs/b', 'Tab B', { stack: ['/tabs/form', '/tabs/b'] });
	await go(page, '/tabs/form', 'Tab Form', { stack: ['/tabs/form'] });
	await expect(page.getByLabel('Tab Form')).toHaveValue('draft');
	await go(page, '/tabs/a', 'Tab A', { stack: ['/tabs/a'] });
	await expect(page.getByLabel('Tab Form')).toHaveCount(0);
});

test('useBackHandler of a hidden page waits until it is back', async ({ page }) => {
	await page.goto('/server.txt');
	await open(page, '/form');
	await page.getByText('hold').click();
	await go(page, '/item/1', 'Item 1');
	await systemBack(page);
	await expect(visible(page)).toHaveText(['Form']);
	await settled(page);
	await expect(page.locator('b')).toHaveText('0');
	await systemBack(page);
	await expect(page.locator('b')).toHaveText('1');
	await expect(page).toHaveURL('/form');
	await page.getByText('release').click();
	await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('base');
	await systemBack(page);
	await expect(page).toHaveURL('/server.txt');
});

test('a cancelled Back leaves the kept page hidden and intact', async ({ page }) => {
	await open(page, '/form', { duration: 400 });
	await page.getByLabel('Form').fill('draft');
	await go(page, '/item/1', 'Item 1');
	await page.evaluate(() => {
		window.glide.back();
		window.glide.navigate('/item/2');
	});
	await expect(visible(page)).toHaveText(['Item 2']);
	await settled(page);
	await back(page, 'Item 1');
	await back(page, 'Form');
	await expect(page.getByLabel('Form')).toHaveValue('draft');
});

/** Later in the DOM wins a tie, as in the browser. */
const onTop = (page: Page) =>
	page.locator('[data-gs-phase=enter], [data-gs-phase=leave]').evaluateAll((layers) => {
		const z = (layer: Element) => Number(getComputedStyle(layer).zIndex) || 0;
		return layers
			.sort((a, b) => z(a) - z(b))
			.at(-1)
			?.getAttribute('data-gs-phase');
	});

for (const transition of ['slide', 'modal', 'drop', 'fade'] as const) {
	test(`layers overlap the right way around a kept page: ${transition}`, async ({ page }) => {
		await open(page, '/tabs/form', { duration: 700, transition });
		await go(page, '/item/1', 'Item 1');
		await page.evaluate(() => void window.glide.navigate('/tabs/a'));
		await expect(page.locator('[data-gs-phase=leave]')).toHaveCount(1);
		expect(await onTop(page)).toBe('enter');
		await settled(page);
		await back(page, 'Item 1');
		await page.evaluate(() => void window.glide.back());
		await expect(page.locator('[data-gs-phase=leave]')).toHaveCount(1);
		expect(await onTop(page)).toBe('leave');
		await settled(page);
	});
}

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

test('Telegram Back button shows on the first page while Back is held', async ({ page }) => {
	const visible = () => page.evaluate(() => window.telegram.visible);
	await open(page, '/guarded');
	await shows(page, 'Guarded');
	expect(await visible()).toBe(false);
	await page.getByText('hold').click();
	await expect.poll(visible).toBe(true);
	expect(await page.evaluate(() => window.glide.canGoBack())).toBe(false);
	await page.evaluate(() => window.telegram.click!());
	await expect(page.locator('b')).toHaveText('1');
	await expect(page).toHaveURL('/guarded');
	await page.getByText('release').click();
	await expect.poll(visible).toBe(false);

	// The page that held Back is gone, and so is the button.
	await page.getByText('hold').click();
	await expect.poll(visible).toBe(true);
	await page.evaluate(() => void window.glide.navigate('/item/1', { replace: true }));
	await shows(page, 'Item 1');
	await expect.poll(visible).toBe(false);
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

for (const transition of ['slide', 'push', 'modal', 'drop', 'fade', 'none'] as const) {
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
