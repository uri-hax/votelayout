import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),

	/* sw - when we fully switch everything svelte 5 + runes
	compilerOptions: {
		runes: true
	},
	*/

	kit: {
		adapter: adapter(),
		alias: {
			"$lib/*": "src/lib/*"
		}
	}
};

export default config;
