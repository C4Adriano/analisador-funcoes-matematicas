import { defineConfig } from "eslint/config"
import tseslint from "typescript-eslint"
import strictConfig from "./eslint.config.js"

export default defineConfig([...strictConfig, { files: ["src/**/*.ts", "src/**/*.tsx"], extends: [tseslint.configs.disableTypeChecked] }, { linterOptions: { reportUnusedDisableDirectives: "off" } }])
