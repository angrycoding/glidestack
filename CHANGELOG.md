# Changelog

Every version lists what changed and what to do in your code. Newest first.

## 0.5.0

**Added**

- `<html>` has `data-gs-busy="true"` while a page is loading or moving, and `"false"` otherwise. Made for tests: one value to wait for.

**What to do**

- If your tests wait for `data-gs-phase` values, wait for `data-gs-busy="false"` on `<html>` instead.

## 0.4.0

**Added**

- The `drop` transition: like `modal`, but from the top.
- The README shows a complete custom transition, including the way back.

**Fixed**

- With `connectTelegram()`, Telegram's Back button stayed hidden on the first page while `useBackHandler` was on, so an open sheet could not be closed with it. Now the button shows as long as the handler is on.

**What to do**

- If you call `BackButton.show()` and `hide()` yourself to work around this, remove those calls.
- If you wrote your own classes for a page that comes from the top, you can use `transition="drop"`.

## 0.3.0

**Added**

- `scrollToTop()` scrolls the open page to its top, smoothly unless the user prefers reduced motion. It works from anywhere, for example from a tab bar.

**Changed**

- `navigate(to, { replace: true })` and `<Link replace>` keep the page mounted when only the query or hash differs and no `transition` or `direction` is given. Before, the page was mounted again.

**What to do**

- If you find the page by `data-gs-layer` to scroll it, call `scrollToTop()` instead. That attribute is internal and may change.
- If filters live in component state only because the URL reset the page, you can move them to the query: `navigate('?sort=new', { replace: true })`, then read `useRouter().query`.
- If a page loads data once on mount and you replace its query, make it depend on `useRouter().query`, or pass a `transition` to get a new page as before.

## 0.2.0

**Added**

- `keepAlive` on `<Route>`. The page is hidden instead of unmounted while other pages are on top, and Back shows it as it was: form text, loaded data, scroll. Off by default.
- `initialStack` gets the parsed address as a second argument: `(href, { path, query, hash })`.

**Changed**

- `navigate(to, { stack })` keeps the scroll position and `state` of pages that stay at the same place in the stack. Before, they were reset.

**What to do**

- Nothing is required. Existing code keeps working.
- If you copy form text or search results into a store only so that they survive Back, you can use `<Route keepAlive>` instead. Keep the store for data that must survive a reload.
- If `initialStack` compares `href` with a path, compare `path`. `href` includes the query and hash, so `/?from=bot` is not equal to `/`:

  ```tsx
  // before
  initialStack={(href) => (href === '/' ? [] : ['/'])}
  // after
  initialStack={(href, { path }) => (path === '/' ? [] : ['/'])}
  ```

- If your end-to-end tests look for elements with CSS selectors, hidden pages of `keepAlive` routes are now in the DOM too. Match by role, or skip `[data-gs-phase=hidden]`.

## 0.1.2

**Fixed**

- On Android, two Back presses at almost the same moment, three or more pages deep, could leave the URL and the page out of step, and the next Back left the app.

**What to do:** update. No code changes.

## 0.1.1

**Added**

- `llms.txt` and `skills/glidestack/SKILL.md` for AI agents, shipped in the package.

**What to do:** nothing. The library itself did not change.

## 0.1.0

First release.
