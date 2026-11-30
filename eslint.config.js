import eslintCommentsConfigs from "@eslint-community/eslint-plugin-eslint-comments/configs"
import js from "@eslint/js"
import json from "@eslint/json"
import prettierConfig from "eslint-config-prettier"
import noUnsanitized from "eslint-plugin-no-unsanitized"
import packageJson, { configs as packageJsonConfigs } from "eslint-plugin-package-json"
import promise from "eslint-plugin-promise"
import reactHooks from "eslint-plugin-react-hooks"
import regexp from "eslint-plugin-regexp"
import security from "eslint-plugin-security"
import sonarjs from "eslint-plugin-sonarjs"
import unicorn from "eslint-plugin-unicorn"
import { defineConfig } from "eslint/config"
import tseslint from "typescript-eslint"

const layers = ["Base", "Lang", "Math", "Data", "UI", "Core"]
const ioFile = "src/UI/io.ts"
const guardFile = "src/UI/guard.ts"
const i18nFile = "src/Lang/i18n.ts"
const webComponentFiles = ["src/UI/components/AppNav.tsx", "src/UI/components/AppHeader.tsx", "src/UI/components/AppFooter.tsx"]
const sanitizeOptions = ["error", { escape: { methods: ["DOMPurify.sanitize"] } }]

const commonRules = {
    "@typescript-eslint/dot-notation": ["warn", { allowIndexSignaturePropertyAccess: true }],
    "@typescript-eslint/max-params": ["warn", { max: 5 }],
    "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: ["camelCase", "PascalCase"], leadingUnderscore: "allow" },
        { selector: "default", format: null, filter: { regex: "^_+$|[^\\x00-\\x7F]", match: true } },
        { selector: "enumMember", format: ["PascalCase"] },
        { selector: "import", format: ["camelCase", "PascalCase"] },
        { selector: "typeLike", format: ["PascalCase"] },
        { selector: "variable", modifiers: ["const"], format: ["camelCase", "UPPER_CASE", "PascalCase"], leadingUnderscore: "allow" },
        { selector: "variable", modifiers: ["const"], format: null, filter: { regex: "[^\\x00-\\x7F]", match: true } },
        { selector: ["objectLiteralProperty", "objectLiteralMethod"], format: null },
    ],
    "@typescript-eslint/no-unused-expressions": ["warn", { allowTernary: true }],
    "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    "@typescript-eslint/no-use-before-define": ["warn", { functions: false }],
    complexity: ["warn", { max: 30 }],
    eqeqeq: ["warn", "smart"],
    "func-style": ["warn", "declaration"],
    "max-depth": ["warn", { max: 5 }],
    "max-lines": ["warn", { max: 500 }],
    "max-lines-per-function": ["warn", { max: 300 }],
    "max-statements": ["warn", { max: 50 }],
    "no-console": ["warn", { allow: ["warn", "error", "info"] }],
    "one-var": ["warn", { const: "consecutive", let: "consecutive" }],
    "sonarjs/cognitive-complexity": ["warn", 30],
    "sort-imports": ["warn", { ignoreCase: true, ignoreDeclarationSort: true }],
    "unicorn/name-replacements": ["error", { replacements: { args: { parameters: true, arguments: false }, str: { text: true, string: false }, num: { number: false }, dist: { distance: true, distribution: false }, acc: { total: true, accumulator: false } }, allowList: { found: true } }],
}

const disabledRules = Object.fromEntries(
    [
        "@typescript-eslint/class-methods-use-this",
        "@typescript-eslint/no-magic-numbers",
        "@typescript-eslint/no-non-null-assertion",
        "@typescript-eslint/no-unsafe-type-assertion",
        "@typescript-eslint/prefer-readonly-parameter-types",
        "id-length",
        "no-await-in-loop",
        "no-continue",
        "no-eq-null",
        "no-param-reassign",
        "no-plusplus",
        "no-ternary",
        "no-undefined",
        "no-void",
        "prefer-named-capture-group",
        "regexp/prefer-named-capture-group",
        "require-atomic-updates",
        "security/detect-object-injection",
        "security/detect-possible-timing-attacks",
        "security/detect-unsafe-regex",
        "sonarjs/aws-restricted-ip-admin-access",
        "sonarjs/deprecation",
        "sonarjs/different-types-comparison",
        "sonarjs/no-nested-conditional",
        "sonarjs/no-nested-template-literals",
        "sonarjs/no-skipped-tests",
        "sonarjs/redundant-type-aliases",
        "sonarjs/void-use",
        "sort-keys",
        "sort-vars",
        "unicorn/consistent-class-member-order",
        "unicorn/filename-case",
        "unicorn/max-nested-calls",
        "unicorn/no-array-reduce",
        "unicorn/no-null",
        "unicorn/no-top-level-assignment-in-function",
        "unicorn/prefer-switch",
        "unicorn/consistent-arrow-return-style",
    ].map(ruleName => [ruleName, "off"]),
)

const sharedTypeScriptConfigs = [js.configs.all, tseslint.configs.all, unicorn.configs.all, promise.configs["flat/recommended"], sonarjs.configs.recommended, eslintCommentsConfigs.recommended]
const typeScriptConfigs = [js.configs.all, tseslint.configs.all, unicorn.configs.all, regexp.configs.all, promise.configs["flat/recommended"], security.configs.recommended, sonarjs.configs.recommended, noUnsanitized.configs.recommended, eslintCommentsConfigs.recommended]
const typeScriptLanguageOptions = { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } }

function typedConfig(files, extendsConfigs, plugins, ruleOverrides = {}) {
    return { files, extends: extendsConfigs, plugins, languageOptions: typeScriptLanguageOptions, rules: { ...disabledRules, ...commonRules, ...ruleOverrides } }
}

function jsonConfig(extension, language) {
    return { ignores: ["./package.json", "./package-lock.json", "**/schemas/**", "**/.vscode/**"], files: [`**/*.${extension}`], language: `json/${language}`, extends: [json.configs.recommended], rules: { "json/sort-keys": "error", "json/top-level-interop": "error" } }
}

function layerBlock(layer, index) {
    const forbiddenLayers = layers.slice(index + 1)

    return { files: [`src/${layer}/**/*.ts`], rules: { "@typescript-eslint/no-restricted-imports": ["warn", { patterns: forbiddenLayers.map(name => ({ group: [`**/${name}/**`], message: `${layer} must not import from ${name} (layer order: ${layers.join(" > ")}).` })) }] } }
}

const fileOverrides = [
    { files: [ioFile], rules: { "no-alert": "off", "@typescript-eslint/require-await": "off", "unicorn/consistent-boolean-name": "off", "no-unsanitized/method": sanitizeOptions, "no-unsanitized/property": sanitizeOptions } },
    { files: [guardFile], rules: { "no-console": "off", "unicorn/consistent-boolean-name": "off" } },
    { files: [i18nFile], rules: { "regexp/prefer-character-class": "off", "regexp/sort-character-class-elements": "off", "unicorn/better-regex": "off" } },
    { files: ["src/Data/**/*.ts"], rules: { "@typescript-eslint/promise-function-async": "off" } },
    { files: webComponentFiles, rules: { "no-unsanitized/method": "off", "no-unsanitized/property": "off", "unicorn/no-unsafe-dom-html": "off", "unicorn/no-top-level-side-effects": "off" } },
]

export default defineConfig([
    { ignores: ["**/node_modules/**", "**/dist/**", "**/.VSCodeCounter/**", "**/database.types.ts"] },
    { linterOptions: { reportUnusedDisableDirectives: "warn" } },
    jsonConfig("json", "json"),
    jsonConfig("jsonc", "jsonc"),
    { files: ["./package.json"], plugins: { "package-json": packageJson }, extends: [packageJsonConfigs.recommended] },
    typedConfig(["src/**/*.ts"], typeScriptConfigs, { regexp, unicorn, promise, security }),
    typedConfig(
        ["src/**/*.tsx"],
        sharedTypeScriptConfigs,
        { unicorn, promise, "react-hooks": reactHooks },
        { "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn", "no-unsanitized/method": "off", "no-unsanitized/property": "off", "max-lines-per-function": ["warn", { max: 500 }], "max-statements": ["warn", { max: 100 }] },
    ),
    ...layers.slice(0, -1).map(layerBlock),
    ...fileOverrides,
    prettierConfig,
])
