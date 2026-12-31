import type { ComponentType, ReactNode } from 'react';
import { cleanPath, matchPath, parseHref, type Location } from './match.js';

export type Direction = 'forward' | 'back';

/** A built-in preset, or your own pair of class names. */
export type Transition = 'slide' | 'push' | 'modal' | 'drop' | 'fade' | 'none' | { forward: string; back: string };

export type Layout = ComponentType<{ children: ReactNode }>;

export interface RouteProps {
	/** `/user/$id`, `/files/$path*`, or `*` for a catch-all. */
	path: string;
	element: ReactNode;
	/** One layout or a chain of them, outermost first. Layouts shared by two pages stay mounted. */
	layout?: Layout | Layout[];
	/** Used when entering this page, and in reverse when going back from it. */
	transition?: Transition;
	/** Hide the page instead of unmounting it while other pages are on top, so its state survives until Back. */
	keepAlive?: boolean;
}

export interface NavigateOptions {
	transition?: Transition;
	/** Which way the animation plays. Handy for tabs. */
	direction?: Direction;
	/**
	 * Swap the current page instead of stacking a new one. If only the query or hash differs and no `transition`
	 * is given, the page stays mounted and gets the new address.
	 */
	replace?: boolean;
	/** Rewrite the whole back stack. The target is appended if it is not already last. */
	stack?: string[];
	/** Anything you want the next page to get as `useRouter().state`. Kept in memory only. */
	state?: unknown;
}

export interface BackOptions {
	transition?: Transition;
	/** Hand a result to the page you return to, as `useRouter().state`. */
	state?: unknown;
	/** Go back even if `useBackHandler` is holding the page. */
	force?: boolean;
}

export interface RouterOptions {
	base?: string;
	transition?: Transition;
	readyTimeout?: number;
	interceptLinks?: boolean;
	/** Pages to put under the first one. `href` includes the query and hash; compare `location.path` instead. */
	initialStack?: (href: string, location: Location) => string[];
	onRootBack?: () => void;
}

interface Entry {
	href: string;
	state?: unknown;
	scrollTop?: number;
	/** How the page was opened, so that going back can mirror it. */
	transition?: Transition;
	/** The hidden page of a `keepAlive` route. */
	kept?: View;
}

export interface Layer {
	id: number;
	/** Undefined for the page itself, which is always the last layer. */
	layout?: Layout;
}

export interface View extends Location {
	params: Record<string, string>;
	state: unknown;
	route: RouteProps;
	layers: Layer[];
	scrollTop: number;
	transition?: Transition;
	/** Fixed per view, so a page does not change its header while it is leaving. */
	canGoBack: boolean;
}

export interface Snapshot {
	current?: View;
	next?: View;
	/** Hidden pages, the most recent first. */
	kept: View[];
	phase: 'idle' | 'pending' | 'running';
	className: string;
	direction: Direction;
	canGoBack: boolean;
}

interface Pending {
	kind: 'push' | 'back';
	stack: Entry[];
	timer?: ReturnType<typeof setTimeout>;
}

const MARK = 'glidestack';
type Position = 'base' | 'active';

const transitionClass = (transition: Transition, direction: Direction): string => {
	if (typeof transition === 'object') return transition[direction];
	return transition === 'none' ? '' : `gs-${transition}-${direction}`;
};

/*
 * How the back button works
 *
 * The app keeps its own stack and uses at most two browser history entries: "base" and "active".
 * With one page open we sit on "base", so a system Back leaves the app natively. Opening a second
 * page pushes "active"; Back then lands on "base", which is our cue to pop the stack and, if there
 * is still something to go back to, to step forward onto "active" again.
 */
export class RouterCore {
	options: RouterOptions = {};
	routes: RouteProps[] = [];
	readonly elements = new Map<number, HTMLElement>();

	private snapshot: Snapshot = { kept: [], phase: 'idle', className: '', direction: 'forward', canGoBack: false };
	private listeners = new Set<() => void>();
	private stack: Entry[] = [];
	private pending?: Pending;
	private position: Position = 'base';
	private traversing = false;
	private forwardTimer?: ReturnType<typeof setTimeout>;
	private started = false;
	private attached = false;
	/** The view on top of the committed stack. */
	private top?: View;
	private guards: { view: View; run: () => void }[] = [];
	private layerId = 0;

	subscribe = (listener: () => void) => {
		this.listeners.add(listener);
		return () => void this.listeners.delete(listener);
	};

	getSnapshot = () => this.snapshot;

	private update(patch: Partial<Snapshot>) {
		const kept = this.stack.flatMap((entry) => entry.kept ?? []).reverse();
		this.snapshot = { ...this.snapshot, ...patch, kept, canGoBack: this.stack.length > 1 };
		for (const listener of [...this.listeners]) listener();
	}

	// ---------------------------------------------------------------- lifecycle

	start() {
		this.attached = true;
		window.addEventListener('popstate', this.onPopState);
		document.addEventListener('click', this.onClick);
		if (!this.started) {
			this.started = true;
			this.open();
		}
	}

	stop() {
		this.attached = false;
		window.removeEventListener('popstate', this.onPopState);
		document.removeEventListener('click', this.onClick);
	}

	private open() {
		const saved = history.state;
		// Telegram passes its launch data in the hash. It is not ours to route on.
		const hash = location.hash.startsWith('#tgWebApp') ? '' : location.hash;
		const target = parseHref((this.stripBase(location.pathname) ?? '/') + location.search + hash);

		const { href } = target;
		let hrefs = [href];
		if (saved?.[MARK] === 'active' && Array.isArray(saved.stack) && saved.stack.at(-1) === href) {
			hrefs = saved.stack;
		} else if (!saved?.[MARK]) {
			hrefs = this.withTarget(this.options.initialStack?.(href, target) ?? [], href);
		}
		this.position = saved?.[MARK] === 'active' ? 'active' : 'base';
		this.stack = hrefs.map((href) => ({ href }));

		const view = this.resolve(this.stack.at(-1)!);
		if (!view) {
			console.error(`[glidestack] No route matches "${href}". Add <Route path="*" /> to handle unknown paths.`);
			return;
		}
		this.begin(view, { kind: 'push', stack: this.stack }, '', 'forward');
	}

	// ---------------------------------------------------------------- public actions

	/** Returns false when no route matches. */
	navigate = (to: string, options: NavigateOptions = {}): boolean => {
		const href = this.resolveHref(to);
		if (this.pending?.kind === 'push' && this.pending.stack.at(-1)?.href === href && this.snapshot.current) return true;
		this.settle();

		const top = this.stack.at(-1);
		if (top?.href === href && !options.stack && !options.replace && this.snapshot.current) {
			this.cancel();
			return true;
		}

		const entry: Entry = { href, state: options.state, transition: options.transition };
		const view = this.resolve(entry);
		if (!view) {
			console.warn(`[glidestack] No route matches "${href}".`);
			return false;
		}
		if (options.replace && !options.stack && !options.transition && !options.direction && this.readdress(entry, view)) {
			return true;
		}

		let stack: Entry[];
		if (options.stack) {
			// Pages that stay where they were in the stack keep their scroll position and state.
			stack = this.withTarget(options.stack.map(this.resolveHref), href).map((href, index) =>
				this.stack[index]?.href === href ? this.stack[index] : { href },
			);
			const { kept } = stack[stack.length - 1];
			if (kept) entry.kept = kept;
			stack[stack.length - 1] = entry;
		} else {
			stack = [...(options.replace ? this.stack.slice(0, -1) : this.stack), entry];
		}

		const direction = options.direction ?? 'forward';
		const transition = options.transition ?? view.route.transition ?? this.options.transition ?? 'slide';
		this.begin(view, { kind: 'push', stack }, transitionClass(transition, direction), direction);
		return true;
	};

	/** Gives the open page a new query or hash without mounting it again. */
	private readdress(entry: Entry, view: View): boolean {
		const { current } = this.snapshot;
		const top = this.stack.at(-1);
		if (!current || !top || top.href === entry.href) return false;
		if (current.path !== view.path || current.route.path !== view.route.path) return false;

		clearTimeout(this.pending?.timer);
		this.pending = undefined;
		this.stack = [...this.stack.slice(0, -1), { ...top, ...entry, transition: top.transition }];
		Object.assign(view, {
			layers: current.layers,
			transition: current.transition,
			canGoBack: current.canGoBack,
		} satisfies Partial<View>);
		// The page is about to register its handlers again. Until then the old ones must keep holding Back.
		for (const guard of this.guards) if (guard.view === current) guard.view = view;
		this.top = view;
		this.syncHistory();
		this.update({ current: view, next: undefined, phase: 'idle', className: '' });
		return true;
	}

	/** Returns false when there is nothing to go back to. */
	back = (options: BackOptions = {}): boolean => {
		// Back while a page is still loading means "never mind".
		if (this.pending?.kind === 'push' && this.snapshot.current) {
			this.cancel();
			return true;
		}
		const guard = !options.force && !this.pending && this.activeGuard();
		if (guard) {
			guard.run();
			return true;
		}
		const from = this.pending?.stack ?? this.stack;
		if (from.length < 2) return false;
		if (!this.pending) this.settle();

		const stack = from.slice(0, -1);
		const target = stack[stack.length - 1];
		const entry = 'state' in options ? { ...target, state: options.state } : target;
		stack[stack.length - 1] = entry;

		const view = this.resolve(entry);
		if (!view) return false;
		const transition =
			options.transition ??
			this.snapshot.current?.transition ??
			this.snapshot.current?.route.transition ??
			this.options.transition ??
			'slide';
		this.begin(view, { kind: 'back', stack }, transitionClass(transition, 'back'), 'back');
		return true;
	};

	/** Scrolls the open page to its top. Smooth, unless the user prefers reduced motion. */
	scrollToTop = (): void => {
		const layer = this.top?.layers.at(-1);
		const element = layer && this.elements.get(layer.id);
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		element?.scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' });
	};

	/** While registered, `run` is called instead of going back from this view. */
	guard = (view: View, run: () => void) => {
		const guard = { view, run };
		// In a microtask, so that StrictMode's mount-unmount-mount does not touch the history.
		const sync = () =>
			queueMicrotask(() => {
				if (!this.attached || this.top !== guard.view) return;
				this.syncHistory();
				for (const listener of [...this.listeners]) listener();
			});
		this.guards.push(guard);
		sync();
		return () => {
			this.guards = this.guards.filter((item) => item !== guard);
			sync();
		};
	};

	/** Whether Back does something inside the app: there is a page below, or the open page holds it. */
	handlesBack = (): boolean => this.stack.length > 1 || !!this.activeGuard();

	private activeGuard() {
		return this.guards.findLast((guard) => guard.view === this.top);
	}

	toUrl = (href: string): string => {
		const base = cleanPath(this.options.base ?? '/');
		return base === '/' ? href : href.replace(/^\//, `${base}/`);
	};

	/** Resolves relative targets (`../`, `?tab=2`) against the current page. */
	resolveHref = (to: string): string => {
		const from = this.stack.at(-1)?.href ?? '/';
		const url = new URL(to, new URL(from, 'http://glidestack.invalid'));
		return parseHref(url.pathname + url.search + url.hash).href;
	};

	// ---------------------------------------------------------------- transition steps

	private resolve(entry: Entry): View | undefined {
		const location = parseHref(entry.href);
		for (const route of this.routes) {
			const params = matchPath(route.path, location.path);
			if (!params) continue;
			return {
				...location,
				params,
				route,
				state: entry.state,
				scrollTop: entry.scrollTop ?? 0,
				transition: entry.transition,
				layers: [],
				canGoBack: false,
			};
		}
	}

	private begin(view: View, pending: Pending, className: string, direction: Direction) {
		clearTimeout(this.pending?.timer);

		view.canGoBack = pending.stack.length > 1;

		// Keep the layouts both pages start with. The first layer that differs is the one that moves.
		const layout = view.route.layout;
		const chain = Array.isArray(layout) ? layout : layout ? [layout] : [];
		// Hidden pages hold on to their layouts too, so there is never a second copy of one.
		const { current, kept } = this.snapshot;
		let alive = [...(current ? [current] : []), ...kept].map(({ layers }) => layers);
		view.layers = chain.map((layout, level) => {
			alive = alive.filter((layers) => layers[level]?.layout === layout);
			return alive[0]?.[level] ?? { id: ++this.layerId, layout };
		});
		// A page that was only hidden comes back as it was, unless its layouts are gone.
		const hidden = pending.stack.at(-1)!.kept?.layers;
		const intact = hidden?.length === chain.length + 1 && view.layers.every(({ id }, level) => hidden[level].id === id);
		view.layers.push(intact ? hidden.at(-1)! : { id: ++this.layerId });

		pending.timer = setTimeout(() => this.ready(view), this.options.readyTimeout ?? 3000);
		this.pending = pending;
		this.syncHistory();
		this.update({ next: view, phase: 'pending', className, direction });
	}

	/** The next page has something to show: commit the stack and start moving. */
	ready = (view: View) => {
		const { next, phase, current } = this.snapshot;
		if (next !== view || phase !== 'pending' || !this.pending) return;
		clearTimeout(this.pending.timer);

		const top = this.stack.at(-1);
		const element = current && this.elements.get(current.layers.at(-1)!.id);
		if (top && element) top.scrollTop = element.scrollTop;

		const { stack } = this.pending;
		if (top && current?.route.keepAlive && stack.slice(0, -1).includes(top)) top.kept = current;
		delete stack.at(-1)!.kept;

		this.stack = stack;
		this.pending = undefined;
		this.top = view;
		this.syncHistory();
		this.update({ phase: 'running' });
	};

	/** The animation is over: drop the old page. */
	finish = (view: View) => {
		if (this.snapshot.next !== view || this.snapshot.phase !== 'running') return;
		this.update({ current: view, next: undefined, phase: 'idle', className: '' });
	};

	/** Skip to the end of a running animation. */
	private settle() {
		if (this.snapshot.phase === 'running') this.finish(this.snapshot.next!);
	}

	private cancel() {
		if (!this.pending) return;
		clearTimeout(this.pending.timer);
		this.pending = undefined;
		this.syncHistory();
		this.update({ next: undefined, phase: 'idle', className: '' });
	}

	private withTarget(hrefs: string[], target: string): string[] {
		const clean = hrefs.map((href) => parseHref(href).href);
		return clean.at(-1) === target ? clean : [...clean, target];
	}

	// ---------------------------------------------------------------- browser history

	private syncHistory() {
		// A traversal is asynchronous. onPopState calls us again once it lands.
		if (this.traversing) return;

		const opening = this.pending?.kind === 'push' && !!this.snapshot.current;
		const trapped = !!this.options.onRootBack || !!this.activeGuard();
		const wanted: Position = this.stack.length > 1 || opening || trapped ? 'active' : 'base';

		if (this.position === 'active' && wanted === 'base') {
			this.traversing = true;
			history.back();
			return;
		}

		const state = { [MARK]: wanted, stack: this.stack.map((entry) => entry.href) };
		// Leave the launch URL alone until the first page is up.
		const url =
			this.snapshot.current || this.snapshot.phase !== 'idle' ? this.toUrl(this.stack.at(-1)!.href) : undefined;
		if (this.position === wanted) {
			history.replaceState(state, '', url);
		} else {
			if (!history.state?.[MARK]) history.replaceState({ [MARK]: 'base' }, '');
			history.pushState(state, '', url);
			this.position = 'active';
		}
	}

	/**
	 * Chrome on Android cancels the step when another Back arrives before it lands, and no popstate follows.
	 * "active" is the last entry, so asking again is harmless if the first step was only slow.
	 */
	private stepForward(attempts = 10) {
		this.traversing = true;
		history.forward();
		clearTimeout(this.forwardTimer);
		this.forwardTimer = setTimeout(() => {
			if (!this.traversing || !this.attached) return;
			if (attempts > 1) return this.stepForward(attempts - 1);
			this.traversing = false;
			this.syncHistory();
		}, 100);
	}

	private onPopState = (event: PopStateEvent) => {
		const landed: Position | undefined = event.state?.[MARK];
		if (!landed) return;
		const previous = this.position;
		this.position = landed;

		if (this.traversing) {
			clearTimeout(this.forwardTimer);
			this.traversing = false;
			this.syncHistory();
			return;
		}

		if (landed === 'base' && previous === 'active') {
			const cancelling = this.pending?.kind === 'push';
			const depth = (this.pending?.kind === 'back' ? this.pending.stack : this.stack).length - (cancelling ? 0 : 1);
			// Step back onto "active" right away, so that a quick second Back is ours too.
			if (depth > 1 || this.options.onRootBack || this.activeGuard()) {
				this.stepForward();
			}
			if (!this.back()) this.options.onRootBack?.();
		} else if (landed === 'active' && previous === 'base') {
			const hrefs: unknown = event.state.stack;
			// A leftover of a page that no longer holds Back. There is nothing to go forward to.
			if (String(hrefs) === String(this.stack.map((entry) => entry.href))) this.syncHistory();
			else if (Array.isArray(hrefs) && hrefs.length) this.navigate(hrefs.at(-1), { stack: hrefs });
		}
	};

	// ---------------------------------------------------------------- links

	private stripBase(pathname: string): string | undefined {
		const base = cleanPath(this.options.base ?? '/');
		const path = cleanPath(pathname);
		if (base === '/') return path;
		if (path === base) return '/';
		return path.startsWith(`${base}/`) ? path.slice(base.length) : undefined;
	}

	private onClick = (event: MouseEvent) => {
		if (this.options.interceptLinks === false || !isPlainClick(event)) return;
		const anchor = (event.target as Element | null)?.closest?.('a');
		if (!(anchor instanceof HTMLAnchorElement) || !anchor.hasAttribute('href')) return;
		if (anchor.hasAttribute('download') || !['', '_self'].includes(anchor.target)) return;
		if (anchor.origin !== location.origin) return;

		const path = this.stripBase(anchor.pathname);
		if (path === undefined) return;
		const target = parseHref(path + anchor.search + anchor.hash);
		// Not one of our pages: let the browser follow it.
		if (!this.routes.some((route) => matchPath(route.path, target.path))) return;

		event.preventDefault();
		const current = this.snapshot.current;
		if (target.hash && current?.path === target.path && current.query.toString() === target.query.toString()) {
			document.getElementById(target.hash)?.scrollIntoView();
			return;
		}
		this.navigate(target.href);
	};
}

export const isPlainClick = (event: {
	defaultPrevented: boolean;
	button: number;
	metaKey: boolean;
	ctrlKey: boolean;
	shiftKey: boolean;
	altKey: boolean;
}): boolean =>
	!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
