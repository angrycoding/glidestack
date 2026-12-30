import { Link, Route, useParams, useRouter } from 'glidestack';
import { StackList, Title } from '../ui';

const COLORS = { Teal: '#19747e', Plum: '#7b3f61', Rust: '#b8401f', Moss: '#5b7034' };

const Card = () => {
	const card = Number(useParams().card ?? 1);
	const { state } = useRouter();
	const picked = (state as { color?: keyof typeof COLORS } | undefined)?.color;
	return (
		<main>
			<Title>Card {card}</Title>
			<div className="text">
				<StackList />
				<div className="actions">
					<Link className="button" to={`/stack/${card + 1}`}>
						Push card {card + 1}
					</Link>
					<Link className="button" to={`/stack/${card + 1}`} replace transition="fade">
						Replace with card {card + 1}
					</Link>
					<Link className="button" to="/stack/9" stack={['/', '/stack', '/stack/9']}>
						Jump to 9, forget the rest
					</Link>
					<Link className="button" to="/stack/color" transition="modal">
						Pick a colour
					</Link>
				</div>
				<input className="note" placeholder="Type here, push a card, come back" aria-label={`Note on card ${card}`} />
				{picked && (
					<p className="picked" style={{ background: COLORS[picked] }}>
						You came back with {picked}
					</p>
				)}
			</div>
		</main>
	);
};

const Picker = () => {
	const { back } = useRouter();
	return (
		<main>
			<Title>Pick a colour</Title>
			<div className="text colors">
				{Object.entries(COLORS).map(([color, value]) => (
					<button key={color} style={{ background: value }} onClick={() => back({ state: { color } })}>
						{color}
					</button>
				))}
			</div>
		</main>
	);
};

export const stack = {
	path: '/stack',
	name: 'The back stack',
	summary: 'Push, replace, keep alive, return a result',
	about:
		'You decide what Back means. Type a note, push a card and come back: the note is still there. Reload in the middle: the stack survives too.',
	code: `<Link to="/stack/2">
<Link to="/stack/2" replace>
<Link to="/stack/9"
  stack={['/', '/stack', '/stack/9']}>

// stays mounted under other pages
<Route path="/stack/$card" keepAlive
  element={<Card />} />

// in the picker
back({ state: { color: 'Teal' } });

// on the page below
const { state } = useRouter();`,
	routes: (
		<>
			<Route path="/stack" element={<Card />} keepAlive />
			<Route path="/stack/color" element={<Picker />} />
			<Route path="/stack/$card" element={<Card />} keepAlive />
		</>
	),
};
