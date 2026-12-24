// For those who prefer a stylesheet to the injected <style>.
import { writeFileSync } from 'node:fs';
import { css } from '../dist/styles.js';

writeFileSync(new URL('../dist/style.css', import.meta.url), css.trimStart());
