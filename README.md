# glidestack

**A React router with native-feeling page transitions, for mobile PWAs and Telegram Mini Apps.**

Pages slide in finished, shared layouts stay still, and the Back button does what people expect.

[![CI](https://github.com/angrycoding/glidestack/actions/workflows/ci.yml/badge.svg)](https://github.com/angrycoding/glidestack/actions/workflows/ci.yml)

[**Try the demos**](https://angrycoding.github.io/glidestack/) (best on a phone): [transitions](https://angrycoding.github.io/glidestack/motion), [nested layouts](https://angrycoding.github.io/glidestack/layouts), [holding Back](https://angrycoding.github.io/glidestack/back), [waiting for data](https://angrycoding.github.io/glidestack/loading), [the back stack](https://angrycoding.github.io/glidestack/stack), [a small app](https://angrycoding.github.io/glidestack/clouds).

![A phone app flips a page, swaps a nested layout and asks before dropping a draft, with the code and the back stack shown beside it](docs/demo.gif)

- **Only what changed moves.** Two pages share a tab bar? The bar stays mounted and the page slides under it. This works for any depth of nested layouts.
- **No half-empty pages.** A page can hold its transition until its data is in. `React.lazy` pages do it on their own.
- **A real back stack.** The system Back button, Telegram's Back button and `back()` all pop the same stack. It survives a reload, and you can rewrite it.
- **Back can wait.** Ask about unsaved changes or close a sheet first, with one hook.
- **Small.** React is the only dependency.

## Quick start

```sh
yarn add glidestack
```

```tsx
import { Link, Route, Router, useParams } from 'glidestack';

const Home = () => <Link to="/user/42">Open profile</Link>;
const User = () => <h1>User {useParams().id}</h1>;

export const App = () => (
	<div style={{ position: 'fixed', inset: 0 }}>
		<Router>
			<Route path="/" element={<Home />} />
			<Route path="/user/$id" element={<User />} />
			<Route path="*" element={<h1>Not found</h1>} />
		</Router>
	</div>
);
```

There is no CSS to import: the router adds its own small stylesheet, ahead of yours.

Pages are absolutely positioned, so give the router a positioned parent with a size. Your server should answer unknown paths with `index.html`, as for any single-page app.

## Wait for data, then slide

```tsx
const User = () => {
	const user = useUser(useParams().id);
	usePageReady(!!user);
	return user && <Profile user={user} />;
};
```

The old page stays on screen until `usePageReady` gets `true`. If that takes longer than `readyTimeout` (3 seconds by default), the page is shown anyway. Pressing Back during the wait cancels the navigation.

`usePending()` is `true` during the wait. Use it to show a progress bar on the page that is still visible.

## Layouts that stay put

```tsx
<Route path="/feed" element={<Feed />} layout={Tabs} />
<Route path="/search" element={<Search />} layout={Tabs} />
<Route path="/search/filters" element={<Filters />} layout={[Tabs, SearchBar]} />
```

A layout is a component that renders `children`. Going from `/feed` to `/search` keeps `Tabs` mounted, with its state. The page area inside a layout also needs a positioned parent.

## Tabs

Tabs should not pile up in the back stack, and they should slide the right way:

```tsx
<Link to="/search" stack={['/feed', '/search']} transition="push" direction={isRight ? 'forward' : 'back'}>
	Search
</Link>
```

`stack` replaces the whole back stack. Here Back from Search always leads to the feed.

## Hold the Back button

```tsx
const [asking, setAsking] = useState(false);
useBackHandler(() => setAsking(true), text !== '');
```

While the second argument is `true`, going back calls your handler and the page stays. This covers the system button, Telegram's button and `back()`. The same hook closes a sheet or a menu on Back.

To leave for real, call `back({ force: true })`. The hook does not stop links, `navigate()`, or closing the tab.

## Return a result

```tsx
const { back } = useRouter();
back({ state: { picked: track } }); // on the picker page

const { state } = useRouter(); // on the page you return to
```

The page you return to is mounted again, with its scroll position restored. Its component state is not kept, so put anything that must survive in a store or in `state`. `state` lives in memory and does not survive a reload.

## Telegram Mini Apps

```tsx
import { connectTelegram } from 'glidestack/telegram';

connectTelegram(); // uses window.Telegram.WebApp
```

Telegram's header Back button now appears whenever there is somewhere to go back to. Launch data in the URL hash is ignored by the router.

## Transitions

`slide` (default), `push`, `modal`, `fade` and `none`. Set one on `<Router>`, on a `<Route>`, or for a single navigation. Going back plays the transition the page was opened with, in reverse.

Tune them with CSS variables:

```css
:root {
	--gs-duration: 250ms;
	--gs-easing: ease-out;
	--gs-background: #fff; /* pages need an opaque background */
}
```

Or bring your own classes:

```tsx
<Route path="/card" element={<Card />} transition={{ forward: 'zoom-in', back: 'zoom-out' }} />
```

```css
.zoom-in[data-gs-phase='enter'] {
	animation-name: zoom;
}
.zoom-in[data-gs-phase='leave'] {
	animation-name: gs-stay;
}
```

Animations are off for people who prefer reduced motion.

## API

### `<Router>`

| Prop             | Default |                                                                        |
| ---------------- | ------- | ---------------------------------------------------------------------- |
| `fallback`       |         | Shown until the first page is ready                                    |
| `base`           | `/`     | Path the app is served from                                            |
| `transition`     | `slide` | Default transition                                                     |
| `readyTimeout`   | `3000`  | Longest wait for a page, in ms                                         |
| `initialStack`   |         | `(href) => string[]`, pages to put under a deep link                   |
| `onRootBack`     |         | Called on system Back at the first page. Setting it keeps the app open |
| `nonce`          |         | Nonce for the injected `<style>`, if you have a strict CSP             |
| `interceptLinks` | `true`  | Route plain `<a href>` clicks that match a route                       |

### `<Route>`

`path`, `element`, `layout`, `transition`. The first match wins. `$name` matches one segment, `$name*` matches the rest of the path, and `*` matches anything.

### `<Link>` and `navigate(to, options)`

| Option                    |                         |
| ------------------------- | ----------------------- |
| `transition`, `direction` | How it moves            |
| `replace`                 | Swap the current page   |
| `stack`                   | Rewrite the back stack  |
| `state`                   | Passed to the next page |

### Hooks

- `useRouter()` returns `href`, `path`, `params`, `query`, `hash`, `state`, `canGoBack`, `navigate` and `back`.
- `useParams()` returns the path parameters.
- `usePageReady(ready)` holds the transition.
- `usePending()` tells whether the next page is getting ready.
- `useBackHandler(handler, enabled?)` handles Back instead of the router.

Outside React, import `navigate`, `back`, `canGoBack` and `subscribe`.

## Common questions

**How do I handle the Android Back button in a React PWA?** The router does it for you: Back goes to the previous page, and on the first page it leaves the app. To step in, for a sheet or unsaved changes, use [`useBackHandler`](#hold-the-back-button).

**How do I use the Telegram Mini App Back button with React?** Call [`connectTelegram()`](#telegram-mini-apps) once. The button shows and hides with the stack.

**How do I animate page transitions in React?** Wrap your pages in `<Router>` and they slide. Pick another [transition](#transitions) or write one in CSS.

**How do I keep a tab bar mounted between pages?** Give the pages the same [`layout`](#layouts-that-stay-put).

**When should I use something else?** For content sites, server rendering, or data loaders built into the router, React Router or TanStack Router will fit better. glidestack is for apps that behave like a phone app.

## Good to know

- Chrome on Android skips history entries added before the first tap. If you use `initialStack`, `onRootBack` or `useBackHandler` on the first page, a system Back pressed before any tap may leave the app.
- iOS Safari draws its own edge-swipe animation, so a swipe back can animate twice. There is no gesture-driven swipe yet.
- If you would rather load the CSS yourself, `import 'glidestack/style.css'`. The router notices and adds nothing.
- One `<Router>` per page.
- On the server the router renders only `fallback`.

## For AI agents

[`llms.txt`](llms.txt) has the whole API on one page. [`SKILL.md`](skills/glidestack/SKILL.md) covers when to use glidestack and the mistakes to avoid. Both ship in the npm package.

## Development

```sh
yarn
yarn dev    # demo at http://localhost:5198/glidestack/
yarn test   # Playwright, needs Chrome
yarn test:webkit    # Safari's engine
yarn test:android   # real Back button, needs an emulator or a phone in `adb devices`
```

## Support the project

If glidestack is useful to you, a star helps other people find it. You can also [sponsor me on GitHub](https://github.com/sponsors/angrycoding) ❤️ or donate in crypto:

| Coin     | Network           | Address                                            |
| -------- | ----------------- | -------------------------------------------------- |
| **BTC**  | Bitcoin           | `bc1q9yqu9c3txnsc7jm485lpyn5a4fmjwz7p4ay8s8`       |
| **ETH**  | Ethereum          | `0xdaA3D5D388A0E92FfaA76B72597F33e9D38E5783`       |
| **USDT** | Ethereum (ERC-20) | `0xdaA3D5D388A0E92FfaA76B72597F33e9D38E5783`       |
| **USDT** | TON               | `UQDQR5ZmeVGIUFZB0KB3BXJMso9G4ffAJt0zylQegt4F-cC1` |

> ⚠️ Send each coin **only on the network listed**, or the funds may be lost. Please don't send NFTs.

## License

MIT
