import { useSyncExternalStore, type ReactNode } from 'react';
import { subscribe, usePending, useRouter } from 'glidestack';

export const Title = ({ children }: { children: ReactNode }) => {
	const { canGoBack, back } = useRouter();
	const pending = usePending();
	return (
		<header className="title">
			{canGoBack && (
				<button className="back" onClick={() => back()} aria-label="Back">
					<svg viewBox="0 0 12 20" width="12" height="20">
						<path d="M10 2 2 10l8 8" />
					</svg>
				</button>
			)}
			<h1>{children}</h1>
			{pending && <span className="progress" role="progressbar" aria-label="Loading the next page" />}
		</header>
	);
};

const readStack = () => JSON.stringify(history.state?.stack ?? []);
export const useStack = (): string[] => JSON.parse(useSyncExternalStore(subscribe, readStack));

export const StackList = () => (
	<ol className="stack-list">
		{useStack().map((href, index) => (
			<li key={index}>{href}</li>
		))}
	</ol>
);
