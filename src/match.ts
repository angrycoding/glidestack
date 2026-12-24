export interface Location {
	/** Path + query + hash, without the base. */
	href: string;
	path: string;
	query: URLSearchParams;
	hash: string;
}

/** Collapses repeated slashes and drops the trailing one. */
export const cleanPath = (path: string): string => '/' + path.split('/').filter(Boolean).join('/');

export const parseHref = (href: string): Location => {
	const [, rawPath = '', search = '', hash = ''] = /^([^?#]*)(\?[^#]*)?(#.*)?$/s.exec(href.trim()) ?? [];
	const path = cleanPath(rawPath);
	return {
		href: path + (search === '?' ? '' : search) + (hash === '#' ? '' : hash),
		path,
		query: new URLSearchParams(search),
		hash: hash.slice(1),
	};
};

const decode = (value: string): string => {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
};

/**
 * `/user/$id`      one segment
 * `/files/$path*`  the rest of the path, slashes included
 * `*`              anything (use it last, for a 404 page)
 */
export const matchPath = (pattern: string, path: string): Record<string, string> | undefined => {
	if (pattern.trim() === '*') return {};
	const expected = cleanPath(pattern.trim()).split('/').slice(1);
	const actual = cleanPath(path).split('/').slice(1);
	const params: Record<string, string> = {};

	for (let i = 0; i < expected.length; i++) {
		const [, name, splat] = /^\$([a-zA-Z_]\w*)(\*)?$/.exec(expected[i]) ?? [];
		if (name && splat) {
			const rest = actual.slice(i).join('/');
			if (!rest) return;
			params[name] = decode(rest);
			return params;
		}
		if (!actual[i] && expected[i]) return;
		if (name) params[name] = decode(actual[i]);
		else if (decode(expected[i]) !== decode(actual[i])) return;
	}
	return actual.length === expected.length ? params : undefined;
};
