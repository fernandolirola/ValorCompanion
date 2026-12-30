import { build } from "esbuild";
import { copyFileSync, cpSync, mkdirSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
await build({ entryPoints: ["src/entry.ts"], outfile: "dist/content.js", bundle: true, format: "iife", target: "chrome120", logLevel: "info" });
await build({ entryPoints: ["src/sim/page.ts"], outfile: "dist/sim.js", bundle: true, format: "iife", target: "chrome120", logLevel: "info" });
for (const f of ["manifest.json", "src/page.css", "src/sim/sim.html"]) copyFileSync(f, `dist/${f.split("/").pop()}`);
cpSync("icons", "dist/icons", { recursive: true });
