import { back, handlesBack, subscribe } from './active.js';

/** The part of `Telegram.WebApp` this adapter needs. */
export interface TelegramWebApp {
	BackButton: {
		show(): unknown;
		hide(): unknown;
		onClick(callback: () => void): unknown;
		offClick(callback: () => void): unknown;
	};
}

/**
 * Shows Telegram's header Back button whenever there is a page to go back to, or `useBackHandler` is on.
 * Returns a function that undoes everything.
 */
export const connectTelegram = (
	webApp: TelegramWebApp | undefined = (globalThis as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp,
): (() => void) => {
	const button = webApp?.BackButton;
	if (!button) return () => {};

	let visible: boolean | undefined;
	const sync = () => {
		if (visible === handlesBack()) return;
		visible = handlesBack();
		if (visible) button.show();
		else button.hide();
	};
	const onClick = () => void back();

	button.onClick(onClick);
	const unsubscribe = subscribe(sync);
	sync();

	return () => {
		unsubscribe();
		button.offClick(onClick);
		button.hide();
	};
};
