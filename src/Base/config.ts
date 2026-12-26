// eslint-disable-next-line @typescript-eslint/no-restricted-imports
import { readRow, removeRow, writeRow } from "../Data/profile.ts"
import { isInInterval, isText } from "./checks.ts"
import { emitChange } from "./events.ts"
import { PLACES, PRECISIONS } from "./quantity.ts"

export type ConfigType = { [K in keyof ConfigStore as ConfigStore[K] extends (...parameters: never[]) => unknown ? never : K]: ConfigStore[K] }
export type ConfigKey = keyof ConfigType
type EverySet = string | number | typeof PRECISIONS | typeof PLACES

export const LANGUAGES = ["pt-br", "pt-pt", "en-us", "en-gb", "es-419", "es-es"] as const satisfies readonly Language[]

export const CONFIG_DEFAULTS = {
    angleUnit: "deg",
    decimalPlaces: 6,
    decimalSeparator: "comma",
    divPrecision: 1e-12,
    exitConfirm: "on",
    implicitMulti: "on",
    inputConfirm: "off",
    iterationLimit: 1000,
    language: "pt-br",
    logPrecision: 1e-12,
    showAccents: "on",
    showErrors: "on",
    showExplanations: "on",
    showFunction: "on",
    showTrivialFactors: "off",
    showUnicode: "on",
    showWelcome: "off",
    textCase: "default",
} as const satisfies ConfigType

export type DefaultConfig = typeof CONFIG_DEFAULTS

const TOGGLE_KEYS = ["exitConfirm", "implicitMulti", "inputConfirm", "showAccents", "showErrors", "showExplanations", "showUnicode", "showWelcome"] as const satisfies readonly ConfigKey[],
    TOGGLE_SET = new Set<Toggle>(["on", "off"]),
    PLACE_SET = new Set(PLACES),
    PRECISION_SET = new Set(PRECISIONS),
    VALID_VALUES: Partial<Record<ConfigKey, ReadonlySet<EverySet>>> = {
        ...Object.fromEntries(TOGGLE_KEYS.map(key => [key, TOGGLE_SET])),
        angleUnit: new Set(["deg", "rad"]),
        decimalPlaces: PLACE_SET,
        decimalSeparator: new Set(["comma", "dot"]),
        divPrecision: PRECISION_SET,
        language: new Set(LANGUAGES),
        logPrecision: PRECISION_SET,
        showFunction: new Set(["on", "off", "changed"]),
        showTrivialFactors: new Set(["on", "off", "zero", "one"]),
        textCase: new Set(["default", "uppercase", "capitalized", "lowercase"]),
    }

type NumericKey = "decimalPlaces" | "divPrecision" | "logPrecision"
type TextKey = Exclude<ConfigKey, NumericKey | "iterationLimit">
type ToggleKey = (typeof TOGGLE_KEYS)[number]

function isValidConfig(key: ConfigKey, value: string, fallback: number): false
function isValidConfig(key: ConfigKey, value: number, fallback: string): false
function isValidConfig(key: "iterationLimit" | NumericKey, value: string, fallback: string): false
function isValidConfig(key: TextKey, value: number, fallback: number): false
function isValidConfig(key: ToggleKey, value: Toggle, fallback: string): true
function isValidConfig(key: "angleUnit", value: AngleUnit, fallback: string): true
function isValidConfig(key: "decimalSeparator", value: DecimalSeparator, fallback: string): true
function isValidConfig(key: "language", value: Language, fallback: string): true
function isValidConfig(key: "showFunction", value: ShowFunction, fallback: string): true
function isValidConfig(key: "showTrivialFactors", value: ExplicitMulti, fallback: string): true
function isValidConfig(key: "textCase", value: TextCase, fallback: string): true
function isValidConfig(key: "decimalPlaces", value: Places, fallback: number): true
function isValidConfig(key: "divPrecision" | "logPrecision", value: Precision, fallback: number): true
function isValidConfig(key: ConfigKey, value: EverySet, fallback: EverySet): boolean
function isValidConfig(key: ConfigKey, value: EverySet, fallback: EverySet): boolean {
    if (typeof value !== typeof fallback) return false
    if (key === "iterationLimit") return Number.isInteger(value) && isInInterval(Number(value), [100, 10_000])
    return VALID_VALUES[key]?.has(value) ?? true
}

class ConfigStore {
    public angleUnit: AngleUnit = CONFIG_DEFAULTS.angleUnit
    public decimalPlaces: Places = CONFIG_DEFAULTS.decimalPlaces
    public decimalSeparator: DecimalSeparator = CONFIG_DEFAULTS.decimalSeparator
    public divPrecision: Precision = CONFIG_DEFAULTS.divPrecision
    public exitConfirm: Toggle = CONFIG_DEFAULTS.exitConfirm
    public implicitMulti: Toggle = CONFIG_DEFAULTS.implicitMulti
    public inputConfirm: Toggle = CONFIG_DEFAULTS.inputConfirm
    public iterationLimit: number = CONFIG_DEFAULTS.iterationLimit
    public language: Language = CONFIG_DEFAULTS.language
    public logPrecision: Precision = CONFIG_DEFAULTS.logPrecision
    public showAccents: Toggle = CONFIG_DEFAULTS.showAccents
    public showErrors: Toggle = CONFIG_DEFAULTS.showErrors
    public showExplanations: Toggle = CONFIG_DEFAULTS.showExplanations
    public showFunction: ShowFunction = CONFIG_DEFAULTS.showFunction
    public showTrivialFactors: ExplicitMulti = CONFIG_DEFAULTS.showTrivialFactors
    public showUnicode: Toggle = CONFIG_DEFAULTS.showUnicode
    public showWelcome: Toggle = CONFIG_DEFAULTS.showWelcome
    public textCase: TextCase = CONFIG_DEFAULTS.textCase

    public async load(): Promise<LoadOptions> {
        const row = await readRow("configs")

        if (row == null) return "empty"

        const result = this.#apply(Object.fromEntries(Object.entries(row).map(([key, value]: [string, unknown]): [string, unknown] => [key.replaceAll(/_([a-z])/gv, (_match: string, letter: string): string => letter.toUpperCase()), value])))

        emitChange()

        return result
    }

    public async save(): Promise<void> {
        emitChange()

        await writeRow("configs", Object.fromEntries(Object.entries(this).map(([key, value]: [string, unknown]): [string, unknown] => [key.replaceAll(/[A-Z]/gv, (letter: string): string => `_${letter.toLowerCase()}`), value])))
    }

    public async reset(): Promise<void> {
        Object.assign(this, new ConfigStore())
        emitChange()

        await removeRow("configs")
    }

    #apply(values: Readonly<Record<string, unknown>>): LoadOptions {
        const defaults = new ConfigStore()
        let hasFound = false

        for (const key of Object.keys(defaults) as ConfigKey[]) {
            if (!Object.hasOwn(values, key)) continue

            hasFound = true
            const value = values[key]

            isValidConfig(key, value as EverySet, defaults[key]) ? Object.assign(this, { [key]: value }) : console.warn(`[Config] Invalid value “${JSON.stringify(value)}” for “${key}”; using default ${JSON.stringify(defaults[key])}.`)
        }

        return hasFound ? "loaded" : "empty"
    }
}

export const Config = new ConfigStore(),
    DEFAULT_CONFIG: Readonly<ConfigType> = Object.freeze(new ConfigStore())

export function isConfigKey(value: ConfigKey): true
export function isConfigKey(value: unknown): value is ConfigKey
export function isConfigKey(value: unknown): value is ConfigKey {
    return isText(value) && Object.hasOwn(DEFAULT_CONFIG, value)
}
