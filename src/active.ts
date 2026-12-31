import type { BackOptions, NavigateOptions, RouterCore } from './core.js';

// Lets code outside React (a Telegram button, a push handler) talk to the mounted router.
let active: RouterCore | undefined;
let detach: (() => void) | undefined;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export const activate = (core: RouterCore) => {
	if (active && active !== core) console.warn('[glidestack] Only one <Router> can be mounted at a time.');
	detach?.();
	active = core;
	detach = core.subscribe(notify);
	notify();
	return () => {
		if (active !== core) return;
		detach?.();
		active = detach = undefined;
		notify();
	};
};

export const navigate = (to: string, options?: NavigateOptions): boolean => active?.navigate(to, options) ?? false;
export const back = (options?: BackOptions): boolean => active?.back(options) ?? false;
export const canGoBack = (): boolean => active?.getSnapshot().canGoBack ?? false;
/** Not public: for buttons that must also work while `useBackHandler` holds the first page. */
export const handlesBack = (): boolean => active?.handlesBack() ?? false;

/** Scrolls the open page to its top. Blocks that scroll inside the page are left alone. */
export const scrollToTop = (): void => active?.scrollToTop();

/** Calls the listener whenever the mounted router changes. Returns an unsubscribe function. */
export const subscribe = (listener: () => void): (() => void) => {
	listeners.add(listener);
	return () => void listeners.delete(listener);
};
