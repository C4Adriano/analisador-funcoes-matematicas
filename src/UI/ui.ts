import { isInInterval, isNumber, isText, isValidCommand } from "../Base/checks.ts"
import { Config } from "../Base/config.ts"
import { INPUT_FAILED } from "../Base/consts.ts"
import { round } from "../Base/numeric.ts"
import { tr } from "../Lang/i18n.ts"
import { subscript } from "../Lang/writing.ts"
import { evaluateNumber } from "../Math/expression.ts"
import { State } from "../Math/state.ts"
import { processCommand } from "./commands.ts"
import { input, isInputAccepted, notify, readText } from "./display.ts"

type MessageSource = string | (() => string)

interface Coefficient<Text extends string> {
    hidden: boolean
    text: Text
    negative: boolean
}
type ConstantTerm = "" | ` ${"−" | "+"} ${"c" | `${number}`}`
type LeadingTerm<S extends string, T extends string> = "" | `${S} · ${T}` | `${"−" | ""}${T}` | `${"−" | ""}${`${number}` | S} · ${T}`
type MiddleTerm<S extends string, T extends string> = "" | ` + ${S} · ${T}` | `${" − " | " + "}${T}` | `${" − " | " + "}${`${number}` | S} · ${T}`
type Multiplier = "" | "b × " | "−" | `${"−" | ""}${number} × `

type ConstantFunctionText = `${Translated<"ui.theFunction">}${number | "c"}${Translated<"ui.constant">}${"" | Translated<"ui.constantNull">}`
type AffineFunctionText = `${Translated<"ui.theFunction">}${LeadingTerm<"b", "x">}${ConstantTerm}${Translated<"ui.affine">}${"" | `${Translated<"ui.affineIdentity" | "ui.affineOpposite" | "ui.affineLinear">}${Translated<"ui.pure">}`}`
type QuadraticFunctionText = `${Translated<"ui.theFunction">}${LeadingTerm<"a", "x²">}${MiddleTerm<"b", "x">}${ConstantTerm}${Translated<"ui.quadratic">}${"" | Translated<"ui.pure" | "ui.quadraticIncompleteLinear" | "ui.quadraticIncompleteConstant">}`
type ExponentialFunctionText = `${Translated<"ui.theFunction">}${Multiplier}${"" | "aˣ" | `${number}ˣ`}${ConstantTerm}${Translated<"ui.exponential">}${"" | Translated<"ui.natural">}${"" | Translated<"ui.pure">}`
type LogarithmicFunctionText = `${Translated<"ui.theFunction">}${Multiplier}${"" | "logₐ(x)" | `log${string}(x)`}${ConstantTerm}${Translated<"ui.logarithmic">}${"" | Translated<"ui.natural" | "ui.decimal">}${"" | Translated<"ui.pure">}`
type TrigFunctionText = `${Translated<"ui.theFunction">}${Multiplier}${"" | `${TrigonometricFunction}(a · x)` | `${TrigonometricFunction}(${number} · x)`}${ConstantTerm}`

function buildConstantFunction({ c = State.current.c }: NamedCoefficientsFor<"c"> = {}): ConstantFunctionText {
    return `${tr("ui.theFunction")}${c}${tr("ui.constant")}${c === 0 ? tr("ui.constantNull") : ""}`
}

function buildAffineFunction({ b = State.current.b, c = State.current.c }: NamedCoefficientsFor<"b" | "c"> = {}): AffineFunctionText {
    return `${tr("ui.theFunction")}${formatLeadingTerm(b, "b", "x")}${formatConstantTerm(c)}${tr("ui.affine")}${c === 0 ? (`${tr(b === 1 ? "ui.affineIdentity" : b === -1 ? "ui.affineOpposite" : "ui.affineLinear")}${tr("ui.pure")}` as const) : ""}`
}

function buildQuadraticFunction({ a = State.current.a, b = State.current.b, c = State.current.c }: NamedCoefficientsFor<Variable> = {}): QuadraticFunctionText {
    return `${tr("ui.theFunction")}${formatLeadingTerm(a, "a", "x²")}${formatMiddleTerm(b, "b", "x")}${formatConstantTerm(c)}${tr("ui.quadratic")}${b === 0 ? tr(c === 0 ? "ui.pure" : "ui.quadraticIncompleteLinear") : c === 0 ? tr("ui.quadraticIncompleteConstant") : ""}`
}

function buildExponentialFunction({ a = State.current.a, b = State.current.b, c = State.current.c }: NamedCoefficientsFor<Variable> = {}): ExponentialFunctionText {
    return `${tr("ui.theFunction")}${formatMultiplier(b)}${a === "a" ? "aˣ" : a === 0 ? "" : (`${a}ˣ` as const)}${formatConstantTerm(c)}${tr("ui.exponential")}${a === round(Math.E) ? tr("ui.natural") : ""}${b === 1 && c === 0 ? tr("ui.pure") : ""}`
}

function buildLogarithmicFunction({ a = State.current.a, b = State.current.b, c = State.current.c }: NamedCoefficientsFor<Variable> = {}): LogarithmicFunctionText {
    return `${tr("ui.theFunction")}${formatMultiplier(b)}${a === "a" ? "logₐ(x)" : a === 0 ? "" : (`log${subscript(a)}(x)` as const)}${formatConstantTerm(c)}${tr("ui.logarithmic")}${a === round(Math.E) ? tr("ui.natural") : a === 10 ? tr("ui.decimal") : ""}${b === 1 && c === 0 ? tr("ui.pure") : ""}`
}

function buildTrigFunction({ a = State.current.a, b = State.current.b, c = State.current.c }: NamedCoefficientsFor<Variable> = {}, kind: TrigonometricFunction = ""): TrigFunctionText {
    return `${tr("ui.theFunction")}${formatMultiplier(b)}${a === "a" ? (`${kind}(a · x)` as const) : a === 0 ? "" : (`${kind}(${a} · x)` as const)}${formatConstantTerm(c)}`
}

function formatCoefficient<S extends Variable>(coef: NamedCoefficient<NoInfer<S>>, symbol: S, hasTerm: false): Coefficient<`${number}` | S>
function formatCoefficient<S extends Variable>(coef: NamedCoefficient<NoInfer<S>>, symbol: S, hasTerm?: true): Coefficient<"" | `${number}` | S>
function formatCoefficient<S extends Variable>(coef: NamedCoefficient<NoInfer<S>>, symbol: S, hasTerm = true): Coefficient<string> {
    if (isText(coef)) return { hidden: false, text: symbol, negative: false }

    const n = coef,
        absValue = Math.abs(n)

    if (n === 0 && !(Config.showTrivialFactors === "zero" || Config.showTrivialFactors === "on")) return { hidden: true, text: "", negative: false }

    return { hidden: false, text: absValue === 1 && hasTerm && !(Config.showTrivialFactors === "one" || Config.showTrivialFactors === "on") ? "" : `${absValue}`, negative: n < 0 }
}

function formatConstantTerm(coef: NamedCoefficient<"c">): ConstantTerm {
    const { hidden, text, negative } = formatCoefficient(coef, "c", false)
    if (hidden) return ""
    return negative ? ` − ${text}` : ` + ${text}`
}

function formatLeadingTerm<S extends Variable, T extends string>(coef: NamedCoefficient<NoInfer<S>>, symbol: S, term: T): LeadingTerm<S, T> {
    const { hidden, text, negative } = formatCoefficient(coef, symbol)
    if (hidden) return ""
    if (text === symbol) return `${symbol} · ${term}`
    const sign = negative ? "−" : ""
    return text === "" ? `${sign}${term}` : `${sign}${text} · ${term}`
}

function formatMiddleTerm<S extends Variable, T extends string>(coef: NamedCoefficient<NoInfer<S>>, symbol: S, term: T): MiddleTerm<S, T> {
    const { hidden, text, negative } = formatCoefficient(coef, symbol)
    if (hidden) return ""
    if (text === symbol) return ` + ${symbol} · ${term}`
    const sign = negative ? " − " : " + "
    return text === "" ? `${sign}${term}` : `${sign}${text} · ${term}`
}

function formatMultiplier(coef: NamedCoefficient<"b">): Multiplier {
    const { hidden, text, negative } = formatCoefficient(coef, "b")
    if (hidden) return ""
    if (text === "b") return "b × "
    if (text === "") return negative ? "−" : ""
    return `${negative ? "−" : ""}${text} × `
}

export function inputCommands(message: MessageSource, options: InputOptions & { type: "number" }): Promise<number | CommandNames | typeof INPUT_FAILED>
export function inputCommands(message?: MessageSource, options?: InputOptions & { type?: "string" }): Promise<string | typeof INPUT_FAILED>
export async function inputCommands(message: MessageSource = "", { explanation = "", type = "string", places = Config.decimalPlaces, placeholder = "" }: InputOptions = {}): Promise<string | number | typeof INPUT_FAILED> {
    let limit = 0

    do {
        const text = await readText(typeof message === "function" ? message() : message, { explanation, placeholder })
        if (text === "") continue

        if (text.startsWith("/")) {
            const action = await processCommand(text)
            if (action != null) return action
            continue
        }

        if (!(await isInputAccepted(text, type))) continue
        if (type === "string") return text

        const value = round(evaluateNumber(text), places)
        if (isNumber(value)) return value
    } while (limit++ < Config.iterationLimit)

    return INPUT_FAILED
}

export function range(message: MessageSource, options?: RangeOptions & { commands?: false }): Promise<number>
export function range(message: MessageSource, options?: RangeOptions): Promise<number | CommandNames>
export async function range(message: MessageSource = "", { explanation = "", min = 0, max = 1, places = 0, commands = false }: RangeOptions = {}): Promise<number | CommandNames> {
    let value: number | CommandNames | typeof INPUT_FAILED

    if (max < min) [max, min] = [min, max]

    do {
        value = commands ? await inputCommands(message, { placeholder: String(min), type: "number", places, explanation }) : await input(typeof message === "function" ? message() : message, { placeholder: String(min), type: "number", places, explanation })

        if (isValidCommand(value)) return value
        if (isNumber(value) && !isInInterval(value, [min, max])) {
            const backHint = min === 0 ? ` ${tr("errors.zeroToBack")}.` : ""
            await notify(tr("errors.error001", { firstValue: min === 0 ? 1 : min, max, backHint }), { explanation: tr("errors.error001Exp"), type: "error" })
        }
    } while (isNumber(value) && !isInInterval(value, [min, max]))

    return value === INPUT_FAILED ? 0 : value
}

async function showCurrentFunction(body: string): Promise<void> {
    await notify(`<h3>${tr("ui.currentFunction")}</h3><p>${body}</p>`)
}

export async function resolveFunction({ a = State.current.a, b = State.current.b, c = State.current.c }: Partial<NamedCoefficients> = {}, kind: FunctionType = "poly", shouldShow = true): Promise<void> {
    if (!shouldShow || Config.showFunction === "off" || (Config.showFunction === "changed" && !State.funcChanged)) return undefined

    const coefs: NamedCoefficients = { a, b, c }

    if (kind === "exp") return showCurrentFunction(buildExponentialFunction(coefs))
    if (kind === "log") return showCurrentFunction(buildLogarithmicFunction(coefs))
    if (kind !== "poly") return showCurrentFunction(buildTrigFunction(coefs, kind))
    if (coefs.a === 0 && coefs.b === 0) return showCurrentFunction(buildConstantFunction(coefs))
    if (coefs.a === 0) return showCurrentFunction(buildAffineFunction(coefs))

    return showCurrentFunction(buildQuadraticFunction(coefs))
}
