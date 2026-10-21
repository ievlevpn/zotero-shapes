// Bundles src/ into one IIFE that bootstrap.js injects into each reader
// window, and an ESM build of the same code for test.mjs.
import esbuild from "esbuild";

const opts = {
	entryPoints: ["src/main.ts"],
	bundle: true,
	format: "iife",
	target: "firefox115", // Zotero 7 / 8 are on the 115 ESR platform
	outfile: "build/content-script.js",
	logLevel: "info",
	legalComments: "none",
};

const testOpts = {
	...opts,
	entryPoints: ["src/test_exports.ts"],
	format: "esm",
	platform: "neutral",
	outfile: "build/test-exports.mjs",
};

if (process.argv.includes("--watch")) {
	const ctx = await esbuild.context(opts);
	await ctx.watch();
} else {
	await esbuild.build(opts);
	await esbuild.build(testOpts);
}
