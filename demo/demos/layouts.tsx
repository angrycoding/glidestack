import { useEffect, useState, type ReactNode } from 'react';
import { Link, Route, useRouter } from 'glidestack';
import { Title } from '../ui';

/** Counts from the moment it mounted, so you can see what was kept. */
const Age = () => {
	const [seconds, setSeconds] = useState(0);
	useEffect(() => {
		const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
		return () => clearInterval(timer);
	}, []);
	return <output>mounted {seconds} s ago</output>;
};

const Outer = ({ children }: { children: ReactNode }) => (
	<div className="nest outer">
		<Title>Nested layouts</Title>
		<p>
			<strong>Outer layout</strong> <Age />
		</p>
		<div className="slot">{children}</div>
	</div>
);

const inner = (name: string, className: string) =>
	function Inner({ children }: { children: ReactNode }) {
		return (
			<div className={`nest ${className}`}>
				<p>
					<strong>{name} layout</strong> <Age />
				</p>
				<div className="slot">{children}</div>
			</div>
		);
	};
const Blue = inner('Blue', 'blue');
const Sand = inner('Sand', 'sand');

const PAGES = [
	{ path: '/layouts', name: 'Blue, page 1' },
	{ path: '/layouts/blue-2', name: 'Blue, page 2' },
	{ path: '/layouts/sand', name: 'Sand page' },
	{ path: '/layouts/plain', name: 'No inner layout' },
];

const Page = () => {
	const { path } = useRouter();
	return (
		<div className="nest page">
			<p>
				<strong>{PAGES.find((page) => page.path === path)?.name}</strong> <Age />
			</p>
			<nav>
				{PAGES.filter((page) => page.path !== path).map((page) => (
					<Link
						key={page.path}
						className="button"
						to={page.path}
						stack={page.path === '/layouts' ? ['/'] : ['/', '/layouts']}
					>
						{page.name}
					</Link>
				))}
			</nav>
		</div>
	);
};

export const layouts = {
	path: '/layouts',
	name: 'Nested layouts',
	summary: 'Only the part that differs moves',
	about:
		'Watch the timers. A layout shared by both pages keeps counting; everything below the first difference is new.',
	code: `<Route path="/one" element={<One />}
  layout={[Outer, Blue]} />
<Route path="/two" element={<Two />}
  layout={[Outer, Blue]} />
<Route path="/sand" element={<Three />}
  layout={[Outer, Sand]} />

// one → two:   the page moves
// two → sand:  the inner layout moves
// Outer never does`,
	routes: (
		<>
			<Route path="/layouts" element={<Page />} layout={[Outer, Blue]} />
			<Route path="/layouts/blue-2" element={<Page />} layout={[Outer, Blue]} />
			<Route path="/layouts/sand" element={<Page />} layout={[Outer, Sand]} />
			<Route path="/layouts/plain" element={<Page />} layout={Outer} />
		</>
	),
};
