import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: 'e2e',
	testIgnore: 'android/**',
	fullyParallel: true,
	workers: process.env.CI ? 2 : 4,
	timeout: 15_000,
	expect: { timeout: 4000 },
	forbidOnly: !!process.env.CI,
	reporter: 'list',
	use: { baseURL: 'http://localhost:5199', trace: 'retain-on-failure' },
	projects: [
		{ name: 'chrome', use: { ...devices['Pixel 7'], channel: 'chrome' } },
		{ name: 'webkit', use: { ...devices['iPhone 15'] } },
	],
	webServer: {
		command: 'vite --config e2e/vite.config.ts',
		url: 'http://localhost:5199',
		reuseExistingServer: !process.env.CI,
	},
});
