import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const root = new URL("../", import.meta.url);
const path = (p) => new URL(p, root).pathname;
const { version } = JSON.parse(readFileSync(path("package.json"), "utf8"));
const common = { bundle: true, define: { __VERSION__: JSON.stringify(version) }, logLevel: "warning", target: "es2022" };
mkdirSync(path("dist"), { recursive: true });

await build({ ...common, entryPoints: [path("src/core/index.ts")], outfile: path("dist/core.js"), format: "esm" });
await build({ ...common, entryPoints: [path("src/cli.ts")], outfile: path("dist/cli.js"), format: "esm", platform: "node", banner: { js: "#!/usr/bin/env node" } });
chmodSync(path("dist/cli.js"), 0o755);

const page = await build({ ...common, entryPoints: [path("src/web/main.ts")], write: false, format: "iife", minify: true, charset: "utf8" });
const css = await build({ entryPoints: [path("src/web/style.css")], write: false, minify: true, charset: "utf8" });
const script = page.outputFiles[0].text.trim().replaceAll("</script", "<\\/script");
const style = css.outputFiles[0].text.trim();
const sha = (s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;
// The policy lets the page run its own script and style and nothing else: no requests of any kind.
const policy = `default-src 'none'; script-src ${sha(script)}; style-src ${sha(style)}; base-uri 'none'; form-action 'none'`;
const html = readFileSync(path("src/web/index.html"), "utf8")
  .replace("%POLICY%", () => policy)
  .replace("%VERSION%", () => version)
  .replace("/*STYLE*/", () => style)
  .replace("/*SCRIPT*/", () => script);
writeFileSync(path("dist/index.html"), html);
// "npm run page" also updates the committed copy that people download. A test compares the two.
const publish = process.argv.includes("--page");
if (publish) writeFileSync(path("docs/index.html"), html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB${publish ? " (also docs/index.html)" : ""}, dist/cli.js, dist/core.js`);
