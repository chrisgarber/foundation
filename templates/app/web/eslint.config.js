import js from "@eslint/js";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "storybook-static/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "react-hooks/set-state-in-effect": "error",
      complexity: ["error", 10],
      "max-depth": ["error", 3],
    },
  },
  {
    files: ["src/**/*View.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["@tanstack/react-query", "react-router"],
          patterns: [
            {
              group: ["**/session", "**/auth"],
              message:
                "Pass session actions and data from the domain container.",
            },
          ],
        },
      ],
      "no-restricted-globals": ["error", "fetch"],
    },
  },
);
