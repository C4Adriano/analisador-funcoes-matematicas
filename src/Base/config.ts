// eslint-disable-next-line @typescript-eslint/no-restricted-imports
import { readRow, removeRow, writeRow } from "../Data/profile.js"
import { isText } from "./checks.js"
import { emitChange } from "./events.js"
import { PLACES, PRECISIONS } from "./quantity.js"

export type ConfigType = { [K in keyof ConfigStore as ConfigStore[K] extends (...parameters: never[]) => unknown ? never : K]: ConfigStore[K] }
export type ConfigKey = keyof ConfigType

const TOGGLE_KEYS = ["exitConfirm", "implicitMulti", "inputConfirm", "showAccents", "showErrors", "showExplanations", "showUnicode", "showWelcome"] as const satisfies readonly ConfigKey[],
    TOGGLE = new Set(["on", "off"]),
    PLACE_SET: ReadonlySet<unknown> = new Set(PLACES),
    PRECISION_SET: ReadonlySet<unknown> = new Set(PRECISIONS),
    VALID_VALUES: Partial<Record<ConfigKey, ReadonlySet<unknown>>> = {
        ...Object.fromEntries(TOGGLE_KEYS.map(key => [key, TOGGLE])),
        angleUnit: new Set(["deg", "rad"]),
        decimalPlaces: PLACE_SET,
        decimalSeparator: new Set(["comma", "dot"]),
        divPrecision: PRECISION_SET,
        language: new Set(["pt-br", "pt-pt", "en-us", "en-gb", "es-419", "es-es"]),
        logPrecision: PRECISION_SET,
        showFunction: new Set(["on", "off", "changed"]),
        showTrivialFactors: new Set(["on", "off", "zero", "one"]),
        textCase: new Set(["default", "uppercase", "capitalized", "lowercase"]),
    }

function isValidConfig(key: ConfigKey, value: unknown, fallback: unknown): boolean {
    if (typeof value !== typeof fallback) return false
    if (key !== "iterationLimit") return VALID_VALUES[key]?.has(value) ?? true

    const limit = Number(value)
    return limit >= 100 && limit <= 10_000
}

class ConfigStore {
    public angleUnit: AngleUnit = "deg"
    public decimalPlaces: Places = 6
    public decimalSeparator: DecimalSeparator = "comma"
    public divPrecision: Precision = 1e-12
    public exitConfirm: Toggle = "on"
    public implicitMulti: Toggle = "on"
    public inputConfirm: Toggle = "off"
    public iterationLimit = 1000
    public language: Language = "pt-br"
    public logPrecision: Precision = 1e-12
    public showAccents: Toggle = "on"
    public showErrors: Toggle = "on"
    public showExplanations: Toggle = "on"
    public showFunction: ShowFunction = "on"
    public showTrivialFactors: ExplicitMulti = "off"
    public showUnicode: Toggle = "on"
    public showWelcome: Toggle = "off"
    public textCase: TextCase = "default"

    public apply(values: Readonly<Record<string, unknown>>): LoadOptions {
        const defaults = new ConfigStore()
        let hasFound = false

        for (const key of Object.keys(defaults) as ConfigKey[]) {
            if (!Object.hasOwn(values, key)) continue

            hasFound = true
            const value: unknown = values[key]

            if (isValidConfig(key, value, defaults[key])) Object.assign(this, { [key]: value })
            else console.warn(`[Config] Invalid value ${JSON.stringify(value)} for "${key}"; using default ${JSON.stringify(defaults[key])}.`)
        }

        return hasFound ? "loaded" : "empty"
    }

    public async load(): Promise<LoadOptions> {
        const row: Record<string, unknown> | null = await readRow("configs")

        return row === null ? "empty" : this.apply(Object.fromEntries(Object.entries(row).map(([key, value]: [string, unknown]): [string, unknown] => [key.replaceAll(/_([a-z])/gv, (_match: string, letter: string): string => letter.toUpperCase()), value])))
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
}

export const Config = new ConfigStore(),
    DEFAULT_CONFIG: Readonly<ConfigType> = Object.freeze(new ConfigStore())

export function isConfigKey(value: unknown): value is ConfigKey {
    return isText(value) && Object.hasOwn(DEFAULT_CONFIG, value)
}
