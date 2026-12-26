// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./eslint.config.d.ts" />

import js from "@eslint/js"
import json from "@eslint/json"
import type { Linter } from "eslint"
import noUnsanitized from "eslint-plugin-no-unsanitized"
import promise from "eslint-plugin-promise"
import reactHooks from "eslint-plugin-react-hooks"
import { configs as sonarjsConfigs, rules as sonarjsRules } from "eslint-plugin-sonarjs"
import { defineConfig, globalIgnores } from "eslint/config"
import tseslint from "typescript-eslint"

const layers = ["Base", "Lang", "Math", "Data", "UI", "Core"],
    ioFile = "src/UI/io.ts",
    projectService = { allowDefaultProject: ["eslint.config.ts", "scripts/bump-version.ts"], defaultProject: "tsconfig.json" }

function enableAllRules(namespace: string, rules: object): Record<string, "error"> {
    return Object.fromEntries(Object.keys(rules).map(ruleName => [`${namespace}/${ruleName}`, "error"]))
}

const commonRules: Linter.RulesRecord = {
        "@typescript-eslint/max-params": ["error", { max: 5 }],
        "@typescript-eslint/naming-convention": [
            "error",
            { selector: "default", format: ["camelCase", "PascalCase"], leadingUnderscore: "allow", trailingUnderscore: "forbid" },
            { selector: "default", format: null, filter: { regex: "^_+$|[^\\x00-\\x7F]", match: true } },
            { selector: "enumMember", format: ["PascalCase"] },
            { selector: "import", format: ["camelCase", "PascalCase"] },
            { selector: "typeLike", format: ["PascalCase"] },
            { selector: "variable", modifiers: ["const"], format: ["camelCase", "UPPER_CASE", "PascalCase"], leadingUnderscore: "allow", trailingUnderscore: "forbid" },
            { selector: "variable", modifiers: ["const"], format: null, filter: { regex: "[^\\x00-\\x7F]", match: true } },
            { selector: ["objectLiteralProperty", "objectLiteralMethod"], format: null },
        ],
        "@typescript-eslint/no-unused-expressions": ["error", { allowShortCircuit: true, allowTernary: true, enforceForJSX: true }],
        "@typescript-eslint/no-unused-vars": [
            "error",
            { args: "all", argsIgnorePattern: "^_", caughtErrors: "all", caughtErrorsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_", ignoreClassWithStaticInitBlock: false, ignoreRestSiblings: true, reportUsedIgnorePattern: true, vars: "all", varsIgnorePattern: "^_" },
        ],
        "@typescript-eslint/no-use-before-define": ["error", { classes: true, enums: false, functions: false, ignoreTypeReferences: true, typedefs: false, variables: true }],
        complexity: ["error", { max: 30, variant: "classic" }],
        eqeqeq: ["error", "smart"],
        "func-style": ["error", "declaration", { allowArrowFunctions: false }],
        "max-depth": ["error", { max: 5 }],
        "max-lines": ["error", { max: 500, skipBlankLines: true, skipComments: true }],
        "max-lines-per-function": ["error", { max: 300, skipBlankLines: true, skipComments: true, IIFEs: true }],
        "max-statements": ["error", 50],
        "no-console": ["warn", { allow: ["warn", "error", "info"] }],
        "one-var": ["warn", { const: "consecutive", let: "consecutive", var: "never", separateRequires: true }],
        "sonarjs/cognitive-complexity": ["error", 30],
        "sort-imports": ["warn", { ignoreCase: true, ignoreDeclarationSort: true, ignoreMemberSort: false, memberSyntaxSortOrder: ["none", "all", "multiple", "single"] }],
    },
    disabledRules: Record<string, "off"> = Object.fromEntries(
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
            "sonarjs/no-empty-test-file",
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
    ),
    everyJsonRule = enableAllRules("json", json.rules),
    everyTypeScriptPluginRule = { ...enableAllRules("no-unsanitized", noUnsanitized.rules), ...enableAllRules("promise", promise.rules), ...enableAllRules("sonarjs", sonarjsRules) },
    everyTsxPluginRule = { ...everyTypeScriptPluginRule, ...enableAllRules("react-hooks", reactHooks.rules) }

function layerBlock(layer: string, index: number): Linter.Config {
    const forbiddenLayers = layers.slice(index + 1)

    return { files: [`src/${layer}/**/*.ts`], rules: { "@typescript-eslint/no-restricted-imports": ["warn", { patterns: forbiddenLayers.map(name => ({ group: [`**/${name}/**`], message: `${layer} must not import from ${name} (layer order: ${layers.join(" > ")}).` })) }] } }
}

export default defineConfig([
    globalIgnores([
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
        "**/*.d.ts",
    ]),
    { files: ["**/*.json"], ignores: ["**/schemas/**"], language: "json/json", extends: [json.configs.recommended], rules: { ...everyJsonRule, "json/top-level-interop": "error" } },
    { files: ["**/*.jsonc"], language: "json/jsonc", extends: [json.configs.recommended], rules: everyJsonRule },
    {
        files: ["**/*.ts"],
        languageOptions: { parserOptions: { projectService } },
        extends: [js.configs.all, ...tseslint.configs.all, promise.configs["flat/recommended"], sonarjsConfigs.recommended, noUnsanitized.configs.recommended],
        rules: { ...everyTypeScriptPluginRule, ...commonRules, ...disabledRules },
    },
    {
        files: ["**/*.tsx"],
        languageOptions: { parserOptions: { projectService } },
        extends: [js.configs.all, ...tseslint.configs.all, promise.configs["flat/recommended"], sonarjsConfigs.recommended, noUnsanitized.configs.recommended, reactHooks.configs.flat.recommended],
        rules: { ...everyTsxPluginRule, ...commonRules, ...disabledRules, "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn" },
    },
    ...layers.slice(0, -1).map(layerBlock),
    { files: [ioFile], rules: { "no-unsanitized/method": ["error", { escape: { methods: ["DOMPurify.sanitize"] } }], "no-unsanitized/property": ["error", { escape: { methods: ["DOMPurify.sanitize"] } }] } },
    { files: ["src/UI/guard.ts"], rules: { "no-console": "off" } },
])
