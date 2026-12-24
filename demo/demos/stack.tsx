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
	summary: 'Push, replace, rewrite, return a result',
	about: 'You decide what Back means. Reload the page in the middle: the stack is still there.',
	code: `<Link to="/stack/2">
<Link to="/stack/2" replace>
<Link to="/stack/9"
  stack={['/', '/stack', '/stack/9']}>

// in the picker
back({ state: { color: 'Teal' } });

// on the page below
const { state } = useRouter();`,
	routes: (
		<>
			<Route path="/stack" element={<Card />} />
			<Route path="/stack/color" element={<Picker />} />
			<Route path="/stack/$card" element={<Card />} />
		</>
	),
};
