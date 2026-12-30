import { lazy, StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import * as glide from 'glidestack';
import {
	Link,
	Route,
	Router,
	useBackHandler,
	usePageReady,
	usePending,
	useParams,
	useRouter,
	type Transition,
} from 'glidestack';
import { connectTelegram } from 'glidestack/telegram';

export interface TestOptions {
	base?: string;
	duration?: number;
	transition?: Transition;
	readyTimeout?: number;
	initialStack?: string[];
	trapRoot?: boolean;
	nonce?: string;
}

declare global {
	interface Window {
		options?: TestOptions;
		glide: typeof glide;
		rootBacks: number;
		layoutMounts: number;
		formMounts: number;
		openSlow?: () => void;
		telegram: { visible?: boolean; click?: () => void };
	}
}

const options = window.options ?? {};
window.glide = glide;
window.rootBacks = 0;
window.layoutMounts = 0;
window.formMounts = 0;
document.documentElement.style.setProperty('--gs-duration', `${options.duration ?? 60}ms`);

window.telegram = {};
connectTelegram({
	BackButton: {
		show: () => (window.telegram.visible = true),
		hide: () => (window.telegram.visible = false),
		onClick: (callback) => (window.telegram.click = callback),
		offClick: () => {},
	},
});

const Page = ({ name, children }: { name: string; children?: ReactNode }) => {
	const { href, state, canGoBack } = useRouter();
	const pending = usePending();
	return (
		<main>
			<h1>{name}</h1>
			<i data-back={canGoBack} data-pending={pending} />
			<output>{JSON.stringify({ href, state })}</output>
			{children}
		</main>
	);
};

const Home = () => (
	<Page name="Home">
		<Link to="/item/1">item 1</Link> <a href="/item/2?tab=info#more">plain item 2</a> <Link to="/slow">slow</Link>{' '}
		<Link to="/lazy">lazy</Link> <a href="/server.txt">server file</a>
		<div style={{ height: 3000 }} />
		<Link to="/item/9">far item</Link>
	</Page>
);

const Item = () => {
	const { id } = useParams<{ id: string }>();
	const { query, hash } = useRouter();
	return (
		<Page name={`Item ${id}`}>
			<p>{`${query.get('tab')} ${hash}`}</p>
			<Link to={`/item/${id}/deep`}>deeper</Link>
		</Page>
	);
};

const Slow = () => {
	const [ready, setReady] = useState(false);
	usePageReady(ready);
	useEffect(() => void (window.openSlow = () => setReady(true)), []);
	return <Page name={ready ? 'Slow ready' : 'Slow loading'} />;
};

const Guarded = () => {
	const [held, setHeld] = useState(false);
	const [asked, setAsked] = useState(0);
	useBackHandler(() => setAsked((count) => count + 1), held);
	return (
		<Page name="Guarded">
			<b>{asked}</b>
			<button onClick={() => setHeld(!held)}>{held ? 'release' : 'hold'}</button>
			<button onClick={() => window.glide.back({ force: true })}>leave</button>
		</Page>
	);
};

const Lazy = lazy(async () => {
	await new Promise((resolve) => setTimeout(resolve, 200));
	return { default: () => <Page name="Lazy" /> };
});

const Form = ({ name }: { name: string }) => {
	const [held, setHeld] = useState(false);
	const [asked, setAsked] = useState(0);
	useBackHandler(() => setAsked((count) => count + 1), held);
	useEffect(() => {
		window.formMounts++;
		return () => void window.formMounts--;
	}, []);
	return (
		<Page name={name}>
			<b>{asked}</b>
			<input aria-label={name} />
			<button onClick={() => setHeld(!held)}>{held ? 'release' : 'hold'}</button>
			<div style={{ height: 3000 }} />
		</Page>
	);
};

const Tabs = ({ children }: { children: ReactNode }) => {
	const { path } = useRouter();
	useEffect(() => void window.layoutMounts++, []);
	return (
		<div>
			<nav data-path={path}>
				<Link to="/tabs/a" stack={['/', '/tabs/a']}>
					tab a
				</Link>{' '}
				<Link to="/tabs/b" stack={['/', '/tabs/b']}>
					tab b
				</Link>{' '}
				<Link
					to="/tabs/form"
					stack={['/tabs/form']}
					onClick={(event) => {
						if (path !== '/tabs/form') return;
						event.preventDefault();
						glide.scrollToTop();
					}}
				>
					form tab
				</Link>
			</nav>
			<section style={{ position: 'absolute', inset: '40px 0 0' }}>{children}</section>
		</div>
	);
};
const Inner = ({ children }: { children: ReactNode }) => <div data-inner>{children}</div>;

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<Router
			base={options.base}
			nonce={options.nonce}
			transition={options.transition}
			readyTimeout={options.readyTimeout}
			initialStack={options.initialStack && ((_href, { path }) => (path === '/' ? [] : options.initialStack!))}
			onRootBack={options.trapRoot ? () => void window.rootBacks++ : undefined}
			fallback={<p>splash</p>}
		>
			<Route path="/" element={<Home />} />
			<Route path="/item/$id" element={<Item />} />
			<Route path="/item/$id/deep" element={<Page name="Deep" />} />
			<Route path="/slow" element={<Slow />} />
			<Route path="/guarded" element={<Guarded />} />
			<Route path="/lazy" element={<Lazy />} />
			<>
				<Route path="/tabs/a" element={<Page name="Tab A" />} layout={Tabs} />
				<Route path="/tabs/b" element={<Page name="Tab B" />} layout={Tabs} />
				<Route path="/tabs/c" element={<Page name="Tab C" />} layout={[Tabs, Inner]} />
			</>
			<Route path="/form" element={<Form name="Form" />} keepAlive />
			<Route path="/tabs/form" element={<Form name="Tab Form" />} layout={Tabs} keepAlive />
			<Route path="/files/$rest*" element={<Page name="Files" />} />
		</Router>
	</StrictMode>,
);
