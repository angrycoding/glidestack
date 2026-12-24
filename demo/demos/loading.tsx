import { lazy, useEffect, useState } from 'react';
import { Link, Route, usePageReady } from 'glidestack';
import { Title } from '../ui';

const Menu = () => (
	<main>
		<Title>Waiting for data</Title>
		<ul className="rows">
			<li>
				<Link to="/loading/data">
					<strong>Data takes a second</strong>
					<small>This page stays until the next one is complete.</small>
				</Link>
			</li>
			<li>
				<Link to="/loading/lazy">
					<strong>Lazy code</strong>
					<small>React.lazy waits by itself.</small>
				</Link>
			</li>
			<li>
				<Link to="/loading/stuck">
					<strong>Data never comes</strong>
					<small>After three seconds the page is shown anyway.</small>
				</Link>
			</li>
		</ul>
		<p className="text">Changed your mind while the bar is running? Press Back and you stay here.</p>
	</main>
);

const Data = () => {
	const [rows, setRows] = useState<string[]>();
	useEffect(() => {
		const timer = setTimeout(() => setRows(['Lisbon, 19°', 'Tbilisi, 11°', 'Reykjavík, 2°', 'Hanoi, 24°']), 1000);
		return () => clearTimeout(timer);
	}, []);
	usePageReady(!!rows);
	return (
		<main>
			<Title>Weather</Title>
			<ul className="rows plain">
				{rows?.map((row) => (
					<li key={row}>{row}</li>
				))}
			</ul>
		</main>
	);
};

// Stands in for lazy(() => import('./Heavy')).
const Heavy = lazy(async () => {
	await new Promise((resolve) => setTimeout(resolve, 1000));
	return {
		default: () => (
			<main>
				<Title>Loaded code</Title>
				<p className="text">No spinner page in between. A second visit is instant.</p>
			</main>
		),
	};
});

const Stuck = () => {
	usePageReady(false);
	return (
		<main>
			<Title>Still waiting</Title>
			<p className="text">The data never arrived, but you are not stuck. Show your own loading state here.</p>
		</main>
	);
};

export const loading = {
	path: '/loading',
	name: 'Waiting for data',
	summary: 'Pages slide in complete',
	about: 'The next page renders out of sight and moves in once it says it is ready.',
	code: `const User = () => {
  const user = useUser();
  usePageReady(!!user);
  return user && <Profile user={user} />;
};

// a bar on the page you are leaving
const pending = usePending();`,
	routes: (
		<>
			<Route path="/loading" element={<Menu />} />
			<Route path="/loading/data" element={<Data />} />
			<Route path="/loading/lazy" element={<Heavy />} />
			<Route path="/loading/stuck" element={<Stuck />} />
		</>
	),
};
