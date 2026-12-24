import { useEffect, useState, type ReactNode } from 'react';
import { Link, Route, usePageReady, useParams, useRouter } from 'glidestack';
import { Title } from '../ui';
import { CLOUDS, type Cloud } from './clouds-data';

const TABS = [
	{ path: '/clouds', label: 'Clouds' },
	{ path: '/clouds/log', label: 'My log' },
];

const TabLayout = ({ children }: { children: ReactNode }) => {
	const { path } = useRouter();
	const active = TABS.findIndex((tab) => tab.path === path);
	return (
		<div className="tab-layout">
			<div className="tab-content">{children}</div>
			<nav className="tabs">
				{TABS.map((tab, index) => (
					<Link
						key={tab.path}
						to={tab.path}
						stack={index === 0 ? ['/', tab.path] : ['/', '/clouds', tab.path]}
						transition="push"
						direction={index > active ? 'forward' : 'back'}
						aria-current={index === active ? 'page' : undefined}
					>
						{tab.label}
					</Link>
				))}
			</nav>
		</div>
	);
};

const List = () => (
	<main>
		<Title>What is up there?</Title>
		<ul className="clouds">
			{CLOUDS.map((cloud) => (
				<li key={cloud.id}>
					<Link to={`/clouds/cloud/${cloud.id}`}>
						<span className="swatch" style={{ background: cloud.sky }} />
						<span>
							<strong>{cloud.name}</strong>
							<small>{cloud.height}</small>
						</span>
					</Link>
				</li>
			))}
		</ul>
	</main>
);

/** Pretends to be a network. */
const useCloud = (id: string) => {
	const [cloud, setCloud] = useState<Cloud>();
	useEffect(() => {
		const timer = setTimeout(() => setCloud(CLOUDS.find((item) => item.id === id) ?? CLOUDS[0]), 150);
		return () => clearTimeout(timer);
	}, [id]);
	return cloud;
};

const Details = () => {
	const cloud = useCloud(useParams<{ id: string }>().id);
	usePageReady(!!cloud);
	if (!cloud) return null;
	return (
		<main>
			<Title>{cloud.name}</Title>
			<div className="sky" style={{ background: cloud.sky }} />
			<div className="text">
				<p className="height">{cloud.height}</p>
				<p>{cloud.note}</p>
				<p>{cloud.means}</p>
				<Link className="button" to={`/clouds/spot/${cloud.id}`}>
					I see one
				</Link>
			</div>
		</main>
	);
};

const log: { id: string; place: string }[] = [];

const Spot = () => {
	const { navigate, back } = useRouter();
	const { id } = useParams<{ id: string }>();
	const [place, setPlace] = useState('');
	const cloud = CLOUDS.find((item) => item.id === id) ?? CLOUDS[0];
	return (
		<main className="sheet">
			<header className="title">
				<h1>Log a {cloud.name.toLowerCase()}</h1>
			</header>
			<form
				className="text"
				onSubmit={(event) => {
					event.preventDefault();
					log.unshift({ id: cloud.id, place: place.trim() || 'Somewhere' });
					navigate('/clouds/log', { stack: ['/', '/clouds', '/clouds/log'], transition: 'fade' });
				}}
			>
				<label>
					Where are you?
					<input value={place} onChange={(event) => setPlace(event.target.value)} placeholder="Rooftop, Lisbon" />
				</label>
				<button className="button">Save to my log</button>
				<button className="button quiet" type="button" onClick={() => back()}>
					Cancel
				</button>
			</form>
		</main>
	);
};

const Log = () => (
	<main>
		<Title>My log</Title>
		{log.length ? (
			<ul className="clouds">
				{log.map((item, index) => {
					const cloud = CLOUDS.find((entry) => entry.id === item.id)!;
					return (
						<li key={index}>
							<Link to={`/clouds/cloud/${cloud.id}`}>
								<span className="swatch" style={{ background: cloud.sky }} />
								<span>
									<strong>{cloud.name}</strong>
									<small>{item.place}</small>
								</span>
							</Link>
						</li>
					);
				})}
			</ul>
		) : (
			<p className="text">Nothing yet. Open a cloud and tap “I see one”.</p>
		)}
	</main>
);

export const clouds = {
	path: '/clouds',
	name: 'A small app',
	summary: 'Tabs, details and a form, all together',
	about: 'A cloud spotter. The tab bar stays put, details wait for their data, and the form rises as a sheet.',
	code: `<Route path="/clouds" element={<List />}
  layout={Tabs} />
<Route path="/clouds/log" element={<Log />}
  layout={Tabs} transition="push" />
<Route path="/clouds/cloud/$id"
  element={<Details />} />
<Route path="/clouds/spot/$id"
  element={<Spot />} transition="modal" />`,
	routes: (
		<>
			<Route path="/clouds" element={<List />} layout={TabLayout} />
			<Route path="/clouds/log" element={<Log />} layout={TabLayout} transition="push" />
			<Route path="/clouds/cloud/$id" element={<Details />} />
			<Route path="/clouds/spot/$id" element={<Spot />} transition="modal" />
		</>
	),
};
