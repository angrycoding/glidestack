// Records docs/demo.gif from the running demo: `npm run dev`, then `node scripts/record.mjs`. Needs Chrome and ffmpeg.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'glidestack-'));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1000, height: 720 }, colorScheme: 'light' });
await page.goto('http://localhost:5198/glidestack/');
await page.getByText('Transitions').waitFor();
await page.screenshot({ path: 'docs/demo.png' });

const frames = [];
const session = await page.context().newCDPSession(page);
session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
	frames.push({ data, time: metadata.timestamp });
	void session.send('Page.screencastFrameAck', { sessionId });
});
await session.send('Page.startScreencast', { format: 'jpeg', quality: 95 });

const pause = (ms = 1000) => page.waitForTimeout(ms);
const back = () => page.evaluate(() => history.back());
const link = (name) => page.locator('.phone').getByRole('link', { name }).click();
await pause(800);
await link('Transitions');
await pause(700);
await link('flip');
await pause(800);
await back();
await pause(700);
await link('modal');
await pause(700);
await back();
await pause(600);
await back();
await pause(600);
await link('Nested layouts');
await pause(1100);
await link('Blue, page 2');
await pause();
await link('Sand page');
await pause();
await page.evaluate(() => window.history.back());
await pause(600);
await back();
await pause(600);
await link('Holding Back');
await pause(600);
await link('Unsaved changes');
await pause(600);
await page.getByLabel('Your message').pressSequentially('Dear Ana,', { delay: 50 });
await pause(400);
await back();
await pause(1100);
await page.getByRole('button', { name: 'Throw away' }).click();
await pause();
await session.send('Page.stopScreencast');
await browser.close();

const list = frames.map((frame, i) => {
	const file = join(dir, `${i}.jpg`);
	writeFileSync(file, Buffer.from(frame.data, 'base64'));
	return `file '${file}'\nduration ${Math.max(0.001, (frames[i + 1]?.time ?? frame.time + 1) - frame.time)}`;
});
writeFileSync(join(dir, 'list.txt'), list.join('\n'));
execFileSync('ffmpeg', [
	'-y',
	'-loglevel',
	'error',
	'-f',
	'concat',
	'-safe',
	'0',
	'-i',
	join(dir, 'list.txt'),
	'-vf',
	'fps=25,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
	'docs/demo.gif',
]);
rmSync(dir, { recursive: true });
console.log(`${frames.length} frames`);
