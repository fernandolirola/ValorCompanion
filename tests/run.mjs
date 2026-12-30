import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
rmSync("dist-test", { recursive: true, force: true });
await build({ entryPoints: readdirSync("tests").filter((f) => f.endsWith(".test.ts")).map((f) => `tests/${f}`), bundle: true, platform: "node", format: "esm",
  logLevel: "error", outdir: "dist-test", outExtension: { ".js": ".mjs" } });
const files = readdirSync("dist-test").map((f) => `dist-test/${f}`);
process.exit(spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" }).status ?? 1);
