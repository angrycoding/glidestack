---
name: glidestack
description: Build navigation with glidestack, a React stack router for mobile PWAs and Telegram Mini Apps. Use when a project depends on glidestack, or when a client-side React app for phones needs animated page transitions, a tab bar that stays mounted, control over the system or Telegram Back button, or pages that load before they slide in. Not for server-rendered or content sites.
---

# glidestack

The full API is in `llms.txt`, at the root of this package and at https://angrycoding.github.io/glidestack/llms.txt.

Updating from an older version? Read `CHANGELOG.md` at the root of this package first: each version has a "What to do" part.

## When to use it

Use it for a client-side React 18+ app that should feel like a phone app: a PWA or a Telegram Mini App.

Do not use it when:

- the site needs server rendering or SEO for its pages (the server renders only `fallback`)
- the project already uses React Router or TanStack Router and nobody asked to replace it
- a page needs a finger-driven swipe back, which glidestack does not have

## Minimal app

Install with `yarn add glidestack` or `npm install glidestack`. There is no CSS to import.

```tsx
// App.tsx
import type { ReactNode } from 'react';
import { Link, Route, Router, useParams, useRouter } from 'glidestack';

const Tabs = ({ children }: { children: ReactNode }) => {
	const { path } = useRouter();
	return (
		<div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
			<div style={{ position: 'relative', flex: 1 }}>{children}</div>
			<nav>
				<Link to="/" stack={['/']} transition="push" direction="back" aria-current={path === '/' ? 'page' : undefined}>
					Home
				</Link>
				<Link
					to="/settings"
					stack={['/', '/settings']}
					transition="push"
					aria-current={path === '/settings' ? 'page' : undefined}
				>
					Settings
				</Link>
			</nav>
		</div>
	);
};

const Home = () => <Link to="/user/42">Open user 42</Link>;
const Settings = () => <h1>Settings</h1>;

const User = () => {
	const { id } = useParams<{ id: string }>();
	const { back, canGoBack } = useRouter();
	return (
		<main>
			{canGoBack && <button onClick={() => back()}>Back</button>}
			<h1>User {id}</h1>
		</main>
	);
};

export const App = () => (
	<div style={{ position: 'fixed', inset: 0 }}>
		<Router>
			<Route path="/" element={<Home />} layout={Tabs} />
			<Route path="/settings" element={<Settings />} layout={Tabs} />
			<Route path="/user/$id" element={<User />} />
			<Route path="*" element={<h1>Not found</h1>} />
		</Router>
	</div>
);
```

In a Telegram Mini App, load Telegram's script in `index.html` before the app, then call this once in the entry file:

```tsx
import { connectTelegram } from 'glidestack/telegram';

connectTelegram(); // does nothing outside Telegram
```

## Mistakes to avoid

**Using React Router's API.** These names do not exist here:

| React Router        | glidestack                                                                    |
| ------------------- | ----------------------------------------------------------------------------- |
| `useNavigate()`     | `useRouter().navigate`, or `navigate` imported from `glidestack`              |
| `navigate(-1)`      | `back()`                                                                      |
| `<Outlet />`        | `children` of the layout                                                      |
| nested `<Route>`    | a flat list, with `layout={Tabs}` or `layout={[Outer, Inner]}`                |
| `/user/:id`         | `/user/$id`                                                                   |
| `/files/*`          | `/files/$path*`                                                               |
| `useLocation()`     | `useRouter()` gives `path`, `query`, `hash`, `state`                          |
| `useSearchParams()` | read `useRouter().query`, set with `navigate('?sort=new', { replace: true })` |

**No sized parent.** Pages are `position: absolute; inset: 0`. The element around `<Router>`, and the one around `children` in every layout, needs a size and a `position`. Without that, pages cover the whole screen or collapse to nothing.

**A layout created inline.** `layout={(props) => <Tabs {...props} />}` is a new component on every render, so it is never shared and always remounts. Define layouts at module level and pass the same reference.

**Wrapping `<Route>` in your own component.** Only `<Route>` elements, fragments and arrays of them are read. `<MyRoutes />` is ignored. Use a variable or call a function that returns the routes.

**Hooks in the wrong place.** `useRouter`, `useParams` and `useBackHandler` work inside a page or a layout, not next to `<Router>`. `usePageReady` works only inside a page.

**Never calling `usePageReady(true)`.** The page then appears only after `readyTimeout`, 3 seconds. Pass `true` on errors too: `usePageReady(!!data || !!error)`.

**Changing filters in the URL without `replace`.** `navigate('?sort=new')` opens a new page on top, and its state starts from zero. Use `navigate('?sort=new', { replace: true })`: the page stays mounted and `useRouter().query` updates. In 0.2.0 and older it remounts either way.

**Expecting the previous page to stay alive.** By default going back mounts it again. Scroll is restored; form text and loaded data are not. For forms, search and long lists add `keepAlive`: `<Route path="/search" element={<Search />} keepAlive />`. It needs version 0.2.0. Use a store for data that must survive a reload.

**Using `keepAlive` everywhere.** Hidden pages stay in memory, and their timers, requests and media keep running. Effects do not run again on return. Turn it on only where losing state hurts.

**Expecting `useBackHandler` to block everything.** It holds Back only. Links, `navigate()` and closing the tab still work. Leave from inside the handler's dialog with `back({ force: true })`.

**Comparing `href` in `initialStack`.** It includes the query and hash, so `/?from=bot` is not `/`, and Home gets a stray Back button. Use the path: `initialStack={(href, { path }) => (path === '/' ? [] : ['/'])}`.

**Calling `window.scrollTo`.** The window does not scroll, each page does. Use `scrollToTop()` from `glidestack` (since 0.3.0), and do not look for the page by `data-gs-layer`: that attribute is internal.

**Showing Telegram's `BackButton` yourself.** `connectTelegram()` shows and hides it, also for a sheet on the first page that uses `useBackHandler` (since 0.4.0). Calls to `show()` and `hide()` of your own will fight with it.

**Touching `window.history` yourself.** The router owns it. Use `navigate` with `replace` or `stack`.

**Custom transitions without the way back.** `{ forward, back }` needs styles for four cases: `enter` and `leave` for each class. In the `back` class give `leave` a `z-index: 1`, or the returning page hides the animation. For a page from the top use the built-in `drop`.

**Transparent pages.** Two pages overlap while they move. Set `--gs-background` to the app's background colour.

## Testing with Playwright

Two pages are in the DOM during a transition. `<html>` has `data-gs-busy="true"` until it ends (since 0.5.0), then `"false"`:

```ts
await page.getByText('Open user 42').click();
await expect(page.getByRole('heading', { name: 'User 42' })).toBeVisible();
await expect(page.locator('html')).toHaveAttribute('data-gs-busy', 'false');
await page.evaluate(() => history.back()); // the system Back button
```

Wait for the new page first, then for `"false"`: a system Back reaches the router a moment later, and until then the value is still `"false"`.

Hidden pages of `keepAlive` routes stay in the DOM. `getByRole` skips them; CSS selectors such as `h1` do not.

Check a real phone too. Desktop Chrome does not show how iOS Safari or Telegram handle Back.
