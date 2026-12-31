import {
	_android,
	expect,
	test as base,
	type AndroidDevice,
	type BrowserContext,
	type Locator,
	type Page,
} from '@playwright/test';
import type { TestOptions } from '../app/main';

// These tests press the phone's own Back button. history.back() in a script skips the rules
// that Chrome applies to a real press, such as ignoring entries added before the first tap.
const SITE = 'http://localhost:5199';

const test = base.extend<{ page: Page }, { device: AndroidDevice; chrome: BrowserContext }>({
	device: [
		async ({}, use) => {
			const [device] = await _android.devices();
			if (!device) throw new Error('No Android device. Check `adb devices`.');
			await device.shell('settings put global window_animation_scale 0');
			// On a slow emulator the launcher may hang, and its "isn't responding" dialog takes every key press.
			if (device.serial().startsWith('emulator')) await device.shell('settings put global hide_error_dialogs 1');
			// Changing this later would restart Chrome.
			const mode = String(await device.shell('settings get secure navigation_mode')).trim();
			if (mode !== '2') throw new Error('Turn on gesture navigation on the device.');
			await use(device);
			await device.close();
		},
		{ scope: 'worker', timeout: 60_000 },
	],
	chrome: [
		async ({ device }, use) => {
			const { execFileSync } = await import('node:child_process');
			execFileSync('adb', ['-s', device.serial(), 'reverse', 'tcp:5199', 'tcp:5199']);
			const chrome = await device.launchBrowser({ hasTouch: true, viewport: null });
			console.log(`${device.model()}, Chrome ${chrome.browser()?.version()}`);
			await warmUp(await chrome.newPage(), device);
			await use(chrome);
			await chrome.close();
		},
		{ scope: 'worker', timeout: 120_000 },
	],
	page: async ({ chrome, device }, use, info) => {
		const page = await chrome.newPage();
		// A page to leave the app to.
		await page.goto(`${SITE}/server.txt`);
		await use(page);
		if (info.status !== info.expectedStatus) {
			await device.screenshot({ path: info.outputPath('screen.png') });
		}
		await page.close();
	},
});

const open = async (page: Page, path = '/', options: TestOptions = {}) => {
	await page.addInitScript((value) => void (window.options = value), options);
	await page.goto(SITE + path);
};
const pressBack = (device: AndroidDevice) => device.shell('input keyevent KEYCODE_BACK');
const shows = async (page: Page, name: string) => {
	await expect(page.locator('h1')).toHaveText([name]);
	await expect(page.locator('[data-gs-phase=enter], [data-gs-phase=pending]')).toHaveCount(0);
};
/** A finger, not a mouse click: this is what counts as a user gesture. */
const tap = async (page: Page, target: Locator) => {
	const box = (await target.boundingBox())!;
	await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
};
/** The dialog may have opened before we turned such dialogs off. It goes away with the app that hangs. */
const closeCrashDialog = async (device: AndroidDevice) => {
	const focus = String(await device.shell('dumpsys window | grep mCurrentFocus'));
	const [, app] = /Application Not Responding: ([\w.]+)/.exec(focus) ?? [];
	if (!app) return;
	console.log(`${app} is not responding, stopping it`);
	await device.shell(`am force-stop ${app}`);
};
/** Right after boot Android may lose the first key press. */
const warmUp = async (page: Page, device: AndroidDevice) => {
	await page.goto(`${SITE}/server.txt`);
	await open(page);
	await tap(page, page.getByText('item 1', { exact: true }));
	await shows(page, 'Item 1');
	await expect(async () => {
		await closeCrashDialog(device);
		await pressBack(device);
		await expect(page.locator('h1')).toHaveText(['Home'], { timeout: 3000 });
	})
		.toPass({ timeout: 60_000 })
		.catch(async (error) => {
			// Not a router bug: say what the device was busy with, so that nobody has to guess.
			await device.screenshot({ path: 'test-results/warm-up.png' });
			console.log(String(await device.shell('dumpsys window | grep -E "mCurrentFocus|mFocusedApp"')));
			throw new Error('The device ignores the Back key. See test-results/warm-up.png.', { cause: error });
		});
	await page.close();
};
const left = (page: Page) => expect(page).toHaveURL(`${SITE}/server.txt`);

test('Back returns page by page, then leaves the app', async ({ page, device }) => {
	await open(page);
	await shows(page, 'Home');
	await tap(page, page.getByText('item 1', { exact: true }));
	await shows(page, 'Item 1');
	await tap(page, page.getByText('deeper'));
	await shows(page, 'Deep');
	await pressBack(device);
	await shows(page, 'Item 1');
	await pressBack(device);
	await shows(page, 'Home');
	await pressBack(device);
	await left(page);
});

test('two quick presses go back two pages', async ({ page, device }) => {
	await open(page, '/', { duration: 400 });
	await shows(page, 'Home');
	await tap(page, page.getByText('item 1', { exact: true }));
	await shows(page, 'Item 1');
	await tap(page, page.getByText('deeper'));
	await shows(page, 'Deep');
	await device.shell('input keyevent KEYCODE_BACK; sleep 0.15; input keyevent KEYCODE_BACK');
	await shows(page, 'Home');
	await expect(page).toHaveURL(`${SITE}/`);
});

test('a burst of presses does not break the stack', async ({ page, device }) => {
	await open(page);
	await shows(page, 'Home');
	await tap(page, page.getByText('item 1', { exact: true }));
	await shows(page, 'Item 1');
	await tap(page, page.getByText('deeper'));
	await shows(page, 'Deep');
	// Faster than a person can press. Chrome may drop the second one, but the next must still be ours.
	await device.shell('input keyevent KEYCODE_BACK KEYCODE_BACK');
	await expect(page.locator('h1')).not.toHaveText(['Deep']);
	await page.waitForTimeout(1000);
	if ((await page.locator('h1').textContent()) === 'Item 1') {
		await expect(page).toHaveURL(`${SITE}/item/1`);
		await pressBack(device);
	}
	await shows(page, 'Home');
	await pressBack(device);
	await left(page);
});

test('useBackHandler holds the page', async ({ page, device }) => {
	await open(page, '/guarded');
	await shows(page, 'Guarded');
	await tap(page, page.getByText('hold'));
	await expect(page.getByText('release')).toBeVisible();
	for (let i = 1; i <= 3; i++) {
		await pressBack(device);
		await expect(page.locator('b')).toHaveText(String(i));
		await expect(page).toHaveURL(`${SITE}/guarded`);
	}
	await tap(page, page.getByText('release'));
	await expect.poll(() => page.evaluate(() => history.state.glidestack)).toBe('base');
	await pressBack(device);
	await left(page);
});

test('onRootBack keeps the app open after a tap', async ({ page, device }) => {
	await open(page, '/', { trapRoot: true });
	await shows(page, 'Home');
	await tap(page, page.locator('h1'));
	for (let i = 1; i <= 2; i++) {
		await pressBack(device);
		await expect.poll(() => page.evaluate(() => window.rootBacks)).toBe(i);
	}
	await shows(page, 'Home');
});

test('initialStack works after a tap', async ({ page, device }) => {
	await open(page, '/item/1', { initialStack: ['/'] });
	await shows(page, 'Item 1');
	await tap(page, page.locator('h1'));
	await pressBack(device);
	await shows(page, 'Home');
});

test('Back shows a keepAlive page as it was', async ({ page, device }) => {
	await open(page, '/form');
	await shows(page, 'Form');
	await tap(page, page.locator('h1'));
	await page.getByLabel('Form').evaluate((input: HTMLInputElement) => (input.value = 'draft'));
	await page.evaluate(() => void window.glide.navigate('/item/1'));
	await expect(page.locator('[data-gs-phase=hidden]')).toHaveCount(1);
	await pressBack(device);
	await expect(page.locator('[data-gs-phase=hidden]')).toHaveCount(0);
	await shows(page, 'Form');
	await expect(page.getByLabel('Form')).toHaveValue('draft');
	await pressBack(device);
	await left(page);
});

test('Back while a page is loading cancels it', async ({ page, device }) => {
	await open(page, '/', { readyTimeout: 30_000 });
	await shows(page, 'Home');
	await tap(page, page.getByText('slow'));
	await expect(page.locator('h1')).toHaveCount(2);
	await pressBack(device);
	await shows(page, 'Home');
	await expect(page).toHaveURL(`${SITE}/`);
	await pressBack(device);
	await left(page);
});

test('reload keeps the back stack', async ({ page, device }) => {
	await open(page);
	await shows(page, 'Home');
	await tap(page, page.getByText('item 1', { exact: true }));
	await shows(page, 'Item 1');
	await page.reload();
	await shows(page, 'Item 1');
	await tap(page, page.locator('h1'));
	await pressBack(device);
	await shows(page, 'Home');
});

test('the Back gesture works like the button', async ({ page, device }) => {
	await open(page);
	await shows(page, 'Home');
	await tap(page, page.getByText('item 1', { exact: true }));
	await shows(page, 'Item 1');
	const [, width, height] = /(\d+)x(\d+)/.exec(String(await device.shell('wm size')))!;
	const y = Math.round(Number(height) / 2);
	await device.shell(`input swipe 2 ${y} ${Math.round(Number(width) / 2)} ${y} 200`);
	await shows(page, 'Home');
});
