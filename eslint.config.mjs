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
    // Bibliothèque Tesseract minifiée (OCR du code), non écrite par nous:
    "public/ocr/**",
  ]),
  // Règles React Compiler (eslint-config-next 16.4) : signalent des patterns courants
  // (lecture de sessionStorage/matchMedia dans un effet, refs en rendu) dont la
  // réécriture touche des écrans critiques sans tests. En warning jusqu'au lot 4 (tests).
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
    },
  },
]);

export default eslintConfig;
