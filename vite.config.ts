import adapter from "@sveltejs/adapter-node";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";

/// <reference types="vitest/config" />
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { paraglideVitePlugin } from "@inlang/paraglide-js";

const file = fileURLToPath(new URL("package.json", import.meta.url));
const json = readFileSync(file, "utf8");
const pkg = JSON.parse(json) as { version: string };

export default defineConfig({
	plugins: [
		sveltekit({
			preprocess: vitePreprocess(),
			compilerOptions: { runes: true },
			adapter: adapter(),
			version: { name: pkg.version },
			serviceWorker: { register: false },
		}),

		paraglideVitePlugin({
			project: "./project.inlang",
			outdir: "./src/lib/paraglide",
			emitTsDeclarations: true,
			strategy: ["url", "preferredLanguage", "baseLocale"],
			urlPatterns: [
				{
					pattern: "/",
					localized: [
						["en", "/en"],
						["de", "/de"],
					],
				},
				{
					pattern: "/:path(.*)?",
					localized: [
						["en", "/en/:path(.*)?"],
						["de", "/de/:path(.*)?"],
					],
				},
			],
		}),
	],
	build: { target: "es2022" },
	test: {
		mockReset: true,
		testTimeout: undefined,
		env: {
			["TZ"]: "UTC",
		},
	},
});
