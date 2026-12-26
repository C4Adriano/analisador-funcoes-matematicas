import { isText } from "../Base/checks.ts"
import { Config, type ConfigKey, type ConfigType, isConfigKey } from "../Base/config.ts"
import { tr } from "../Lang/i18n.ts"
import { configItem, type ConfigItemText, lowercase, noAccents } from "../Lang/writing.ts"
import { banner } from "./banner.ts"
import { confirmLanguageChange, isActionConfirmed, notify } from "./display.ts"
import { range } from "./ui.ts"

type ShortCommands = Extract<KeysWithoutParameters, `commands.short${string}`>
type LongCommands = Extract<KeysWithoutParameters, `commands.long${string}`>
type SearchMenuText =
    `=== ${TranslatedWith<"commands.search", { term: string }>} ===<br>${TranslatedWith<"commands.resultsSearch", { len: number; page: number; total: number }>}<br>${string}<hr>8 = ${Translated<"commands.previous">} | 9 = ${Translated<"commands.next">} | 0 = ${Translated<"commands.back">}`
type HelpMenuText = `=== ${Translated<"commands.help">} ===<br>${TranslatedWith<"commands.page", { page: number; total: number }>}${string}<hr>8 = ${Translated<"commands.previous">} | 9 = ${Translated<"commands.next">} | 0 = ${Translated<"commands.back">}`
type CommandKey<T extends string> = T extends `commands.short${infer Name}` ? Uncapitalize<Name> : never
type CommandAction = (argument: boolean | null, parts: [cmd: string, raw: string]) => CommandNames | Promise<CommandNames | null> | Promise<void>
interface CommandEntry<K extends string> {
    short: Extract<ShortCommands, `commands.short${Capitalize<K>}`>
    long: Extract<LongCommands, `commands.long${Capitalize<K>}`>
    variations: string[]
    action: CommandAction
}

const ANGLE_ALIASES: Record<AngleUnit, string[]> = { deg: ["deg", "graus", "grados"], rad: ["rad", "radianos", "radianes", "radians"] },
    SEPARATOR_ALIASES: Record<DecimalSeparator, string[]> = { comma: ["comma", "virgula", "coma"], dot: ["dot", "ponto", "punto"] },
    FUNCTION_ALIASES: Record<Exclude<ShowFunction, Toggle>, string[]> = { changed: ["changed", "alterada", "cambiada"] },
    LANGUAGE_ALIASES: Record<Language, string[]> = { "pt-br": ["pt-br", "br", "brasil"], "pt-pt": ["pt-pt", "pt", "portugal"], "en-us": ["en-us", "en", "usa"], "en-gb": ["en-gb", "gb", "uk"], "es-419": ["es-419", "es", "latam"], "es-es": ["es-es", "espana"] },
    TEXT_CASE_ALIASES: Record<TextCase, string[]> = { capitalized: ["capitalized", "capitalizado", "cap"], uppercase: ["uppercase", "maiuscula", "mayuscula", "upper"], lowercase: ["lowercase", "minuscula", "lower"], default: ["default", "padrao", "predeterminado", "normal"] }

function everyAlias(table: Record<string, string[]>): string[] {
    return Object.values(table).flat()
}

function matchAlias<K extends string>(table: Record<K, string[]>, target: string): K | null {
    const [match = null] = (Object.entries(table) as [K, string[]][]).find(([, aliases]) => aliases.includes(target)) ?? []

    return match
}

const CMDS: { [K in CommandKey<ShortCommands>]: CommandEntry<K> } = {
    about: { short: "commands.shortAbout", long: "commands.longAbout", variations: ["sobre", "acerca", "info"], action: async () => notify(banner("about", "<br>")) },
    accents: { short: "commands.shortAccents", long: "commands.longAccents", variations: ["acentos", "tildes"], action: async argument => change("showAccents", toggle(argument, "showAccents")) },
    change: { short: "commands.shortChange", long: "commands.longChange", variations: ["alterar", "cambiar", "edit"], action: (): "change" => "change" },
    confirm: { short: "commands.shortConfirm", long: "commands.longConfirm", variations: ["confirmar"], action: async argument => change("inputConfirm", toggle(argument, "inputConfirm")) },
    confirmExit: { short: "commands.shortConfirmExit", long: "commands.longConfirmExit", variations: ["confirmexit", "confirmarsaida", "confirmarsalida"], action: async argument => change("exitConfirm", toggle(argument, "exitConfirm")) },
    debug: { short: "commands.shortDebug", long: "commands.longDebug", variations: ["depurar", "dbg"], action: async (): Promise<void> => notify("Debug unavailable.", { type: "console" }) },
    errors: { short: "commands.shortErrors", long: "commands.longErrors", variations: ["erros", "errores", "err"], action: async argument => change("showErrors", toggle(argument, "showErrors")) },
    exit: { short: "commands.shortExit", long: "commands.longExit", variations: ["sair", "salir", "quit", "q"], action: (): "exit" => "exit" },
    explain: { short: "commands.shortExplain", long: "commands.longExplain", variations: ["explicar", "exp"], action: async argument => change("showExplanations", toggle(argument, "showExplanations")) },
    function: {
        short: "commands.shortFunction",
        long: "commands.longFunction",
        variations: ["funcao", "funcion", "fn", ...everyAlias(FUNCTION_ALIASES)],
        action: async (argument, [command, raw]) => change("showFunction", matchAlias(FUNCTION_ALIASES, isText(raw) ? raw : command) ?? toggle(argument, "showFunction")),
    },
    help: { short: "commands.shortHelp", long: "commands.longHelp", variations: ["ajuda", "ayuda", "h", "?"], action: async (_, [, raw]) => help(raw) },
    history: { short: "commands.shortHistory", long: "commands.longHistory", variations: ["historico", "historial", "hist"], action: (): "history" => "history" },
    multiples: { short: "commands.shortMultiples", long: "commands.longMultiples", variations: ["multiplos", "multi"], action: async argument => change("implicitMulti", toggle(argument, "implicitMulti")) },
    review: { short: "commands.shortReview", long: "commands.longReview", variations: ["rever", "revisar", "ver"], action: (): "review" => "review" },
    separator: {
        short: "commands.shortSeparator",
        long: "commands.longSeparator",
        variations: ["separador", "sep", ...everyAlias(SEPARATOR_ALIASES)],
        action: async (argument, [command, raw]) => change("decimalSeparator", matchAlias(SEPARATOR_ALIASES, isText(raw) ? raw : command) ?? toggle(argument, "decimalSeparator", ["comma", "dot"])),
    },
    shortcuts: { short: "commands.shortShortcuts", long: "commands.longShortcuts", variations: ["atalhos", "atajos", "sc"], action: async (_, [, raw]) => shortcuts(raw) },
    start: { short: "commands.shortStart", long: "commands.longStart", variations: ["inicio", "menu"], action: (): "start" => "start" },
    unicode: { short: "commands.shortUnicode", long: "commands.longUnicode", variations: ["uni"], action: async argument => change("showUnicode", toggle(argument, "showUnicode")) },
    version: { short: "commands.shortVersion", long: "commands.longVersion", variations: ["versao", "v"], action: async () => notify(banner("version", "<br>")) },
    config: {
        short: "commands.shortConfig",
        long: "commands.longConfig",
        variations: ["configuracao", "configuracion", "cfg"],
        action: async (argument, [, raw]): Promise<"config" | null> => {
            if (!isText(raw)) return "config"
            isConfigKey(raw) ? await change(raw, toggle(argument, raw)) : await notify(tr("commands.invalidSetting"), { explanation: tr("commands.invalidSettingExp", { setting: raw }), type: "error" })
            return null
        },
    },
    degrees: {
        short: "commands.shortDegrees",
        long: "commands.longDegrees",
        variations: everyAlias(ANGLE_ALIASES),
        action: async (_, [command, raw]): Promise<void> => {
            if (isText(raw)) {
                const match = matchAlias(ANGLE_ALIASES, raw)

                return match == null ? notify(tr("commands.invalidSetting"), { explanation: tr("commands.invalidSettingExp", { setting: raw }), type: "error" }) : change("angleUnit", match)
            }

            return change("angleUnit", matchAlias(ANGLE_ALIASES, command) ?? (Config.angleUnit === "deg" ? "rad" : "deg"))
        },
    },
    language: {
        short: "commands.shortLanguage",
        long: "commands.longLanguage",
        variations: ["lingua", "idioma", "lang", ...everyAlias(LANGUAGE_ALIASES)],
        action: async (_, [command, raw]): Promise<void> => {
            const target = isText(raw) ? raw : command,
                match = matchAlias(LANGUAGE_ALIASES, target)

            if (match != null) return (await confirmLanguageChange(match)) === "same" ? notify(tr("commands.languageAlready"), { type: "warning" }) : undefined

            return isText(raw) ? notify(tr("commands.invalidLanguage"), { explanation: tr("commands.noteInvalidLanguage", { language: target }), type: "error" }) : undefined
        },
    },
    reset: {
        short: "commands.shortReset",
        long: "commands.longReset",
        variations: ["resetar", "restablecer", "restore"],
        action: async (): Promise<void> => {
            await Config.reset()
            await notify(tr("commands.resetConfirm"), { type: "warning" })
        },
    },
    search: {
        short: "commands.shortSearch",
        long: "commands.longSearch",
        variations: ["pesquisar", "buscar", "find", "s"],
        action: async (_, [, raw]): Promise<void> => {
            if (!isText(raw)) {
                await notify(tr("commands.emptySearch"), { explanation: tr("commands.usageSearch"), type: "error" })
                return
            }

            const term = noAccents(lowercase(raw)),
                results = commandIds().filter(id => {
                    const command = CMDS[id]
                    return [id, tr(command.short), tr(command.long), ...command.variations].some(candidate => noAccents(lowercase(candidate)).includes(term))
                })

            if (results.length === 0) {
                await notify(tr("commands.noCommand", { term }), { type: "warning" })
                return
            }

            const total = Math.ceil(results.length / 5)
            let page = 1,
                answer: number | CommandNames

            function buildMenuText(): SearchMenuText {
                return `=== ${tr("commands.search", { term })} ===<br>${tr("commands.resultsSearch", { len: results.length, page, total })}<br>${results
                    .slice((page - 1) * 5, Math.min(page * 5, results.length))
                    .map(name => `<br>/${name} — ${tr(CMDS[name].short)}`)
                    .join("")}<hr>8 = ${tr("commands.previous")} | 9 = ${tr("commands.next")} | 0 = ${tr("commands.back")}`
            }

            do {
                page = Math.min(Math.max(page, 1), total)

                answer = await range(buildMenuText, { max: 9, commands: true })

                page += answer === 8 ? -1 : answer === 9 ? 1 : 0
            } while (answer !== 0)
        },
    },
    textCase: {
        short: "commands.shortTextCase",
        long: "commands.longTextCase",
        variations: ["textcase", "capitalizacao", "capitalizacion", ...everyAlias(TEXT_CASE_ALIASES)],
        action: async (_, [command, raw]): Promise<void> => {
            const TEXT_CASES: TextCase[] = ["capitalized", "uppercase", "lowercase", "default"]

            if (isText(raw)) {
                const match = matchAlias(TEXT_CASE_ALIASES, raw)

                return match == null ? notify(tr("commands.invalidSetting"), { explanation: tr("commands.invalidSettingExp", { setting: raw }), type: "error" }) : change("textCase", match)
            }

            return change("textCase", matchAlias(TEXT_CASE_ALIASES, command) ?? TEXT_CASES[(TEXT_CASES.indexOf(Config.textCase) + 1) % TEXT_CASES.length] ?? "default")
        },
    },
}

type CommandId = CommandKey<ShortCommands>

function commandIds(): CommandId[] {
    return Object.keys(CMDS) as CommandId[]
}

function isCommandId(value: unknown): value is CommandId {
    return isText(value) && Object.hasOwn(CMDS, value)
}

function toggle(argument: boolean | null, key: ConfigKey): Toggle
function toggle<const Values extends readonly [string, string]>(argument: boolean | null, key: ConfigKey, values: Values): Values[number]
function toggle(argument: boolean | null, key: ConfigKey, values: readonly [string, string] = ["on", "off"]): string {
    return argument == null ? (Config[key] === values[0] ? values[1] : values[0]) : argument ? values[0] : values[1]
}

type ChangedItemText<N extends ConfigKey> = N extends ConfigKey ? ConfigItemText<TranslatedWith<"commands.changed", { setting: N }>, N> : never

function changedItem<const N extends ConfigKey>(name: N): ChangedItemText<N>
function changedItem(name: ConfigKey): string {
    return configItem(tr("commands.changed", { setting: name }), name)
}

async function change<K extends ConfigKey>(name: K, value: ConfigType[K]): Promise<void> {
    if (typeof Config[name] !== typeof value) return

    Object.assign(Config, { [name]: value })

    await Config.save()
    await notify(changedItem(name), { type: "warning" })
}

async function help(specific: string): Promise<void> {
    if (isText(specific)) {
        const canonical = resolveCommand(specific)

        if (canonical == null) return notify(tr("commands.unknownCommand"), { explanation: tr("commands.invalidCommandExp", { command: specific }), type: "error" })

        const command = CMDS[canonical]

        return notify(tr("commands.variations", { command: canonical, long: tr(command.long), list: [canonical, ...command.variations].join(", ") }))
    }

    const ids: CommandId[] = commandIds(),
        total: number = Math.ceil(ids.length / 5)
    let page = 1,
        answer: number | CommandNames

    function buildMenuText(): HelpMenuText {
        return `=== ${tr("commands.help")} ===<br>${tr("commands.page", { page, total })}${ids
            .slice((page - 1) * 5, Math.min(page * 5, ids.length))
            .map(name => {
                const aliases = CMDS[name].variations.filter(variation => variation !== name)

                return `<br>/${name} — ${tr(CMDS[name].short)}<br> ↳ ${aliases.length === 0 ? "N/A" : aliases.join(", ")}`
            })
            .join("")}<hr>8 = ${tr("commands.previous")} | 9 = ${tr("commands.next")} | 0 = ${tr("commands.back")}`
    }

    do {
        page = Math.min(Math.max(page, 1), total)

        answer = await range(buildMenuText, { max: 9, commands: true })

        page += answer === 8 ? -1 : answer === 9 ? 1 : 0
    } while (answer !== 0)
    return undefined
}

function maxDistance(length: number): number {
    return length <= 2 ? 0 : length <= 5 ? 1 : 2
}

function damerauDistance(left: string, right: string): number {
    const table: number[][] = Array.from({ length: left.length + 1 }, (_, row: number): number[] => Array.from({ length: right.length + 1 }, (__, col: number): number => (row === 0 ? col : col === 0 ? row : 0)))

    for (let row = 1; row <= left.length; row++) {
        for (let col = 1; col <= right.length; col++) {
            const cost: number = left[row - 1] === right[col - 1] ? 0 : 1
            let distance: number = Math.min(table[row - 1]![col]! + 1, table[row]![col - 1]! + 1, table[row - 1]![col - 1]! + cost)

            if (row > 1 && col > 1 && left[row - 1] === right[col - 2] && left[row - 2] === right[col - 1]) distance = Math.min(distance, table[row - 2]![col - 2]! + 1)

            table[row]![col] = distance
        }
    }

    return table[left.length]![right.length]!
}

interface Suggestion {
    best: CommandId
    label: string
    distance: number
}

function suggestionLabel(id: CommandId, candidate: string): string {
    return candidate === id ? id : `${candidate} (${id})`
}

function suggestCommand(raw: string): Suggestion | null {
    const limit = maxDistance(raw.length)
    let found: Suggestion | null = null,
        bestScore = Infinity

    for (const id of commandIds()) {
        for (const candidate of [id, ...CMDS[id].variations]) {
            if (raw === candidate) return { best: id, label: suggestionLabel(id, candidate), distance: 0 }

            const isPrefix = raw.length >= 2 && candidate.startsWith(raw)

            if (!isPrefix && Math.abs(raw.length - candidate.length) > limit) continue

            const distance = damerauDistance(raw, candidate)

            if (!isPrefix && distance > limit) continue

            const score = isPrefix ? candidate.length - raw.length : 100 + distance

            if (score >= bestScore) continue

            bestScore = score
            found = { best: id, label: suggestionLabel(id, candidate), distance }
        }
    }

    return found
}

export async function processCommand(text: string): Promise<CommandNames | null> {
    for (;;) {
        if (!text.startsWith("/")) return null

        const [command = "", raw = ""] = noAccents(text.slice(1).toLowerCase()).split(" ", 2),
            canonical = resolveCommand(command),
            argument: boolean | null = ["true", "1", "sim", "si", "yes", "on", "enable", "enabled", "ligar", "ativar", "activar", "encender"].includes(raw) ? true : ["false", "0", "nao", "no", "off", "disable", "disabled", "desligar", "desativar", "desactivar", "apagar"].includes(raw) ? false : null

        if (canonical == null) {
            const suggestion = suggestCommand(command)

            if (suggestion == null) {
                await notify(tr("commands.invalidCommand"), { explanation: tr("commands.invalidCommandExp", { command }), type: "error" })
                return null
            }

            const { best, label, distance } = suggestion

            if (!(await isActionConfirmed(tr("commands.commandSuggestion", { suggestion: label }), { explanation: tr("commands.commandSuggestionExp", { command, suggestion: label, distance }) }))) return null

            text = `/${best} ${raw}`
            continue
        }

        const result = await CMDS[canonical].action(argument, [command, raw])
        return isText(result) ? result : null
    }
}

function resolveCommand(specific: string): CommandId | null {
    if (!isText(specific)) return null

    return commandIds().find((id: CommandId): boolean => CMDS[id].variations.includes(specific)) ?? (isCommandId(specific) ? specific : null)
}

async function shortcuts(specific: string): Promise<void> {
    if (!isText(specific)) return notify(tr("commands.commandNotProvided"), { explanation: tr("commands.usageShortcuts"), type: "error" })
    const canonical = resolveCommand(specific)
    return canonical == null ? notify(tr("commands.unknownCommand"), { explanation: tr("commands.invalidCommandExp", { command: specific }), type: "error" }) : notify(tr("commands.commandVariations", { command: canonical, list: CMDS[canonical].variations.map(v => `/${v}`).join(", ") }))
}
