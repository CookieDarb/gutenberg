import type { PluginCreator } from 'postcss';
import valueParser from 'postcss-value-parser';

interface RebaseUrlOptions {
	rootUrl: string | URL;
	skipHostRelativeUrls?: boolean;
}

/**
 * PostCSS plugin that rebases relative `url(...)` values against a root URL.
 *
 * Same-document fragment references (`url(#...)`) and, by default,
 * normalized host-relative URLs (`url(/...)`) are left untouched.
 *
 * @param opts Plugin options.
 * @return PostCSS plugin instance.
 */
const rebaseUrl: PluginCreator< RebaseUrlOptions > = ( opts ) => {
	if ( ! opts ) {
		throw new Error( 'rebaseUrl requires options with a rootUrl.' );
	}

	const { rootUrl, skipHostRelativeUrls = true } = opts;

	return {
		postcssPlugin: 'rebaseUrl',

		Declaration( decl ) {
			if ( ! /url\(/i.test( decl.value ) ) {
				return;
			}

			const parsedValue = valueParser( decl.value );
			let valueChanged = false;

			parsedValue.walk( ( node ) => {
				if (
					node.type !== 'function' ||
					node.value.toLowerCase() !== 'url'
				) {
					return;
				}

				const urlNode = node.nodes[ 0 ];
				if ( ! urlNode ) {
					return false;
				}

				const urlVal = urlNode.value;

				// Skip same-document fragment references (e.g. SVG filters, clip-paths, masks).
				if ( urlVal.trim().startsWith( '#' ) ) {
					return false;
				}

				let basedUrl: URL;
				try {
					basedUrl = new URL( urlVal, rootUrl );
				} catch {
					return false;
				}

				// Skip host-relative, already normalized URLs (e.g. `/images/image.jpg`, without `..`s).
				if (
					skipHostRelativeUrls &&
					basedUrl.pathname + basedUrl.search + basedUrl.hash ===
						urlVal
				) {
					return false;
				}

				const rebased = basedUrl.toString();
				if ( rebased === urlVal ) {
					return false;
				}

				urlNode.value = rebased;
				valueChanged = true;

				return false;
			} );

			if ( valueChanged ) {
				decl.value = valueParser.stringify( parsedValue.nodes );
			}
		},
	};
};

rebaseUrl.postcss = true;

export default rebaseUrl;
