import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Needs a running emulator or a phone with USB debugging, visible in `adb devices`.
export default defineConfig({
	testDir: 'e2e/android',
	workers: 1,
	timeout: 60_000,
	expect: { timeout: 10_000 },
	forbidOnly: !!process.env.CI,
	reporter: 'list',
	webServer: base.webServer,
});
