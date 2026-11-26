import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Scripts d'enregistrement vidéo (hors app, non suivis par git):
    "scripts/video-pins/**",
    "video-exports/**",
    ".claude/**",
    "app/demo/**",
  ]),
]);

export default eslintConfig;
