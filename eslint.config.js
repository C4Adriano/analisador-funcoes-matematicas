import js from "@eslint/js"
import json from "@eslint/json"
import noUnsanitized from "eslint-plugin-no-unsanitized"
import promise from "eslint-plugin-promise"
import reactHooks from "eslint-plugin-react-hooks"
import { configs as sonarjsConfigs, rules as sonarjsRules } from "eslint-plugin-sonarjs"
import { defineConfig } from "eslint/config"
import tseslint from "typescript-eslint"

const layers = ["Base", "Lang", "Math", "Data", "UI", "Core"]
const ioFile = "src/UI/io.ts"

function enableAllRules(namespace, rules) {
    return Object.fromEntries(Object.keys(rules).map(ruleName => [`${namespace}/${ruleName}`, "error"]))
}

const commonRules = {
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
}

const disabledRules = Object.fromEntries(
    [
        "@typescript-eslint/class-methods-use-this",
        "@typescript-eslint/no-magic-numbers",
        "@typescript-eslint/no-non-null-assertion",
        "@typescript-eslint/no-unsafe-type-assertion",
        "@typescript-eslint/prefer-readonly-parameter-types",
        "@typescript-eslint/promise-function-async",
        "camelcase",
        "curly",
        "id-length",
        "no-await-in-loop",
        "no-continue",
        "no-eq-null",
        "no-nested-ternary",
        "no-param-reassign",
        "no-plusplus",
        "no-ternary",
        "no-undefined",
        "no-unsanitized/property",
        "no-void",
        "prefer-named-capture-group",
        "promise/avoid-new",
        "promise/no-native",
        "react-hooks/todo",
        "regexp/prefer-named-capture-group",
        "require-atomic-updates",
        "sonarjs/aws-restricted-ip-admin-access",
        "sonarjs/cyclomatic-complexity",
        "sonarjs/deprecation",
        "sonarjs/different-types-comparison",
        "sonarjs/elseif-without-else",
        "sonarjs/expression-complexity",
        "sonarjs/file-header",
        "sonarjs/max-lines-per-function",
        "sonarjs/max-union-size",
        "sonarjs/nested-control-flow",
        "sonarjs/no-duplicate-string",
        "sonarjs/no-nested-conditional",
        "sonarjs/no-nested-incdec",
        "sonarjs/no-nested-template-literals",
        "sonarjs/no-reference-error",
        "sonarjs/no-skipped-tests",
        "sonarjs/redundant-type-aliases",
        "sonarjs/shorthand-property-grouping",
        "sonarjs/too-many-break-or-continue-in-loop",
        "sonarjs/variable-name",
        "sonarjs/void-use",
        "sort-keys",
        "sort-vars",
    ].map(ruleName => [ruleName, "off"]),
)

const everyJsonRule = enableAllRules("json", json.rules)
const everyTypeScriptPluginRule = { ...enableAllRules("no-unsanitized", noUnsanitized.rules), ...enableAllRules("promise", promise.rules), ...enableAllRules("sonarjs", sonarjsRules) }
const everyTsxPluginRule = { ...everyTypeScriptPluginRule, ...enableAllRules("react-hooks", reactHooks.rules) }

function layerBlock(layer, index) {
    const forbiddenLayers = layers.slice(index + 1)

    return { files: [`src/${layer}/**/*.ts`], rules: { "@typescript-eslint/no-restricted-imports": ["warn", { patterns: forbiddenLayers.map(name => ({ group: [`**/${name}/**`], message: `${layer} must not import from ${name} (layer order: ${layers.join(" > ")}).` })) }] } }
}

export default defineConfig([
    {
        ignores: [
            "**/node_modules/**",
            "**/dist/**",
            "**/.VSCodeCounter/**",
            "**/.vscode/**",
            "**/.ruff_cache/**",
            "**/__pycache__/**",
            "**/.eslintcache*",
            "**/*.py[cod]",
            "**/*.tsbuildinfo",
            "**/package-lock.json",
            "**/database.types.ts",
            "**/i18n.lock.json",
            "**/TODO.md",
            "**/pessoal/**",
            "**/supabase/.temp/**",
        ],
    },
    { files: ["**/*.json"], ignores: ["**/schemas/**"], language: "json/json", extends: [json.configs.recommended], rules: { ...everyJsonRule, "json/top-level-interop": "error" } },
    { files: ["**/*.jsonc"], language: "json/jsonc", extends: [json.configs.recommended], rules: everyJsonRule },
    {
        files: ["src/**/*.ts"],
        languageOptions: { parserOptions: { projectService: true } },
        extends: [js.configs.all, ...tseslint.configs.all, promise.configs["flat/recommended"], sonarjsConfigs.recommended, noUnsanitized.configs.recommended],
        rules: { ...everyTypeScriptPluginRule, ...commonRules, ...disabledRules },
    },
    {
        files: ["src/**/*.tsx"],
        languageOptions: { parserOptions: { projectService: true } },
        extends: [js.configs.all, ...tseslint.configs.all, promise.configs["flat/recommended"], sonarjsConfigs.recommended, noUnsanitized.configs.recommended, reactHooks.configs.flat.recommended],
        rules: { ...everyTsxPluginRule, ...commonRules, ...disabledRules, "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn", "max-lines-per-function": ["warn", { max: 500 }], "max-statements": ["warn", { max: 100 }] },
    },
    ...layers.slice(0, -1).map(layerBlock),
    { files: [ioFile], rules: { "no-unsanitized/method": ["error", { escape: { methods: ["DOMPurify.sanitize"] } }], "no-unsanitized/property": ["error", { escape: { methods: ["DOMPurify.sanitize"] } }] } },
    { files: ["src/UI/guard.ts"], rules: { "no-console": "off" } },
])
