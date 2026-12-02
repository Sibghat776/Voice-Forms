import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // @react-pdf's <Image> is not an HTML image, so the DOM alt-text rule
    // does not apply. Every PDF image is decorative or labelled by adjacent text.
    files: ["src/lib/pdf/documents.tsx"],
    rules: { "jsx-a11y/alt-text": "off" },
  },
  {
    rules: {
      // React Compiler's lint plugin flags any state update inside an effect,
      // including the standard "load data, then set state" pattern this app
      // uses on every client screen. It is a compiler optimisation hint, not a
      // correctness rule, so it is disabled here deliberately.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  prettier,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "coverage/**"]),
]);

export default eslintConfig;
