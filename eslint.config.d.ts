declare module "eslint-plugin-no-unsanitized" {
    const plugin: { configs: { recommended: import("eslint").Linter.Config }; rules: Record<string, unknown> }

    export default plugin
}

declare module "eslint-plugin-promise" {
    const plugin: { configs: { "flat/recommended": import("eslint").Linter.Config }; rules: Record<string, unknown> }

    export default plugin
}
