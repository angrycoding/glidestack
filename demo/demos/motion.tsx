import { useState } from 'react';
import { Link, Route, useParams, type Transition } from 'glidestack';
import { Title } from '../ui';

const MOVES: { name: string; transition: Transition; note: string }[] = [
	{ name: 'slide', transition: 'slide', note: 'The default. The page below moves slower.' },
	{ name: 'push', transition: 'push', note: 'Side by side. Good for tabs.' },
	{ name: 'modal', transition: 'modal', note: 'Rises over a page that stays still.' },
	{ name: 'drop', transition: 'drop', note: 'The same from the top.' },
	{ name: 'fade', transition: 'fade', note: 'For when direction means nothing.' },
	{ name: 'none', transition: 'none', note: 'Instant.' },
	{
		name: 'zoom',
		transition: { forward: 'zoom-in', back: 'zoom-out' },
		note: 'Yours: two class names, a few lines of CSS.',
	},
	{ name: 'flip', transition: { forward: 'flip-over', back: 'flip-back' }, note: 'Also yours. Turns like a card.' },
];

let speed = 320;

const Moves = () => {
	const [duration, setDuration] = useState(speed);
	return (
		<main>
			<Title>Transitions</Title>
			<label className="text">
				<span>
					Duration <output>{duration} ms</output>
				</span>
				<input
					type="range"
					min="100"
					max="2000"
					step="20"
					value={duration}
					onChange={(event) => {
						speed = Number(event.target.value);
						setDuration(speed);
						document.documentElement.style.setProperty('--gs-duration', `${speed}ms`);
					}}
				/>
			</label>
			<ul className="rows">
				{MOVES.map(({ name, transition, note }) => (
					<li key={name}>
						<Link to={`/motion/${name}`} transition={transition}>
							<strong>{name}</strong>
							<small>{note}</small>
						</Link>
					</li>
				))}
			</ul>
		</main>
	);
};

const Moved = () => {
	const { name } = useParams<{ name: string }>();
	return (
		<main className="moved">
			<Title>{name}</Title>
			<p className="text">Go back. The same animation plays the other way.</p>
		</main>
	);
};

export const motion = {
	path: '/motion',
	name: 'Transitions',
	summary: 'Six built in, or bring your own',
	about: 'Slow the animation down to see what each page does. Going back mirrors the way you came in.',
	code: `<Link to="/card" transition="modal">

// or your own classes
<Link to="/card" transition={{
  forward: 'zoom-in',
  back: 'zoom-out',
}}>

.zoom-in[data-gs-phase='enter'] {
  animation-name: zoom;
}`,
	routes: (
		<>
			<Route path="/motion" element={<Moves />} />
			<Route path="/motion/$name" element={<Moved />} />
		</>
	),
};
