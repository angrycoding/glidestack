export interface Cloud {
	id: string;
	name: string;
	height: string;
	sky: string;
	note: string;
	means: string;
}

export const CLOUDS: Cloud[] = [
	{
		id: 'cirrus',
		name: 'Cirrus',
		height: 'Above 6 km',
		sky: 'linear-gradient(170deg,#2f6fb3 20%,#a9cfe8 55%,#5b97c9 60%,#d8eaf2)',
		note: 'Thin white strands made of ice crystals, combed out by high wind.',
		means: 'Fair for now. Thickening cirrus can mean a front within a day or so.',
	},
	{
		id: 'altocumulus',
		name: 'Altocumulus',
		height: '2 to 6 km',
		sky: 'radial-gradient(circle at 20% 40%,#fff 0 9%,transparent 24%),radial-gradient(circle at 52% 58%,#f4efe9 0 10%,transparent 25%),radial-gradient(circle at 82% 36%,#fff 0 9%,transparent 23%),linear-gradient(#5d8fb8,#b9cdd8)',
		note: 'Rows of small rounded patches, each about a thumb wide at arm’s length.',
		means: 'On a warm, humid morning, watch for storms later.',
	},
	{
		id: 'cumulus',
		name: 'Cumulus',
		height: 'Below 2 km',
		sky: 'radial-gradient(ellipse at 40% 75%,#fff 0 22%,transparent 42%),radial-gradient(ellipse at 62% 62%,#fdfdfb 0 16%,transparent 34%),linear-gradient(#2b7fc4,#a8d6ef)',
		note: 'Flat base, cauliflower top. The ones children draw.',
		means: 'Good weather while they stay wider than they are tall.',
	},
	{
		id: 'stratus',
		name: 'Stratus',
		height: 'Below 2 km',
		sky: 'linear-gradient(#a7adb0,#c9cbc9 45%,#b1b5b4 60%,#d6d5cf)',
		note: 'An even grey sheet with no edges, like fog that did not land.',
		means: 'Dull, perhaps drizzle. Often gone by noon.',
	},
	{
		id: 'mammatus',
		name: 'Mammatus',
		height: 'Under a storm',
		sky: 'radial-gradient(circle at 25% 20%,#e2a878 0 6%,transparent 25%),radial-gradient(circle at 60% 32%,#d99467 0 7%,transparent 27%),radial-gradient(circle at 88% 16%,#e8b88a 0 6%,transparent 25%),linear-gradient(#5c4a5e,#c27f62)',
		note: 'Pouches hanging from the underside of a storm’s anvil.',
		means: 'A big storm is close. It may already be leaving.',
	},
	{
		id: 'cumulonimbus',
		name: 'Cumulonimbus',
		height: 'Ground to 12 km and up',
		sky: 'radial-gradient(ellipse at 50% 30%,#e9e6e2 0 18%,transparent 45%),linear-gradient(#486a88,#39434f 65%,#1f262e)',
		note: 'A tower with a flattened, spreading top.',
		means: 'Lightning, hail, downpours. Go indoors.',
	},
];
