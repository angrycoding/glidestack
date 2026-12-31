/** The whole stylesheet. The build also writes it to dist/style.css. */
export const css = /* css */ `
/* Every selector is scoped to data-gs-* so nothing leaks into your app. */
:root {
	--gs-styles: 1; /* tells the router that this file is loaded */
	--gs-duration: 320ms;
	--gs-easing: cubic-bezier(0.32, 0.72, 0, 1);
	--gs-background: Canvas;
}

[data-gs-layer] {
	position: absolute;
	inset: 0;
	overflow: hidden;
	background: var(--gs-background);
}
[data-gs-layer='page'] {
	overflow-y: auto;
	overscroll-behavior: contain;
}
[data-gs-phase='pending'],
[data-gs-phase='hidden'] {
	visibility: hidden;
	opacity: 0;
	pointer-events: none;
}
[data-gs-phase='enter'],
[data-gs-phase='leave'] {
	pointer-events: none;
	animation: var(--gs-duration) var(--gs-easing) both;
	will-change: transform, opacity;
}

/* A page that was hidden comes earlier in the DOM, but the entering page still starts on top. */
[data-gs-raised][data-gs-phase='enter'] {
	z-index: 1;
}

/* Going back, the old page is the one on top. */
.gs-slide-back[data-gs-phase='leave'],
.gs-modal-back[data-gs-phase='leave'],
.gs-drop-back[data-gs-phase='leave'],
.gs-fade-back[data-gs-phase='leave'] {
	z-index: 1;
}

/* slide: iOS-style, the page underneath moves slower */
.gs-slide-forward[data-gs-phase='enter'] {
	animation-name: gs-from-right;
}
.gs-slide-forward[data-gs-phase='leave'] {
	animation-name: gs-under;
}
.gs-slide-back[data-gs-phase='enter'] {
	animation-name: gs-under;
	animation-direction: reverse;
	animation-timing-function: cubic-bezier(1, 0, 0.68, 0.28);
}
.gs-slide-back[data-gs-phase='leave'] {
	animation-name: gs-to-right;
}

/* push: side by side, good for tabs */
.gs-push-forward[data-gs-phase='enter'] {
	animation-name: gs-from-right;
}
.gs-push-forward[data-gs-phase='leave'] {
	animation-name: gs-to-left;
}
.gs-push-back[data-gs-phase='enter'] {
	animation-name: gs-from-left;
}
.gs-push-back[data-gs-phase='leave'] {
	animation-name: gs-to-right;
}

/* modal: rises over a page that stays still */
.gs-modal-forward[data-gs-phase='enter'] {
	animation-name: gs-from-bottom;
}
.gs-modal-forward[data-gs-phase='leave'] {
	animation-name: gs-stay;
}
.gs-modal-back[data-gs-phase='enter'] {
	animation-name: gs-stay;
}
.gs-modal-back[data-gs-phase='leave'] {
	animation-name: gs-to-bottom;
}

/* drop: modal upside down, comes from the top */
.gs-drop-forward[data-gs-phase='enter'] {
	animation-name: gs-from-top;
}
.gs-drop-forward[data-gs-phase='leave'] {
	animation-name: gs-stay;
}
.gs-drop-back[data-gs-phase='enter'] {
	animation-name: gs-stay;
}
.gs-drop-back[data-gs-phase='leave'] {
	animation-name: gs-to-top;
}

.gs-fade-forward[data-gs-phase='enter'] {
	animation-name: gs-fade-in;
}
.gs-fade-forward[data-gs-phase='leave'] {
	animation-name: gs-stay;
}
.gs-fade-back[data-gs-phase='enter'] {
	animation-name: gs-stay;
}
.gs-fade-back[data-gs-phase='leave'] {
	animation-name: gs-fade-out;
}

@keyframes gs-from-right {
	from {
		transform: translateX(100%);
	}
}
@keyframes gs-to-right {
	to {
		transform: translateX(100%);
	}
}
@keyframes gs-from-left {
	from {
		transform: translateX(-100%);
	}
}
@keyframes gs-to-left {
	to {
		transform: translateX(-100%);
	}
}
@keyframes gs-from-bottom {
	from {
		transform: translateY(100%);
	}
}
@keyframes gs-to-bottom {
	to {
		transform: translateY(100%);
	}
}
@keyframes gs-from-top {
	from {
		transform: translateY(-100%);
	}
}
@keyframes gs-to-top {
	to {
		transform: translateY(-100%);
	}
}
@keyframes gs-under {
	to {
		transform: translateX(-30%);
		filter: brightness(0.85);
	}
}
@keyframes gs-fade-in {
	from {
		opacity: 0;
	}
}
@keyframes gs-fade-out {
	to {
		opacity: 0;
	}
}
@keyframes gs-stay {
	to {
		transform: none;
	}
}

@media (prefers-reduced-motion: reduce) {
	[data-gs-phase='enter'],
	[data-gs-phase='leave'] {
		animation: none !important;
	}
}
`;

/**
 * Adds the styles to the page once. They go first in <head>, so your own CSS always wins.
 * Does nothing if `glidestack/style.css` is already loaded.
 */
export const injectStyles = (nonce?: string): void => {
	if (document.querySelector('style[data-glidestack]')) return;
	if (getComputedStyle(document.documentElement).getPropertyValue('--gs-styles')) return;
	const style = document.createElement('style');
	style.dataset.glidestack = '';
	if (nonce) style.nonce = nonce;
	style.textContent = css;
	document.head.prepend(style);
};
