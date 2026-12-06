// eslint-disable-next-line @typescript-eslint/no-restricted-imports
import { readRow, removeRow, writeRow } from "../Data/profile.js"
import { isText } from "./checks.js"
import { emitChange } from "./events.js"
import { PLACES, PRECISIONS } from "./quantity.js"

export type ConfigType = { [K in keyof ConfigStore as ConfigStore[K] extends (...parameters: never[]) => unknown ? never : K]: ConfigStore[K] }
export type ConfigKey = keyof ConfigType
type EverySet = string | number | typeof PRECISIONS | typeof PLACES

const TOGGLE_KEYS = ["exitConfirm", "implicitMulti", "inputConfirm", "showAccents", "showErrors", "showExplanations", "showUnicode", "showWelcome"] as const satisfies readonly ConfigKey[],
    TOGGLE_SET = new Set<Toggle>(["on", "off"]),
    PLACE_SET: ReadonlySet<(typeof PLACES)[number]> = new Set<(typeof PLACES)[number]>(PLACES),
    PRECISION_SET: ReadonlySet<(typeof PRECISIONS)[number]> = new Set<(typeof PRECISIONS)[number]>(PRECISIONS),
    VALID_VALUES: Partial<Record<ConfigKey, ReadonlySet<EverySet>>> = {
        ...Object.fromEntries(TOGGLE_KEYS.map(key => [key, TOGGLE_SET])),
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

function isValidConfig(key: ConfigKey, value: EverySet, fallback: EverySet): boolean {
    return typeof value === typeof fallback ? (key === "iterationLimit" ? Number(value) >= 100 && Number(value) <= 10_000 : (VALID_VALUES[key]?.has(value) ?? true)) : false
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

    public async load(): Promise<LoadOptions> {
        const row: Record<string, unknown> | null = await readRow("configs")

        return row == null ? "empty" : this.#apply(Object.fromEntries(Object.entries(row).map(([key, value]: [string, unknown]): [string, unknown] => [key.replaceAll(/_([a-z])/gv, (_match: string, letter: string): string => letter.toUpperCase()), value])))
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
            const value: unknown = values[key]

            isValidConfig(key, value as EverySet, defaults[key]) ? Object.assign(this, { [key]: value }) : console.warn(`[Config] Invalid value “${JSON.stringify(value)}” for “${key}”; using default ${JSON.stringify(defaults[key])}.`)
        }

        return hasFound ? "loaded" : "empty"
    }
}

export const Config = new ConfigStore(),
    DEFAULT_CONFIG: Readonly<ConfigType> = Object.freeze(new ConfigStore())

export function isConfigKey(value: unknown): value is ConfigKey {
    return isText(value) && Object.hasOwn(DEFAULT_CONFIG, value)
}
