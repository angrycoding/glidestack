import {
	Children,
	createContext,
	Fragment,
	isValidElement,
	Suspense,
	useContext,
	useEffect,
	useInsertionEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type AnchorHTMLAttributes,
	type MouseEvent,
	type ReactNode,
} from 'react';
import { activate } from './active.js';
import {
	isPlainClick,
	RouterCore,
	type Layer,
	type NavigateOptions,
	type RouteProps,
	type RouterOptions,
	type Snapshot,
	type View,
} from './core.js';
import { injectStyles } from './styles.js';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface RouterProps extends RouterOptions {
	children: ReactNode;
	/** Shown until the first page is ready. */
	fallback?: ReactNode;
	/** For a strict Content Security Policy: the nonce to put on the injected `<style>`. */
	nonce?: string;
}

export interface RouterState {
	href: string;
	path: string;
	params: Record<string, string>;
	query: URLSearchParams;
	hash: string;
	state: unknown;
	canGoBack: boolean;
	navigate: RouterCore['navigate'];
	back: RouterCore['back'];
}

/** Counts what a page is still waiting for. */
class Gate {
	private holds = 0;
	private mounted = false;
	constructor(private open: () => void) {}

	// Checked in a microtask because StrictMode releases and re-takes every hold while mounting.
	private check = () => queueMicrotask(() => this.mounted && this.holds === 0 && this.open());

	mount() {
		this.mounted = true;
		this.check();
	}

	hold() {
		this.holds++;
		return () => {
			this.holds--;
			this.check();
		};
	}
}

const CoreContext = createContext<RouterCore | null>(null);
const StateContext = createContext<RouterState | null>(null);
const GateContext = createContext<Gate | null>(null);
const ViewContext = createContext<View | null>(null);

/** Declares a page. Only meaningful as a child of `<Router>`. */
export const Route = (_props: RouteProps): null => null;

const collectRoutes = (children: ReactNode): RouteProps[] =>
	Children.toArray(children).flatMap((child) => {
		if (!isValidElement<RouteProps & { children?: ReactNode }>(child)) return [];
		if (child.type === Fragment) return collectRoutes(child.props.children);
		return child.type === Route ? [child.props] : [];
	});

export const Router = ({ children, fallback, nonce, ...options }: RouterProps) => {
	useInsertionEffect(() => injectStyles(nonce), [nonce]);
	const [core] = useState(() => new RouterCore());
	const snapshot = useSyncExternalStore(core.subscribe, core.getSnapshot, core.getSnapshot);
	const routes = collectRoutes(children);

	useIsomorphicLayoutEffect(() => {
		core.options = options;
		core.routes = routes;
	});

	useIsomorphicLayoutEffect(() => {
		const deactivate = activate(core);
		core.start();
		return () => {
			core.stop();
			deactivate();
			document.documentElement.removeAttribute('data-gs-busy');
		};
	}, [core]);

	const { next, phase } = snapshot;
	// Always present while the router runs, so a test can tell "done" from "not started yet".
	useIsomorphicLayoutEffect(
		() => document.documentElement.setAttribute('data-gs-busy', String(phase !== 'idle')),
		[phase],
	);

	useIsomorphicLayoutEffect(() => {
		if (!next || phase !== 'running') return;

		const page = core.elements.get(next.layers.at(-1)!.id);
		if (page) page.scrollTop = next.scrollTop;
		if (next.hash && !next.scrollTop) document.getElementById(next.hash)?.scrollIntoView();

		const { current } = core.getSnapshot();
		const moving = [...next.layers, ...(current?.layers ?? [])].map((layer) => core.elements.get(layer.id));
		const animations = moving.flatMap((element) => element?.getAnimations() ?? []);
		if (!animations.length) return core.finish(next);
		Promise.allSettled(animations.map((animation) => animation.finished)).then(() => core.finish(next));
	}, [core, next, phase]);

	const views = [snapshot.next, snapshot.current, ...snapshot.kept].filter((view) => view !== undefined);
	return (
		<CoreContext.Provider value={core}>{renderLevel(core, snapshot, routes, 0, views, fallback)}</CoreContext.Provider>
	);
};

/** Renders one level of layers for the views that share everything above it. */
const renderLevel = (
	core: RouterCore,
	snapshot: Snapshot,
	routes: RouteProps[],
	level: number,
	views: View[],
	fallback?: ReactNode,
): ReactNode => {
	const { current, next, phase, className } = snapshot;
	if (!views.length) return fallback;

	const groups = new Map<number, View[]>();
	for (const view of views) {
		const { id } = view.layers[level];
		groups.set(id, [...(groups.get(id) ?? []), view]);
	}
	const first = level === 0 && !current;
	const incoming = views.find((view) => view === next)?.layers[level].id;
	const outgoing = views.find((view) => view === current)?.layers[level].id;
	const swapping = incoming !== undefined && incoming !== outgoing && (first || outgoing !== undefined);
	const running = phase === 'running';

	const phaseOf = (id: number) => {
		if (id !== incoming && id !== outgoing) return 'hidden';
		if (!swapping) return 'idle';
		if (id === incoming) return running ? 'enter' : 'pending';
		return running ? 'leave' : 'idle';
	};

	// Always in order of creation: moving a DOM node would reset its scroll position and animations.
	const layers = [...groups]
		.sort(([a], [b]) => a - b)
		.map(([id, group]) => {
			const view = group[0];
			const { layout: Layout }: Layer = view.layers[level];
			return (
				<LayerView
					key={id}
					id={id}
					core={core}
					view={view}
					isPage={!Layout}
					phase={phaseOf(id)}
					className={className}
					raised={swapping && id === incoming && outgoing !== undefined && incoming < outgoing}
				>
					{Layout ? (
						<Layout>{renderLevel(core, snapshot, routes, level + 1, group)}</Layout>
					) : (
						// Prefer the latest element, so that props passed to a page stay live.
						(routes.find((route) => route.path === view.route.path) ?? view.route).element
					)}
				</LayerView>
			);
		});
	return first ? [<Fragment key="fallback">{fallback}</Fragment>, ...layers] : layers;
};

interface LayerViewProps {
	id: number;
	core: RouterCore;
	view: View;
	isPage: boolean;
	phase: string;
	className: string;
	/** The entering layer comes earlier in the DOM than the leaving one. */
	raised: boolean;
	children: ReactNode;
}

const LayerView = ({ id, core, view, isPage, phase, className, raised, children }: LayerViewProps) => {
	const gate = useMemo(() => new Gate(() => core.ready(view)), [core, view]);
	const state = useMemo<RouterState>(
		() => ({
			href: view.href,
			path: view.path,
			params: view.params,
			query: view.query,
			hash: view.hash,
			state: view.state,
			canGoBack: view.canGoBack,
			navigate: core.navigate,
			back: core.back,
		}),
		[core, view],
	);
	const [ref] = useState(() => (element: HTMLElement | null) => {
		if (element) core.elements.set(id, element);
		else core.elements.delete(id);
	});

	return (
		<div
			ref={ref}
			data-gs-layer={isPage ? 'page' : 'layout'}
			data-gs-phase={phase}
			data-gs-raised={raised || undefined}
			className={phase === 'enter' || phase === 'leave' ? className : undefined}
		>
			<StateContext.Provider value={state}>
				<ViewContext.Provider value={view}>
					<GateContext.Provider value={isPage ? gate : null}>
						<Suspense fallback={null}>
							{children}
							{isPage && <Mounted gate={gate} />}
						</Suspense>
					</GateContext.Provider>
				</ViewContext.Provider>
			</StateContext.Provider>
		</div>
	);
};

/** Sits next to the page inside Suspense, so it only mounts once lazy code and data are in. */
const Mounted = ({ gate }: { gate: Gate }) => {
	useIsomorphicLayoutEffect(() => gate.mount(), [gate]);
	return null;
};

export const useRouter = (): RouterState => {
	const state = useContext(StateContext);
	if (!state) throw new Error('[glidestack] useRouter() must be called inside a page or a layout.');
	return state;
};

export const useParams = <T extends Record<string, string> = Record<string, string>>(): T => useRouter().params as T;

/**
 * Holds the transition until `ready` is true, so the page slides in complete.
 * Pages that do not call it are shown as soon as they mount.
 */
export const usePageReady = (ready: boolean): void => {
	const gate = useContext(GateContext);
	useIsomorphicLayoutEffect(() => (ready ? undefined : gate?.hold()), [gate, ready]);
};

/**
 * While `enabled`, going back calls `handler` and the page stays: close a sheet, ask about unsaved changes.
 * Covers the system button, Telegram's button and `back()`. Leave for real with `back({ force: true })`.
 */
export const useBackHandler = (handler: () => void, enabled = true): void => {
	const core = useContext(CoreContext);
	const view = useContext(ViewContext);
	const latest = useRef(handler);
	useIsomorphicLayoutEffect(() => void (latest.current = handler));
	useIsomorphicLayoutEffect(() => {
		if (core && view && enabled) return core.guard(view, () => latest.current());
	}, [core, view, enabled]);
};

const noSubscription = () => () => {};

/** True while the next page is getting ready. Use it for a progress bar. */
export const usePending = (): boolean => {
	const core = useContext(CoreContext);
	const read = () => {
		const snapshot = core?.getSnapshot();
		return snapshot?.phase === 'pending' && !!snapshot.current;
	};
	return useSyncExternalStore(core?.subscribe ?? noSubscription, read, read);
};

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>, NavigateOptions {
	to: string;
}

export const Link = ({ to, transition, direction, replace, stack, state, onClick, ...rest }: LinkProps) => {
	const core = useContext(CoreContext);
	if (!core) throw new Error('[glidestack] <Link> must be rendered inside <Router>.');
	const { target, download } = rest;

	const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
		onClick?.(event);
		if (!isPlainClick(event) || (target && target !== '_self') || download !== undefined) return;
		event.preventDefault();
		core.navigate(to, { transition, direction, replace, stack, state });
	};

	return <a {...rest} href={core.toUrl(core.resolveHref(to))} onClick={handleClick} />;
};
