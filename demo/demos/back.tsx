import { useEffect, useState } from 'react';
import { Link, Route, useBackHandler, useRouter } from 'glidestack';
import { Title } from '../ui';

const Menu = () => (
	<main>
		<Title>Holding Back</Title>
		<ul className="rows">
			<li>
				<Link to="/back/form">
					<strong>Unsaved changes</strong>
					<small>Type something, then try to leave.</small>
				</Link>
			</li>
			<li>
				<Link to="/back/sheet">
					<strong>Close the sheet first</strong>
					<small>Back closes what is open on top.</small>
				</Link>
			</li>
			<li>
				<Link to="/back/twice">
					<strong>Press twice to leave</strong>
					<small>For games, calls and recordings.</small>
				</Link>
			</li>
		</ul>
	</main>
);

const Form = () => {
	const { back } = useRouter();
	const [text, setText] = useState('');
	const [asking, setAsking] = useState(false);
	useBackHandler(() => setAsking(true), text !== '');
	return (
		<main>
			<Title>Postcard</Title>
			<div className="text">
				<label>
					Your message
					<textarea rows={4} value={text} onChange={(event) => setText(event.target.value)} />
				</label>
				<p>{text ? 'Back will ask first.' : 'Empty, so Back just works.'}</p>
			</div>
			{asking && (
				<div className="cover">
					<div className="panel" role="alertdialog" aria-label="Unsaved postcard">
						<p>Throw this postcard away?</p>
						<button className="button" onClick={() => setAsking(false)}>
							Keep writing
						</button>
						<button className="button quiet" onClick={() => back({ force: true })}>
							Throw away
						</button>
					</div>
				</div>
			)}
		</main>
	);
};

const Sheet = () => {
	const [open, setOpen] = useState(false);
	useBackHandler(() => setOpen(false), open);
	return (
		<main>
			<Title>Photo</Title>
			<div className="sky photo" />
			<div className="text">
				<button className="button" onClick={() => setOpen(true)}>
					Open the sheet
				</button>
				<p>The sheet is not a page. It is not in the stack, and Back still closes it.</p>
			</div>
			{open && (
				<div className="cover" onClick={() => setOpen(false)}>
					<div className="panel" onClick={(event) => event.stopPropagation()}>
						<p>Now press Back.</p>
						<button className="button quiet" onClick={() => setOpen(false)}>
							Close
						</button>
					</div>
				</div>
			)}
		</main>
	);
};

const Twice = () => {
	const [warned, setWarned] = useState(false);
	useBackHandler(() => setWarned(true), !warned);
	useEffect(() => {
		if (!warned) return;
		const timer = setTimeout(() => setWarned(false), 2000);
		return () => clearTimeout(timer);
	}, [warned]);
	return (
		<main>
			<Title>Recording</Title>
			<p className="text">One Back is probably an accident. Two within two seconds is not.</p>
			{warned && (
				<p className="toast" role="status">
					Press Back again to leave
				</p>
			)}
		</main>
	);
};

export const back = {
	path: '/back',
	name: 'Holding Back',
	summary: 'Unsaved changes, sheets, press twice',
	about: 'Works for the browser’s button, the phone’s button or gesture, and Telegram’s header button alike.',
	code: `useBackHandler(
  () => setAsking(true),
  text !== '', // only when there is text
);

// "Throw away"
back({ force: true });`,
	routes: (
		<>
			<Route path="/back" element={<Menu />} />
			<Route path="/back/form" element={<Form />} />
			<Route path="/back/sheet" element={<Sheet />} />
			<Route path="/back/twice" element={<Twice />} />
		</>
	),
};
