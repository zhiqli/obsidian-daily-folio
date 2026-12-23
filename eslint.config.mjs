import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";
export default defineConfig([
  globalIgnores([
    "node_modules",
    "dist",
    "main.js",
    "test",
    "eslint.config.mjs",
  ]),
  ...obsidianmd.configs.recommended,
  {
    files: ["build.mjs"],
    languageOptions: { globals: { process: "readonly" } },
    // Build script runs under Node only, outside the plugin.
    rules: { "obsidianmd/no-nodejs-modules": "off" },
  },
  {
    files: ["src/**/*.ts"],
    languageOptions: { parserOptions: { projectService: true } },
  },
]);
