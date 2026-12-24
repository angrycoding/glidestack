import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	workers: process.env.CI ? 2 : 4,
	timeout: 15_000,
	expect: { timeout: 4000 },
	forbidOnly: !!process.env.CI,
	reporter: 'list',
	use: { ...devices['Pixel 7'], channel: 'chrome', baseURL: 'http://localhost:5199', trace: 'retain-on-failure' },
	webServer: {
		command: 'vite --config e2e/vite.config.ts',
		url: 'http://localhost:5199',
		reuseExistingServer: !process.env.CI,
	},
});
