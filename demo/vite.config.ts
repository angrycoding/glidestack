import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
	root: at('.'),
	base: '/glidestack/',
	cacheDir: at('../node_modules/.vite-demo'),
	plugins: [react()],
	resolve: {
		alias: [
			{ find: 'glidestack/telegram', replacement: at('../src/telegram.ts') },
			{ find: 'glidestack/style.css', replacement: at('../src/style.css') },
			{ find: 'glidestack', replacement: at('../src/index.ts') },
		],
	},
	build: { outDir: at('./dist'), emptyOutDir: true },
	server: { port: 5198, strictPort: true, fs: { allow: [at('..')] } },
});
