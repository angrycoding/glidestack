// Renders the link preview image from the running demo: `yarn dev`, then `node scripts/social.mjs`.
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'chrome' });
const shot = async (path, act) => {
	const page = await browser.newPage({
		viewport: { width: 380, height: 700 },
		deviceScaleFactor: 2,
		colorScheme: 'light',
	});
	await page.goto(`http://localhost:5198/glidestack/${path}`);
	await page.locator('h1').first().waitFor();
	await act(page);
	const image = await page.screenshot();
	await page.close();
	return `data:image/png;base64,${image.toString('base64')}`;
};
const slowly = (page) => page.evaluate(() => document.documentElement.style.setProperty('--gs-duration', '3000ms'));

const [cloud, layout] = await Promise.all([
	shot('clouds', async (page) => {
		await slowly(page);
		await page.getByText('Mammatus').click();
		await page.locator('[data-gs-phase=enter]').waitFor();
		await page.waitForTimeout(330);
	}),
	shot('layouts', async (page) => {
		await slowly(page);
		await page.getByText('Sand page').click();
		await page.locator('[data-gs-phase=enter]').waitFor();
		await page.waitForTimeout(330);
	}),
]);

const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await page.setContent(`<style>
	body { margin: 0; height: 640px; overflow: hidden; position: relative; background: #c9dbe5; color: #142a3c; font-family: 'Avenir Next', 'Segoe UI', Ubuntu, sans-serif; }
	div { position: absolute; left: 72px; top: 176px; width: 520px; }
	h1 { margin: 0; font-size: 92px; line-height: 1; letter-spacing: -0.03em; font-weight: 600; }
	p { margin: 28px 0 0; font-size: 34px; line-height: 1.35; }
	img { position: absolute; width: 304px; border-radius: 26px; }
</style>
<div><h1>glidestack</h1><p>React router with page transitions for PWAs and Telegram Mini Apps</p></div>
<img src="${layout}" style="left: 636px; top: 120px" /><img src="${cloud}" style="left: 960px; top: 40px" />`);
await page.waitForTimeout(200);
await page.screenshot({ path: 'demo/public/social.png' });
await browser.close();
