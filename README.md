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

To scroll up when the open tab is tapped, as phone apps do, use `scrollToTop()`:

```tsx
import { Link, scrollToTop, useRouter } from 'glidestack';

const FeedTab = () => {
	const { path } = useRouter();
	return (
		<Link
			to="/feed"
			stack={['/feed']}
			onClick={(event) => {
				if (path !== '/feed') return;
				event.preventDefault(); // stay on this page
				scrollToTop();
			}}
		>
			Feed
		</Link>
	);
};
```

## Hold the Back button

```tsx
const [asking, setAsking] = useState(false);
useBackHandler(() => setAsking(true), text !== '');
```

While the second argument is `true`, going back calls your handler and the page stays. This covers the system button, Telegram's button and `back()`. The same hook closes a sheet or a menu on Back.

To leave for real, call `back({ force: true })`. The hook does not stop links, `navigate()`, or closing the tab.

## Keep a page alive

```tsx
<Route path="/search" element={<Search />} keepAlive />
```

Normally a page is unmounted when you open the next one, and mounted again on Back with only its scroll position restored. With `keepAlive` it is hidden instead, together with its layouts, and Back shows it exactly as it was: typed text, loaded results, scroll.

It is unmounted once it leaves the back stack. Hidden pages use memory, and their timers and requests keep running, so turn it on for the pages that need it. It does not survive a reload.

## Return a result

```tsx
const { back } = useRouter();
back({ state: { picked: track } }); // on the picker page

const { state } = useRouter(); // on the page you return to
```

`state` lives in memory and does not survive a reload.

## Telegram Mini Apps

```tsx
import { connectTelegram } from 'glidestack/telegram';

connectTelegram(); // uses window.Telegram.WebApp
```

Telegram's header Back button now appears whenever there is somewhere to go back to, and also while `useBackHandler` is on, so it can close a sheet on the first page. Do not call `BackButton.show()` or `hide()` yourself. Launch data in the URL hash is ignored by the router.

## Transitions

`slide` (default), `push`, `modal` (from the bottom), `drop` (from the top), `fade` and `none`. Set one on `<Router>`, on a `<Route>`, or for a single navigation. Going back plays the transition the page was opened with, in reverse.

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
	animation-name: gs-stay; /* stays still underneath */
}
.zoom-out[data-gs-phase='enter'] {
	animation-name: gs-stay;
}
.zoom-out[data-gs-phase='leave'] {
	z-index: 1; /* the page you close must be on top */
	animation-name: unzoom;
}

@keyframes zoom {
	from {
		transform: scale(0.8);
		opacity: 0;
	}
}
@keyframes unzoom {
	to {
		transform: scale(0.8);
		opacity: 0;
	}
}
```

Each navigation has an `enter` page and a `leave` page. The entering page is on top unless you say otherwise, so going back needs that `z-index`.

Animations are off for people who prefer reduced motion.

## API

### `<Router>`

| Prop             | Default |                                                                             |
| ---------------- | ------- | --------------------------------------------------------------------------- |
| `fallback`       |         | Shown until the first page is ready                                         |
| `base`           | `/`     | Path the app is served from                                                 |
| `transition`     | `slide` | Default transition                                                          |
| `readyTimeout`   | `3000`  | Longest wait for a page, in ms                                              |
| `initialStack`   |         | `(href, { path, query, hash }) => string[]`, pages to put under a deep link |
| `onRootBack`     |         | Called on system Back at the first page. Setting it keeps the app open      |
| `nonce`          |         | Nonce for the injected `<style>`, if you have a strict CSP                  |
| `interceptLinks` | `true`  | Route plain `<a href>` clicks that match a route                            |

### `<Route>`

`path`, `element`, `layout`, `transition`, `keepAlive`. The first match wins. `$name` matches one segment, `$name*` matches the rest of the path, and `*` matches anything.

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

These functions are imported from `glidestack` and also work outside React: `navigate`, `back`, `canGoBack`, `subscribe`, and `scrollToTop`, which scrolls the open page to its top. `window.scrollTo` does nothing here, because each page scrolls in its own box.

### Testing

While a page is loading or moving, `<html>` has `data-gs-busy="true"`, and `"false"` once everything is still. In Playwright:

```ts
await page.getByText('Open user 42').click();
await expect(page.getByRole('heading', { name: 'User 42' })).toBeVisible();
await expect(page.locator('html')).toHaveAttribute('data-gs-busy', 'false');
```

Wait for the new page first. The system Back button takes a moment to reach the router, and until then the value is still `"false"`.

## Common questions

**How do I handle the Android Back button in a React PWA?** The router does it for you: Back goes to the previous page, and on the first page it leaves the app. To step in, for a sheet or unsaved changes, use [`useBackHandler`](#hold-the-back-button).

**How do I use the Telegram Mini App Back button with React?** Call [`connectTelegram()`](#telegram-mini-apps) once. The button shows and hides with the stack.

**How do I animate page transitions in React?** Wrap your pages in `<Router>` and they slide. Pick another [transition](#transitions) or write one in CSS.

**How do I keep a tab bar mounted between pages?** Give the pages the same [`layout`](#layouts-that-stay-put).

**When should I use something else?** For content sites, server rendering, or data loaders built into the router, React Router or TanStack Router will fit better. glidestack is for apps that behave like a phone app.

## Good to know

- In `initialStack`, `href` includes the query and hash, so compare `path`: `initialStack={(href, { path }) => (path === '/' ? [] : ['/'])}`.
- Chrome on Android skips history entries added before the first tap. If you use `initialStack`, `onRootBack` or `useBackHandler` on the first page, a system Back pressed before any tap may leave the app.
- iOS Safari draws its own edge-swipe animation, so a swipe back can animate twice. There is no gesture-driven swipe yet.
- If you would rather load the CSS yourself, `import 'glidestack/style.css'`. The router notices and adds nothing.
- One `<Router>` per page.
- To change only the query or hash, for example for filters, use `replace`: `navigate('?sort=new', { replace: true })`. The page stays mounted and `useRouter().query` updates. Without `replace`, or with a `transition`, a new page opens.
- Scroll is restored on Back for the page itself. It is not restored in three cases: for blocks that scroll inside a page (use `keepAlive`), when the page is still too short because its data is not there yet (use `usePageReady` or `keepAlive`), and after a reload.
- On the server the router renders only `fallback`.

## For AI agents

[`llms.txt`](llms.txt) has the whole API on one page. [`SKILL.md`](skills/glidestack/SKILL.md) covers when to use glidestack and the mistakes to avoid. [`CHANGELOG.md`](CHANGELOG.md) says what changed in each version and what to do about it. All three ship in the npm package.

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
