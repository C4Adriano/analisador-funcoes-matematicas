import { isInInterval, isNumber, isValidCommand } from "../Base/checks.ts"
import { Config, type ConfigKey, DEFAULT_CONFIG, LANGUAGES } from "../Base/config.ts"
import { INPUT_FAILED } from "../Base/consts.ts"
import { onChange } from "../Base/events.ts"
import { toPlaces, toPrecision } from "../Base/quantity.ts"
import { tr } from "../Lang/i18n.ts"
import { configItem, decimal } from "../Lang/writing.ts"
import { resolveUnknown } from "../Math/algebra.ts"
import { settleCoef } from "../Math/math.ts"
import { State } from "../Math/state.ts"
import { algebraIO } from "../UI/algebraIO.ts"
import { banner } from "../UI/banner.ts"
import { confirmLanguageChange, isActionConfirmed, notify } from "../UI/display.ts"
import { redirect } from "../UI/io.ts"
import { type FooterOption, menuText } from "../UI/menu.ts"
import { inputCommands, range } from "../UI/ui.ts"
import { resolveAffine, resolveConstant, resolveCosine, resolveExponential, resolveLogarithmic, resolveQuadratic, resolveSine, resolveTangent } from "./analyze.ts"

await notify(banner("version", "\n"), { type: "console" })

await Config.load()

if (Config.showWelcome === "on") await notify(tr("main.welcomeTitle"), { explanation: tr("main.welcomeDescription") })
Config.showWelcome = "off"

if ((await State.current.load()) === "loaded") {
    if (await isActionConfirmed(tr("math.save"))) State.askCoeffs = "off"
    else State.current.reset()
}

const LOCALES: Record<Language, string> = { "pt-br": "pt_BR", "pt-pt": "pt_PT", "en-us": "en_US", "en-gb": "en_GB", "es-419": "es_419", "es-es": "es_ES" },
    TITLE_METAS = `meta[name="title"], meta[property="og:title"], meta[name="twitter:title"]`,
    DESCRIPTION_METAS = `meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]`,
    LOCALE_METAS = `meta[property="og:locale"]`

let localizedLanguage: Language | null = null

function setMetaContent(selector: string, content: string): void {
    for (const meta of document.querySelectorAll(selector)) meta.setAttribute("content", content)
}

function localizeDocument(): void {
    if (localizedLanguage === Config.language) return

    const title = tr("commands.title")

    localizedLanguage = Config.language
    document.documentElement.lang = Config.language
    document.title = title

    setMetaContent(TITLE_METAS, title)
    setMetaContent(DESCRIPTION_METAS, tr("main.documentDescription"))
    setMetaContent(LOCALE_METAS, LOCALES[Config.language])
}

localizeDocument()
onChange(localizeDocument)

function submenuFooter(backLabel: "commands.back" | "main.exit"): FooterOption[] {
    return [
        [6, tr("main.history")],
        [7, tr("main.settings")],
        [8, tr("main.review")],
        [9, tr("main.change")],
        [0, tr(backLabel)],
    ]
}

async function runSubmenu(buildMenuText: () => string, maxOption: number, handlers: Record<number, () => Promise<void>>): Promise<void> {
    let isSubLoop: boolean

    do {
        const subtype = await inputCommands(buildMenuText, { type: "number", places: 0, placeholder: "0" })
        if (subtype === INPUT_FAILED) return

        isSubLoop = !((isNumber(subtype) && (isInInterval(subtype, [0, maxOption]) || isInInterval(subtype, [6, 9]))) || isValidCommand(subtype))

        if (!isSubLoop) {
            if (isNumber(subtype) && isInInterval(subtype, [6, 9])) {
                State.menuChoice = subtype
                State.loop = "on"
                State.keepChoice = "on"
            } else if (isValidCommand(subtype)) {
                State.menuChoice = subtype
                State.loop = "on"
                if (subtype !== "exit") State.keepChoice = "on"
            } else if (subtype === 0) State.loop = "on"
            else await handlers[subtype]?.()
        }
    } while (isSubLoop)
}

async function handleExpOrLog(kind: FunctionType, label: string, resolveFunction: (coefs: NumericCoefficients) => Promise<void>): Promise<void> {
    State.current.type = kind

    if (State.current.variableCoefs) await State.current.resolveCoefs(await resolveUnknown(algebraIO, State.current.toCoefficients(), State.current.type))
    if (State.current.variableCoefs) return

    if (State.current.isValidExpLog) {
        await resolveFunction(State.current.toNumericCoefficients())
        return
    }

    if (State.current.isConstantExpLog) {
        await notify(tr("errors.error004", { type: label }), { explanation: "(a = 0) ∨ (a = 1) ∨ (b = 0)", type: "error" })

        if (State.current.numericA === 1) State.current.c = State.current.numericC + State.current.numericB

        State.current.a = 0
        State.current.b = 0
        State.menuChoice = 1
        State.keepChoice = "on"
        State.loop = "on"
        return
    }

    if (!State.current.isInvalidExpLog) return

    await notify(tr("errors.error005", { type: label }), { explanation: "a < 0", type: "error" })
    State.askCoeffs = "on"
    State.loop = "on"
}

async function handleTrig(kind: FunctionType, label: string, resolveFunction: (coefs: NumericCoefficients) => Promise<void>, shouldMerge = false): Promise<void> {
    State.current.type = kind

    if (State.current.variableCoefs) await State.current.resolveCoefs(await resolveUnknown(algebraIO, State.current.toCoefficients(), State.current.type))
    if (State.current.variableCoefs) return

    if (State.current.isValidTrig) {
        await resolveFunction(State.current.toNumericCoefficients())
        return
    }

    if (!State.current.isConstantTrig) return

    await notify(tr("errors.error004", { type: label }), { explanation: "(a = 0) ∨ (b = 0)", type: "error" })
    if (shouldMerge && State.current.numericA === 0) State.current.c = State.current.numericC + State.current.numericB

    State.current.a = 0
    State.current.b = 0
    State.menuChoice = 1
    State.keepChoice = "on"
    State.loop = "on"
}

type ToggleKey = "exitConfirm" | "implicitMulti" | "inputConfirm" | "showAccents" | "showErrors" | "showExplanations" | "showFunction" | "showUnicode"

interface Setting {
    key: ConfigKey
    label: KeysWithoutParameters
    run: () => Promise<void>
}

async function confirmSetting(key: ConfigKey, question: KeysWithoutParameters, explanation: string): Promise<boolean> {
    return isActionConfirmed(configItem(tr(question), key), { explanation })
}

function toggleSetting(key: ToggleKey, label: KeysWithoutParameters, question: KeysWithoutParameters, note: KeysWithoutParameters): Setting {
    return {
        key,
        label,
        run: async (): Promise<void> => {
            Config[key] = (await confirmSetting(key, question, tr(note))) ? "on" : "off"
        },
    }
}

async function chooseLanguage(): Promise<void> {
    const names = new Intl.DisplayNames([Config.language], { type: "language" }),
        options = LANGUAGES.map(language => names.of(language) ?? language),
        answer = await range(menuText(tr("main.language"), `<p>${configItem(tr("main.whatLanguage"), "language")}</p>`, options, []), { explanation: tr("main.noteLanguage"), min: 1, max: LANGUAGES.length }),
        result = await confirmLanguageChange(LANGUAGES.at(answer - 1) ?? "pt-br")

    if (result === "same") await notify(tr("commands.languageAlready"), { type: "warning" })
    else if (result === "changed") localizeDocument()
}

async function chooseTextCase(): Promise<void> {
    const cases: TextCase[] = ["capitalized", "uppercase", "lowercase", "default"],
        options = [tr("main.textCaseCapitalized"), tr("main.textCaseUppercase"), tr("main.textCaseLowercase"), tr("main.textCaseNormal")],
        answer = await range(menuText(tr("main.textCase"), `<p>${configItem(tr("main.changeTextCase"), "textCase")}</p>`, options, []), { explanation: tr("main.noteTextCase"), min: 1, max: cases.length })

    Config.textCase = cases.at(answer - 1) ?? "default"
}

const SETTINGS_PAGES: readonly (readonly Setting[])[] = [
        [
            { key: "language", label: "main.language", run: chooseLanguage },
            toggleSetting("showUnicode", "main.unicode", "main.enableUnicode", "main.noteUnicode"),
            toggleSetting("showAccents", "main.accents", "main.enableAccents", "main.noteAccents"),
            { key: "textCase", label: "main.textCase", run: chooseTextCase },
            {
                key: "decimalSeparator",
                label: "main.decimalSeparator",
                run: async (): Promise<void> => {
                    Config.decimalSeparator = (await confirmSetting("decimalSeparator", "main.changeDecimalSeparator", tr("main.noteDecimalSeparator", { example: decimal(123.456) }))) ? "comma" : "dot"
                },
            },
        ],
        [
            toggleSetting("showExplanations", "main.explanations", "main.enableExplanations", "main.noteExplanations"),
            toggleSetting("showErrors", "main.errors", "main.enableErrors", "main.noteErrors"),
            toggleSetting("showFunction", "main.showFunction", "main.enableShowFunction", "main.noteShowFunction"),
            toggleSetting("inputConfirm", "main.inputConfirm", "main.enableInputConfirm", "main.noteInputConfirm"),
            toggleSetting("exitConfirm", "main.outputConfirm", "main.enableOutputConfirm", "main.noteOutputConfirm"),
            toggleSetting("implicitMulti", "main.simpleMulti", "main.changeSimpleMulti", "main.noteSimpleMulti"),
        ],
        [
            {
                key: "decimalPlaces",
                label: "main.decimalPlaces",
                run: async (): Promise<void> => {
                    Config.decimalPlaces = toPlaces(await range(configItem(tr("main.howManyDecimalPlaces"), "decimalPlaces"), { explanation: tr("main.noteDecimalPlaces"), min: 3, max: 10 })) ?? Config.decimalPlaces
                    State.current.a = settleCoef(State.current.a)
                    State.current.b = settleCoef(State.current.b)
                    State.current.c = settleCoef(State.current.c)
                },
            },
            {
                key: "logPrecision",
                label: "main.logPrecision",
                run: async (): Promise<void> => {
                    Config.logPrecision = toPrecision(await range(configItem(tr("main.whatLogPrecision"), "logPrecision"), { explanation: tr("main.noteLogPrecision"), min: 1e-12, max: 1e-6, places: 20 })) ?? Config.logPrecision
                },
            },
            {
                key: "divPrecision",
                label: "main.divisionPrecision",
                run: async (): Promise<void> => {
                    Config.divPrecision = toPrecision(await range(configItem(tr("main.whatDivisionPrecision"), "divPrecision"), { explanation: tr("main.noteDivisionPrecision"), min: 1e-12, max: 1e-6, places: 20 })) ?? Config.divPrecision
                },
            },
            {
                key: "iterationLimit",
                label: "main.iterationLimit",
                run: async (): Promise<void> => {
                    Config.iterationLimit = await range(configItem(tr("main.whatIterationLimit"), "iterationLimit"), { explanation: tr("main.noteIterationLimit"), min: 100, max: 10_000, places: 0 })
                },
            },
            {
                key: "angleUnit",
                label: "main.degrees",
                run: async (): Promise<void> => {
                    Config.angleUnit = (await confirmSetting("angleUnit", "main.changeDegrees", tr("main.noteDegrees"))) ? "deg" : "rad"
                },
            },
        ],
    ],
    TYPE_ALIASES: Record<CommandNames, number> = { history: 6, config: 7, review: 8, change: 9, exit: 0, start: -1 }

async function runHistoryMenu(): Promise<void> {
    State.loop = "on"

    const filtered = State.history.filter(Boolean).toReversed()

    if (filtered.length <= 1) return notify(tr("main.noHistory"), { explanation: tr("main.noHistoryExp") })

    const message = menuText(
            tr("main.history"),
            `<p>${tr("main.whatWant")}</p>`,
            filtered.map(stored => `<var>a</var> = ${decimal(stored.a)}; <var>b</var> = ${decimal(stored.b)}; <var>c</var> = ${decimal(stored.c)}`),
            [[0, tr("commands.back")]],
        ),
        answer = await range(message, { max: filtered.length }),
        stored = answer === 0 ? null : filtered.at(answer - 1)

    if (stored == null) return undefined

    State.currentCoefs = stored

    if (State.funcChanged) State.lastRecorded = State.current.toCoefficients()
    return undefined
}

async function runSettingsMenu(): Promise<void> {
    let page = 1,
        choice: number | CommandNames

    function buildMenuText(): string {
        page = Math.min(Math.max(page, 1), SETTINGS_PAGES.length)

        return menuText(
            tr("main.settings"),
            `<p>${tr("commands.page", { page, total: SETTINGS_PAGES.length })}</p><p>${tr("main.settingsNote")}</p>`,
            (SETTINGS_PAGES[page - 1] ?? []).map(({ key, label }) => configItem(tr(label), key)),
            [
                [7, tr("main.restoreDefault")],
                [8, tr("commands.previous")],
                [9, tr("commands.next")],
                [0, tr("commands.back")],
            ],
        )
    }

    do {
        State.menuChoice = -1
        State.loop = "on"

        choice = await range(buildMenuText, { max: 9, commands: true })

        if (choice === 7) {
            if (JSON.stringify(Config) === JSON.stringify(DEFAULT_CONFIG)) await notify(tr("main.allSettingsDefault"), { explanation: tr("main.allSettingsDefaultExp"), type: "warning" })
            else {
                const changed = SETTINGS_PAGES.flat()
                    .filter(({ key }) => Config[key] !== DEFAULT_CONFIG[key])
                    .map(({ label }) => `<li>${tr(label)}</li>`)
                    .join("")
                if (await isActionConfirmed(tr("main.wantRestoreDefault", { list: `<ul>${changed}</ul>` }), { type: "warning", explanation: tr("main.noteRestoreDefault") })) {
                    await Config.reset()
                    localizeDocument()
                }
            }
        } else if (choice === 8) page--
        else if (choice === 9) page++
        else if (choice === "exit") {
            choice = 0
            State.menuChoice = "exit"
        } else if (isNumber(choice)) {
            await SETTINGS_PAGES[page - 1]?.[choice - 1]?.run()
        }

        if (isNumber(choice) && isInInterval(choice, [1, 6])) await Config.save()
    } while (choice !== 0)
}

do {
    if (State.askCoeffs === "on") await State.current.refreshCoefs(algebraIO)

    if (State.funcChanged) {
        State.lastRecorded = State.current.toCoefficients()
        State.history.push(State.lastRecorded)

        if (State.history.length > 9) State.history = State.history.slice(1)
    }

    if (State.keepChoice === "off" || State.menuChoice === "start") {
        State.menuChoice = await inputCommands(() => menuText(tr("main.start"), `<p>${tr("main.whatWant")}</p>`, [tr("main.polynomialFunctions"), tr("main.nonPolynomialFunctions"), tr("main.trigonometricFunctions")], submenuFooter("main.exit")), { type: "number", places: 0, placeholder: "0" })
    }

    State.keepChoice = "off"
    State.askCoeffs = "off"
    State.loop = "off"

    if ((isNumber(State.menuChoice) && (isInInterval(State.menuChoice, [0, 3]) || isInInterval(State.menuChoice, [6, 9]))) || isValidCommand(State.menuChoice)) {
        const menuKey = isValidCommand(State.menuChoice) ? TYPE_ALIASES[State.menuChoice] : State.menuChoice

        if (menuKey === 1) {
            State.current.type = "poly"

            if (!State.current.numericCoefs) await State.current.resolveCoefs(await resolveUnknown(algebraIO, State.current.toCoefficients(), State.current.type))

            State.current.isConstant ? await resolveConstant() : State.current.isAffine ? await resolveAffine() : await resolveQuadratic()
        } else if (menuKey === 2)
            await runSubmenu(() => menuText(tr("ui.menu"), `<p>${tr("main.whatWant")}</p>`, [tr("main.exponentialFunction"), tr("main.logarithmicFunction")], submenuFooter("commands.back")), 2, {
                1: async () => handleExpOrLog("exp", tr("main.exponential"), async coefs => resolveExponential(coefs)),
                2: async () => handleExpOrLog("log", tr("main.logarithmic"), async coefs => resolveLogarithmic(coefs)),
            })
        else if (menuKey === 3)
            await runSubmenu(() => menuText(tr("ui.menu"), `<p>${tr("main.whatWant")}</p>`, [tr("main.sineFunction"), tr("main.cosineFunction"), tr("main.tangentFunction")], submenuFooter("commands.back")), 3, {
                1: async () => handleTrig("sin", tr("main.sine"), async coefs => resolveSine(coefs)),
                2: async () => handleTrig("cos", tr("main.cosine"), async coefs => resolveCosine(coefs), true),
                3: async () => handleTrig("tan", tr("main.tangent"), async coefs => resolveTangent(coefs)),
            })
        else if (menuKey === 6) await runHistoryMenu()
        else if (menuKey === 7) await runSettingsMenu()
        else if (menuKey === 8) {
            await notify(tr("main.values", { a: decimal(State.current.a), b: decimal(State.current.b), c: decimal(State.current.c) }))
            State.loop = "on"
        } else if (menuKey === 9) {
            State.loop = "on"
            State.askCoeffs = "on"
        } else if (menuKey === 0) State.loop = Config.exitConfirm === "on" && !(await isActionConfirmed(tr("main.exitConfirm"), { explanation: tr("main.noteSettingsExit") })) ? "on" : "off"
    } else State.loop = "on"
} while (State.loop === "on")

await Config.save()
await State.current.save()
redirect()
