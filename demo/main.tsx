import { Fragment, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Link, Route, Router } from 'glidestack';
import { connectTelegram } from 'glidestack/telegram';
import { back } from './demos/back';
import { clouds } from './demos/clouds';
import { layouts } from './demos/layouts';
import { loading } from './demos/loading';
import { motion } from './demos/motion';
import { stack } from './demos/stack';
import { StackList, Title, useStack } from './ui';
import './style.css';

const DEMOS = [motion, layouts, back, loading, stack, clouds];

const PICTURES: Record<string, ReactNode> = {
	'/motion': (
		<>
			<rect className="far" x="16" y="10" width="34" height="44" rx="3" />
			<rect className="near" x="38" y="10" width="34" height="44" rx="3" />
		</>
	),
	'/layouts': (
		<>
			<rect className="far" x="22" y="8" width="48" height="48" rx="3" />
			<rect className="mid" x="27" y="19" width="38" height="32" rx="2" />
			<rect className="near" x="32" y="29" width="28" height="17" rx="2" />
		</>
	),
	'/back': (
		<>
			<path className="line" d="M44 20 30 32l14 12M31 32h20" />
			<path className="line hot" d="M62 16v32" />
		</>
	),
	'/loading': (
		<>
			<rect className="far" x="29" y="8" width="34" height="48" rx="3" />
			<path className="line hot" d="M29 18h20" />
		</>
	),
	'/stack': (
		<>
			<rect className="far" x="24" y="10" width="44" height="28" rx="3" />
			<rect className="mid" x="24" y="18" width="44" height="28" rx="3" />
			<rect className="near" x="24" y="26" width="44" height="28" rx="3" />
		</>
	),
	'/clouds': <path className="near" d="M30 46a9 9 0 0 1 0-18 13 13 0 0 1 25-3 10.500 10.500 0 0 1 7 21z" />,
};

const Home = () => (
	<main>
		<Title>glidestack</Title>
		<p className="text lead">A stack router for web apps that live on a phone. Pick something to try.</p>
		<ul className="clouds">
			{DEMOS.map((demo) => (
				<li key={demo.path}>
					<Link to={demo.path}>
						<svg className="picture" viewBox="0 0 92 64" aria-hidden="true">
							{PICTURES[demo.path]}
						</svg>
						<span>
							<strong>{demo.name}</strong>
							<small>{demo.summary}</small>
						</span>
					</Link>
				</li>
			))}
		</ul>
	</main>
);

const NotFound = () => (
	<main>
		<Title>Nothing here</Title>
		<div className="text">
			<Link className="button" to="/" stack={['/']} transition="fade">
				See the demos
			</Link>
		</div>
	</main>
);

const Notes = () => {
	const pages = useStack();
	const demo = DEMOS.find(({ path }) => pages.at(-1)?.startsWith(path));
	return (
		<aside className="notes">
			<h2>{demo?.name ?? 'Pick a demo'}</h2>
			<p>{demo?.about ?? 'Each one shows a single idea, with the code that does it.'}</p>
			{demo && <pre>{demo.code}</pre>}
			<h3>The stack, live</h3>
			<StackList />
			<p>
				{pages.length > 1
					? 'The browser’s Back button pops the top one.'
					: 'One page, so there is nothing to go back to yet.'}
			</p>
			<a href="https://github.com/angrycoding/glidestack">Source on GitHub</a>
		</aside>
	);
};

/** Someone opening a link to a demo should still be able to go up. */
const parents = (_href: string, { path }: { path: string }): string[] => {
	const demo = DEMOS.find((item) => path === item.path || path.startsWith(`${item.path}/`));
	if (!demo) return [];
	return path === demo.path ? ['/'] : ['/', demo.path];
};

const App = () => (
	<>
		<div className="phone">
			<Router base={import.meta.env.BASE_URL} initialStack={parents}>
				<Route path="/" element={<Home />} />
				{DEMOS.map((demo) => (
					<Fragment key={demo.path}>{demo.routes}</Fragment>
				))}
				<Route path="*" element={<NotFound />} />
			</Router>
		</div>
		<Notes />
	</>
);

// Inside Telegram, load its SDK and hook up the header Back button.
if (location.hash.includes('tgWebApp')) {
	const script = document.createElement('script');
	script.src = 'https://telegram.org/js/telegram-web-app.js';
	script.onload = () => connectTelegram();
	document.head.append(script);
}

createRoot(document.getElementById('root')!).render(<App />);
