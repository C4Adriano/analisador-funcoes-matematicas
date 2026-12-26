import { isNumber, isText } from "../Base/checks.ts"
import { Config, type ConfigKey, type ConfigType, DEFAULT_CONFIG, type DefaultConfig } from "../Base/config.ts"
import { round } from "../Base/numeric.ts"
import { tr } from "./i18n.ts"

type ReplacementPair = readonly [string, string]
type SymbolKey = Extract<KeysWithoutParameters, `symbols.${string}`>
type FormatValue<V extends string | number | boolean> = V extends true ? Translated<"writing.yes"> : V extends false ? Translated<"writing.no"> : `${V}`

const TEXT_CASE_FORMATTERS: Readonly<Partial<Record<TextCase, (text: string) => string>>> = Object.freeze({ capitalized: capitalize, lowercase, uppercase }),
    SUBSCRIPTS: Readonly<Record<string, string>> = Object.freeze({ "-": "₋", ".": "․", "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" }),
    replacementsCache = new Map<Language, readonly ReplacementPair[]>(),
    LOCALIZED_SYMBOLS: readonly (readonly [string, SymbolKey])[] = Object.freeze([
        ["-∞", "symbols.negativeInfinity"],
        ["¬", "symbols.notWord"],
        ["Δ", "symbols.delta"],
        ["α", "symbols.alpha"],
        ["β", "symbols.beta"],
        ["γ", "symbols.gamma"],
        ["ε", "symbols.epsilon"],
        ["ζ", "symbols.zeta"],
        ["η", "symbols.eta"],
        ["θ", "symbols.theta"],
        ["κ", "symbols.kappa"],
        ["λ", "symbols.lambda"],
        ["μ", "symbols.mu"],
        ["ν", "symbols.nu"],
        ["ξ", "symbols.xi"],
        ["π", "symbols.pi"],
        ["ρ", "symbols.rho"],
        ["σ", "symbols.sigma"],
        ["τ", "symbols.tau"],
        ["φ", "symbols.phi"],
        ["χ", "symbols.chi"],
        ["ψ", "symbols.psi"],
        ["ω", "symbols.omega"],
        ["ℂ", "symbols.complexes"],
        ["ℕ", "symbols.naturals"],
        ["ℚ", "symbols.rationals"],
        ["ℝ", "symbols.reals"],
        ["ℤ", "symbols.integers"],
        ["ℯ", "symbols.eNumber"],
        ["∀", "symbols.forAll"],
        ["∂", "symbols.partialDerivative"],
        ["∃!", "symbols.existsUniqueOne"],
        ["∃", "symbols.exists"],
        ["∃∞", "symbols.existsInfinite"],
        ["∄!", "symbols.notExistsUniqueOne"],
        ["∄", "symbols.notExists"],
        ["∄∞", "symbols.notExistsInfinite"],
        ["∅", "symbols.emptySet"],
        ["∇", "symbols.nabla"],
        ["∈", "symbols.belongsTo"],
        ["∉", "symbols.notBelongsTo"],
        ["∋", "symbols.containsAsElement"],
        ["∌", "symbols.notContainsAsElement"],
        ["∏", "symbols.product"],
        ["∑", "symbols.sum"],
        ["−∞", "symbols.negativeInfinity"],
        ["√", "symbols.squareRootOf"],
        ["∛", "symbols.cubeRootOf"],
        ["∜", "symbols.fourthRootOf"],
        ["∝", "symbols.proportionalTo"],
        ["∞", "symbols.infinity"],
        ["∠", "symbols.angle"],
        ["∧", "symbols.and"],
        ["∨", "symbols.or"],
        ["∩", "symbols.intersection"],
        ["∪", "symbols.union"],
        ["∫", "symbols.integral"],
        ["∬", "symbols.doubleIntegral"],
        ["∭", "symbols.tripleIntegral"],
        ["∮", "symbols.lineIntegral"],
        ["∯", "symbols.surfaceIntegral"],
        ["∰", "symbols.volumeIntegral"],
        ["∴", "symbols.therefore"],
        ["∵", "symbols.because"],
        ["∼", "symbols.similarTo"],
        ["≅", "symbols.congruentTo"],
        ["≈", "symbols.approximatelyEqualTo"],
        ["≡", "symbols.identicalTo"],
        ["⊆", "symbols.subsetOf"],
        ["⊇", "symbols.supersetOf"],
        ["⊈", "symbols.notSubsetOf"],
        ["⊉", "symbols.notSupersetOf"],
        ["⊕", "symbols.exclusiveOr"],
        ["⊗", "symbols.inclusiveOr"],
    ]),
    STATIC_REPLACEMENTS: readonly ReplacementPair[] = Object.freeze([
        ["©", "(c)"],
        ["«", "<"],
        ["±", "+/-"],
        ["²", "^2"],
        ["³", "^3"],
        ["·", "*"],
        ["»", ">"],
        ["×", "*"],
        ["÷", "/"],
        ["ƒ", "f"],
        ["ʸ", "y"],
        ["ˣ", "^x"],
        ["ᵇ", "b"],
        ["ᶜ", "c"],
        ["–", "-"],
        ["—", "-"],
        ["‘", "'"],
        ["’", "'"],
        ["“", '"'],
        ["”", '"'],
        ["•", "*"],
        ["…", "..."],
        ["⁄", "/"],
        ["⁺", "+"],
        ["⁻", "-"],
        ["⁼", "="],
        ["⁽⁽", "^(("],
        ["⁽", "^("],
        ["⁾", ")"],
        ["₁", "1"],
        ["₂", "2"],
        ["₃", "3"],
        ["₊", "+"],
        ["₋", "-"],
        ["₌", "="],
        ["₍", "_("],
        ["₎", ")"],
        ["ₐ", "_a"],
        ["ₑ", "_e"],
        ["ₒ", "_o"],
        ["ₓ", "_x"],
        ["←", "<-"],
        ["↑", "^"],
        ["→", "->"],
        ["↓", "v"],
        ["↔", "<->"],
        ["↕", "^v"],
        ["↖", "\\"],
        ["↗", "/"],
        ["↘", "\\"],
        ["↙", "/"],
        ["↳", "->"],
        ["⇐", "<="],
        ["⇑", "^^"],
        ["⇒", "=>"],
        ["⇓", "vv"],
        ["⇔", "<=>"],
        ["⇕", "^^vv"],
        ["⇖", "\\"],
        ["⇗", "//"],
        ["⇘", "\\"],
        ["⇙", "//"],
        ["−", "-"],
        ["∓", "-/+"],
        ["∖", "-"],
        ["≠", "!="],
        ["≤", "<="],
        ["≥", ">="],
        ["≪", "<<"],
        ["≫", ">>"],
    ])

function capitalize(text = ""): string {
    return lowercase(text).replaceAll(/(\p{L})([\p{L}'’]*)/gv, (_: string, first: string, rest: string): string => `${uppercase(first)}${rest}`)
}

export function formatValue(): Translated<"writing.yes">
export function formatValue<V extends string | number | boolean>(value: V): FormatValue<V>
export function formatValue(value: string | number | boolean = true): string {
    return typeof value === "boolean" ? tr(value ? "writing.yes" : "writing.no") : String(value)
}

export type ConfigItemText<M extends string, N extends ConfigKey> = N extends ConfigKey ? TranslatedWith<"writing.currentDefault", { message: M; current: FormatValue<ConfigType[N]>; default: FormatValue<DefaultConfig[N]> }> : never

export function configItem<const M extends string, const N extends ConfigKey>(message: M, name: N): ConfigItemText<M, N>
export function configItem(message: string, name: ConfigKey): string {
    return tr("writing.currentDefault", { message, current: formatValue(Config[name]), default: formatValue(DEFAULT_CONFIG[name]) })
}

export function decimal(number: string | number = 0, { type = "string", shouldRound = true, places = Config.decimalPlaces }: NumericOptions = {}): string {
    const text = String(number)

    if (type === "number") return replace(text, ",", ".")

    const value = Number(text),
        rounded: string = shouldRound && isNumber(value) ? String(round(value, places)) : text

    return Config.decimalSeparator === "comma" ? replace(rounded, ".", ",") : rounded
}

export function formatMessage(message = "", explanation = ""): string {
    let result: string = Config.showExplanations === "on" && isText(explanation) ? `${message}<br><br>${explanation}` : message

    if (Config.implicitMulti === "on") result = replace(result, " · ", "")
    if (Config.showUnicode === "off") result = noUnicode(result)
    if (Config.showAccents === "off") result = noAccents(result)

    return TEXT_CASE_FORMATTERS[Config.textCase]?.(result) ?? result
}

export function lowercase(): ""
export function lowercase<S extends string>(text: S): Lowercase<S>
export function lowercase(text = ""): string {
    return text.toLowerCase().replaceAll("δ", "Δ")
}

export function noAccents(text = ""): string {
    return text
        .normalize("NFD")
        .replaceAll(/(?<=\p{L})\p{M}+/gv, "")
        .normalize("NFC")
}

function noUnicode(text = ""): string {
    const cached: readonly ReplacementPair[] | undefined = replacementsCache.get(Config.language),
        replacements: readonly ReplacementPair[] = cached ?? [...LOCALIZED_SYMBOLS.map(([symbol, key]: readonly [string, SymbolKey]): ReplacementPair => [symbol, tr(key)]), ...STATIC_REPLACEMENTS]

    if (cached == null) replacementsCache.set(Config.language, replacements)

    return replaceGroup(text, replacements)
}

function replace(text: string, from: string, to: string): string {
    return text.replaceAll(from, () => to)
}

function replaceGroup(text: string, list: readonly ReplacementPair[]): string {
    return list.reduce((total: string, [from, to]: ReplacementPair): string => replace(total, from, to), text)
}

export function subscript(value: string | number = ""): string {
    return Config.showUnicode === "on" ? String(value).replaceAll(/[\-.\d]/gv, (char: string): string => SUBSCRIPTS[char] ?? char) : `_${value}`
}

export function uppercase(): ""
export function uppercase<S extends string>(text: S): Uppercase<S>
export function uppercase(text = ""): string {
    return text.toUpperCase().replaceAll(/[ƑΠ]/gv, (char: string): string => char.toLowerCase())
}
