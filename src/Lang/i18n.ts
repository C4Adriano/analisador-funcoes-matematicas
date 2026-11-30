import { isText } from "../Base/checks.js"
import { Config } from "../Base/config.js"

import enGB from "./i18n/en-GB.json" with { type: "json" }
import enUS from "./i18n/en-US.json" with { type: "json" }
import es419 from "./i18n/es-419.json" with { type: "json" }
import esES from "./i18n/es-ES.json" with { type: "json" }
import ptBR from "./i18n/pt-BR.json" with { type: "json" }
import ptPT from "./i18n/pt-PT.json" with { type: "json" }

const dictionaries = Object.freeze({ "pt-br": ptBR, "pt-pt": ptPT, "en-us": enUS, "en-gb": enGB, "es-419": es419, "es-es": esES }) satisfies Record<Language, typeof ptBR>,
    COMMA_DECIMAL_LANGUAGES = new Set<Language>(["pt-br", "pt-pt", "es-419", "es-es"])

export async function changeLanguage(language: Language = "pt-br"): Promise<"same" | "changed"> {
    if (Config.language === language) return "same"

    const shouldUseComma = COMMA_DECIMAL_LANGUAGES.has(language)
    Config.decimalSeparator = shouldUseComma ? "comma" : "dot"
    Config.showAccents = shouldUseComma ? "on" : "off"

    Config.language = language
    await Config.save()
    return "changed"
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

function escapeHtml(value: string): string {
    // eslint-disable-next-line sonarjs/single-character-alternation
    return value.replaceAll(/&|<|>|"|'/gv, (char: string): string => ESCAPES[char] ?? char)
}

const trCache = new Map<string, string>()

export function tr(...parameters: TranslationParameters): string
export function tr(key: TranslationKey): string
export function tr(key: TranslationKey, parameters?: Record<string, string | number>): string {
    const cacheKey = `${Config.language}:${key}`
    let raw = trCache.get(cacheKey)

    if (raw == null) {
        const resolved = (key as string).split(".").reduce<unknown>((object, part) => (typeof object !== "object" || object == null ? null : (object as Record<string, unknown>)[part]), dictionaries[Config.language])
        if (!isText(resolved)) return key
        trCache.set(cacheKey, resolved)
        raw = resolved
    }

    return parameters ? raw.replaceAll(/\{(\w+)\}/gv, (match: string, name: string): string => (Object.hasOwn(parameters, name) ? escapeHtml(String(parameters[name])) : match)) : raw
}
