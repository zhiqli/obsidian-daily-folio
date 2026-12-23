import { readFileSync } from "node:fs";
import { build } from "esbuild";

const desktop = process.argv.includes("--desktop");
const notices = readFileSync("THIRD-PARTY-NOTICES.md", "utf8");
await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  platform: desktop ? "node" : "browser",
  // Obsidian's desktop renderer exposes Node through CommonJS, not browser import().
  supported: desktop ? { "dynamic-import": false } : {},
  target: "es2020",
  format: "cjs",
  external: desktop ? ["obsidian", "node:*"] : ["obsidian"],
  define: {
    COMMUNITY_BUILD: JSON.stringify(!desktop),
    GITHUB_CLIENT_ID: JSON.stringify(
      process.env.FOLIO_GITHUB_CLIENT_ID || "Iv23lirlF54EwsJEjnmc",
    ),
    GITHUB_APP_SLUG: JSON.stringify(
      process.env.FOLIO_GITHUB_APP_SLUG || "daily-folio",
    ),
  },
  banner: { js: "/*!\n" + notices + "\n*/" },
  outfile: desktop ? "dist/daily-folio/main.js" : "main.js",
});
