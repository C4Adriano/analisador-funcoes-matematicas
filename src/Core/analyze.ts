import { Config } from "../Base/config.js"
import { INPUT_FAILED } from "../Base/consts.js"
import { abs, add, divide, finite, ln, log, max, min, negate, round, subtract } from "../Base/numeric.js"
import { cos, ensureReal, isLogBase, sin, tan } from "../Base/quantity.js"
import { tr } from "../Lang/i18n.js"
import { decimalOptions } from "../Lang/writing.js"
import { State } from "../Math/state.js"
import { isValidCommand } from "../UI/commands.js"
import { input, notify } from "../UI/display.js"
import { rangeOptions, resolveFunction } from "../UI/ui.js"

type EquationsReturn = "result" | "nonPoly" | "saved"
type MenuAction = () => Promise<EquationsReturn> | Promise<void>
type Sign = "&lt;" | "&gt;"

const TRIGONOMETRIC: Partial<Record<FunctionType, (angle: number) => number>> = { sin, cos, tan }

function formatReal(value: number | null): string {
    return value == null ? "∄" : decimalOptions(value)
}

function fromUnit(value: number): number {
    const converted: number = Config.angleUnit === "deg" ? (value * Math.PI) / 180 : value
    return converted
}

function toUnit(value: number): number {
    return Config.angleUnit === "deg" ? (value * 180) / Math.PI : value
}

function current(key: Variable): number {
    return State.current.toNumericCoefficients()[key]
}

async function domain(belongs = "∈ ℝ", explanation: string = tr("analyze.functionTakeX")): Promise<void> {
    await notify(`${tr("analyze.domain")} <var>x</var> ${belongs}`, { explanation })
}

async function range(belongs = "∈ ℝ", interval = "", explanation: string = tr("analyze.functionTakeY")): Promise<void> {
    await notify(`${tr("analyze.range")} <var>y</var> ${belongs}`, { explanation: `${explanation} ${interval}` })
}

async function xAxis(root: number | null | "constant", explanation = "c", noHave: string = tr("analyze.noRoot")): Promise<void> {
    const intersection = tr("analyze.intersectionXAxis")

    if (root === "constant") explanation === "0" ? await notify(`${intersection} ∃∞ <var>x</var> ∈ ℝ`, { explanation: "<var>y</var> = 0 ⇒ ∀ <var>x</var> ∈ ℝ" }) : await notify(`${intersection} ∄! <var>x</var> ∈ ℝ`, { explanation: "<var>y</var> = c ∧ c ≠ 0 ⇒ ∄ <var>x</var>" })
    else if (root == null) await notify(`${intersection} ∄`, { explanation: noHave })
    else await notify(`${intersection} (${decimalOptions(root)}, 0)`, { explanation: `${tr("analyze.rootPoint")} (${explanation}, 0)` })
}

async function yAxis(point: number | "∄" = 0, kind = "c", explanation = "c"): Promise<void> {
    await notify(`${tr("analyze.intersectionYAxis")} ${point === "∄" ? "∄" : `(0, ${decimalOptions(point)})`}`, { explanation: `${tr("analyze.sinceY")} ${kind} ${point === "∄" ? explanation : `⇒ (0, ${explanation})`}` })
}

async function resolveXValues({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}, kind: FunctionType = "poly"): Promise<void> {
    const x: number | typeof INPUT_FAILED = await input("<var>x</var> = ", { placeholder: "0", type: "number" })
    if (x === INPUT_FAILED) return

    const message = `${tr("analyze.sinceX") + decimalOptions(x)}, <var>y</var> = `

    if (kind === "poly") await notify(`${message}${formatReal(a * x ** 2 + b * x + c)}`, { explanation: `<var>y</var> = ${a === 0 ? "" : "a · <var>x</var>² + "}${b === 0 ? "" : "b · <var>x</var> + "}c` })
    else if (kind === "exp") await notify(`${message}${formatReal(b * a ** x + c)}`, { explanation: "<var>y</var> = b × aˣ + c" })
    else if (kind === "log") x > 0 && isLogBase(a) ? await notify(`${message}${formatReal(b * log(x, a) + c)}`, { explanation: "<var>y</var> = b × logₐ(<var>x</var>) + c" }) : await notify(`${message} ∄! <var>y</var> ∈ ℝ`, { explanation: "<var>x</var> ≤ 0 ⇒ logₐ(<var>x</var>) ∉ ℝ" })
    else {
        const trig: ((angle: number) => number) | null = TRIGONOMETRIC[kind] ?? null,
            angle: number = fromUnit(a * x)

        if (trig == null) await notify(tr("analyze.notTrigonometric"), { explanation: tr("algebra.underConstruction") })
        else await notify(`${message}${formatReal(b * trig(angle) + c)}`, { explanation: `<var>y</var> = b × ${kind}(a · <var>x</var>) + c` })
    }
}

async function resolveYValues({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}, kind: FunctionType = "poly"): Promise<void> {
    const y: number | typeof INPUT_FAILED = await input("<var>y</var> = ", { placeholder: "0", type: "number" })
    if (y === INPUT_FAILED) return

    const message = `${tr("analyze.sinceY2") + decimalOptions(y)},`

    if (kind === "poly") {
        if (a !== 0) {
            const [Δ, r1, r2] = calculateDelta({ a, b, c: subtract(c, y) }),
                [x1, x2] = [formatReal(r1), formatReal(r2)]
            await showDelta(Δ, `${message} ∄! <var>x</var> ∈ ℝ`, `${message} <var>x</var> = ${x1}`, `${message} <var>x</var>₁ = ${x1}, <var>x</var>₂ = ${x2}`, true)
        } else if (b === 0) y === c ? await notify(`${message} ∃∞ <var>x</var> ∈ ℝ`, { explanation: "<var>y</var> = c ⇒ ∀ <var>x</var> ∈ ℝ" }) : await notify(`${message} ∄! <var>x</var> ∈ ℝ`, { explanation: "y ≠ c ⇒ ∄ <var>x</var>" })
        else await notify(`${message} <var>x</var> = ${formatReal(round(divide(subtract(y, c), b)))}`, { explanation: "<var>x</var> = (<var>y</var> − c) / b" })
    } else if (kind === "exp" || kind === "log") {
        const exponent = subtract(y, c) / b
        if (kind === "exp")
            exponent > 0 && isLogBase(a)
                ? await notify(`${message} <var>x</var> = ${formatReal(round(divide(ln(exponent), ln(a))))}`, { explanation: "<var>x</var> = ln((<var>y</var> − c) / b) / ln(a)" })
                : await notify(`${message} ∄! <var>x</var> ∈ ℝ`, { explanation: "(<var>y</var> − c) / b ≤ 0 ⇒ ∄ <var>x</var> ∈ ℝ" })
        else await notify(`${message} <var>x</var> = ${formatReal(round(a ** exponent))}`, { explanation: "<var>x</var> = a⁽⁽ʸ⁻ᶜ⁾⁄ᵇ⁾" })
    } else await notify(tr("analyze.notTrigonometric"), { explanation: tr("algebra.underConstruction") })
}

async function resolveSign({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}, kind: FunctionType = "poly"): Promise<void> {
    const coefs: NumericCoefficients = { a, b, c }
    if (kind === "poly") coefs.a === 0 && coefs.b === 0 ? await signConstant(coefs) : coefs.a === 0 ? await signAffine(coefs) : await signQuadratic(coefs)
    else if (kind === "exp") await signExponential(coefs)
    else if (kind === "log") await signLogarithmic(coefs)
    else await signTrig()
}

async function resolveEquations(first: NumericCoefficients, second: NumericCoefficients): Promise<void> {
    const a: number = subtract(first.a, second.a),
        b: number = subtract(first.b, second.b),
        c: number = subtract(first.c, second.c)

    if (a === 0 && b === 0) c === 0 ? await notify(tr("algebra.constantCoincide"), { explanation: tr("algebra.constantCoincideExp") }) : await notify(tr("algebra.constantDistinct"), { explanation: tr("algebra.constantDistinctExp") })
    else if (a === 0) await notify(tr("algebra.oneRoot", { x: formatReal(round(negate(c) / b)) }), { explanation: "<var>x</var> = −c / b" })
    else {
        const [Δ, r1, r2] = calculateDelta({ a, b, c }),
            [x1, x2] = [formatReal(r1), formatReal(r2)]
        await showDelta(Δ, `${tr("algebra.quadraticDistinct")}<br>${complexRoots(a, b, Δ)}`, tr("algebra.oneRoot", { x: x1 }), tr("algebra.twoRoots", { x1, x2 }))
    }
}

async function saveEquations({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}, kind: FunctionType = "poly"): Promise<EquationsReturn> {
    if (kind !== "poly") {
        await notify(tr("analyze.equationsNonPolynomial"), { explanation: tr("algebra.underConstruction"), type: "warning" })
        return "nonPoly"
    }

    if (State.firstFunction == null) {
        State.firstFunction = { a, b, c }
        State.askCoeffs = "on"
        State.loop = "on"
        await notify(`ƒ₁(x) ${tr("analyze.saved")}`, { explanation: tr("analyze.typeSecondFunction"), type: "warning" })
        return "saved"
    }

    await resolveEquations(State.firstFunction, { a, b, c })
    State.firstFunction = null
    return "result"
}

async function curve(a = 0, b = 0, type: "poly" | "exp" = "poly"): Promise<void> {
    if (type === "exp") (a < 1 && b < 0) || (a > 1 && b > 0) ? await notify(tr("analyze.increasingUpper"), { explanation: "(a < 1 ∧ b < 0) ∨ (a > 1 ∧ b > 0)" }) : await notify(tr("analyze.decreasing"), { explanation: "(a > 1 ∧ b < 0) ∨ (a < 1 ∧ b > 0)" })
    else if (b !== 0) b > 0 ? await notify(tr("analyze.increasingUpper"), { explanation: `${tr("analyze.pointsUpward")}b > 0` }) : await notify(tr("analyze.decreasing"), { explanation: `${tr("analyze.pointsDownward")}b < 0` })
    else if (a !== 0) a > 0 ? await notify(tr("analyze.upwardConcavity"), { explanation: "a > 0" }) : await notify(tr("analyze.downwardConcavity"), { explanation: "a < 0" })
}

function calculateRoot({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}, kind: FunctionType = "poly"): number | null {
    if (kind === "poly") return a === 0 ? round(negate(c) / b) : null

    const exponent: number | null = finite(negate(c) / b)
    if (exponent == null) return null
    if (kind === "exp") return exponent > 0 && isLogBase(a) ? round(divide(ln(exponent), ln(a))) : null
    return kind === "log" ? round(a ** exponent) : null
}

async function showRoot(root: number | null, explanation = "c", noHave = ""): Promise<void> {
    await notify(`${tr("analyze.realRoot")} ${root == null ? "∄! <var>x</var> ∈ ℝ" : `<var>x</var> = ${decimalOptions(root)}`}`, { explanation: root == null ? noHave : tr("analyze.theRootIs") + explanation })
}

function complexRoots(a: number, b: number, Δ: number): string {
    if (Δ >= 0) return ""
    const re: string = formatReal(round(negate(b) / (2 * a))),
        im: string = formatReal(round(Math.sqrt(negate(Δ)) / (2 * Math.abs(a))))
    return `<var>x</var>₁ = ${re} − ${im}<var>i</var>, <var>x</var>₂ = ${re} + ${im}<var>i</var>`
}

function calculateDelta({ a, b, c }: NumericCoefficients): [Δ: number, r1: number | null, r2: number | null] {
    const bSquared: number = b ** 2,
        fourAC: number = 4 * a * c,
        difference: number = bSquared - fourAC,
        Δ: number = ensureReal(Math.abs(difference) <= 8 * Number.EPSILON * Math.max(bSquared, Math.abs(fourAC)) ? 0 : difference)
    if (Δ <= 0) return [Δ, Δ === 0 ? round(negate(b) / (2 * a)) : null, null]

    const sqrtDelta: number = Math.sqrt(Δ),
        q: number = -0.5 * (b + (b >= 0 ? sqrtDelta : -sqrtDelta)),
        root1 = q / a,
        root2 = c / q
    if (!Number.isFinite(root1) || !Number.isFinite(root2)) return [Δ, null, null]

    const raw1 = round(root1),
        raw2 = round(root2)
    return [Δ, min(raw1, raw2), max(raw1, raw2)]
}

async function showDelta(Δ = 0, lower = "", equal = "", higher = "", hasY = false): Promise<void> {
    const [message, suffix] = Δ < 0 ? [lower, "< 0 ⇒ <var>x</var> ∉ ℝ"] : Δ === 0 ? [equal, "= 0 ⇒ <var>x</var> = (−b) / (2 · a)"] : [higher, "> 0 ⇒ <var>x</var>₁, <var>x</var>₂ = (−b ± √Δ) / (2 · a)"]
    await notify(message, { explanation: `Δ = b² − 4 · a · ${hasY ? "(c − <var>y</var>)" : "c"} ⇒ Δ ${suffix}` })
}

function vertex(a: number, b: number, Δ: number): [x: number | null, y: number | null] {
    return [round(negate(b) / (2 * a)), round(negate(Δ) / (4 * a))]
}

async function hasExceededLimit(limit: number = Config.iterationLimit): Promise<boolean> {
    if (limit < Config.iterationLimit) return false
    await notify(tr("errors.error003"), { explanation: tr("errors.iterationsExceeded"), type: "error" })
    return true
}

function calcPeriod(a: number, isTangent = false): string {
    return formatReal(round(toUnit(isTangent ? Math.PI : 2 * Math.PI) / Math.abs(a)))
}

async function showPeriod(a = 0, isTangent = false): Promise<void> {
    a === 0 ? await notify(tr("analyze.periodInfinity"), { explanation: tr("analyze.constantPeriod") }) : await notify(tr("analyze.period") + calcPeriod(a, isTangent), { explanation: `${tr("analyze.periodEquals") + (isTangent ? "π" : "2π")} / |a|` })
}

async function amplitude(b = 0): Promise<void> {
    await notify(`Amplitude: ${formatReal(abs(b))}`, { explanation: "Amplitude = |b|" })
}

function amplitudeRange(b: number, c: number): string {
    const radius: number = abs(b)
    return `∈ [${decimalOptions(subtract(c, radius))}, ${decimalOptions(add(c, radius))}]`
}

async function verticalAsymptote(a = 0): Promise<void> {
    const label = tr("analyze.verticalAsymptote")
    a === 0
        ? await notify(`${label} ∄`, { explanation: tr("analyze.noAsymptote") })
        : await notify(`${label} <var>x</var> = (π / 2 + n · π) / a, n ∈ ℤ`, { explanation: `tan(a · <var>x</var>) ${tr("analyze.undefinedAsymptote")} cos(a · <var>x</var>) = 0, ${tr("analyze.ie")} a · <var>x</var> = π / 2 + n · π` })
}

async function signTrig(): Promise<void> {
    await notify(tr("analyze.singNotTrigonometric"), { explanation: tr("algebra.underConstruction"), type: "warning" })
}

async function signConstant({ c = current("c") }: NumericCoefficientsFor<"c"> = {}): Promise<void> {
    const sign: Sign | "=" = c === 0 ? "=" : c > 0 ? "&lt;" : "&gt;"
    await notify(`ƒ(<var>x</var>) ${sign} 0, ∀ <var>x</var> ∈ ℝ`, { explanation: `c ${sign} 0 ⇒ ƒ(<var>x</var>) ${sign} 0 ⇒ ∀ <var>x</var> ∈ ℝ` })
}

async function signAffine({ b = current("b"), c = current("c") }: NumericCoefficientsFor<"b" | "c"> = {}): Promise<void> {
    const sign: Sign = b > 0 ? "&lt;" : "&gt;"
    await notify(rootSigns(sign, formatReal(calculateRoot({ a: 0, b, c }))), { explanation: `b ${sign} 0 ⇒ ƒ(<var>x</var>) ${tr(b > 0 ? "analyze.increasing" : "analyze.decreasing")}` })
}

function rootSigns(sign: Sign, root: string): string {
    return `ƒ(<var>x</var>) > 0 ${tr("analyze.if")} <var>x</var> ${sign} ${root}<br>ƒ(<var>x</var>) = 0 ${tr("analyze.in")} <var>x</var> = ${root}<br>ƒ(<var>x</var>) < 0 ${tr("analyze.if")} <var>x</var> ${sign === "&lt;" ? "&gt;" : "&lt;"} ${root}`
}

async function signQuadratic({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const sign: Sign = a > 0 ? "&lt;" : "&gt;",
        [Δ, r1, r2] = calculateDelta({ a, b, c }),
        [x1, x2] = [formatReal(r1), formatReal(r2)]

    if (Δ < 0) await notify(`ƒ(<var>x</var>) ${sign} 0, ∀ <var>x</var> ∈ ℝ`, { explanation: `a ${sign} 0 ∧ Δ < 0 ⇒ ƒ(<var>x</var>) ${sign} 0, ∀ <var>x</var> ∈ ℝ` })
    else if (Δ === 0) await notify(`ƒ(<var>x</var>) ${sign} 0, ${tr("analyze.exceptIn")} <var>x</var> = ${x1}`, { explanation: `a ${sign} 0 ∧ Δ = 0 ⇒ ƒ(<var>x</var>) ${sign} 0, <var>x</var> ≠ ${x1}` })
    else {
        const inside = `${x1} < x < ${x2}`,
            outside = `x < ${x1} ∨ x > ${x2}`,
            [positive, negative] = a < 0 ? [inside, outside] : [outside, inside]
        await notify(`ƒ(<var>x</var>) > 0 ${tr("analyze.if")} ${positive}<br>ƒ(<var>x</var>) = 0 ${tr("analyze.in")} <var>x</var>₁ = ${x1} ∨ <var>x</var>₂ = ${x2}<br>ƒ(<var>x</var>) < 0 ${tr("analyze.if")} ${negative}`, { explanation: `a ${sign} 0 ∧ Δ > 0` })
    }
}

async function signExponential({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const exponent: number | null = finite(negate(c) / b)

    if (exponent != null && exponent > 0) {
        const sign: Sign = (a < 1 && b < 0) || (a > 1 && b > 0) ? "&lt;" : "&gt;"
        await notify(rootSigns(sign, formatReal(calculateRoot({ a, b, c }, "exp"))), { explanation: `${sign === "&lt;" ? "(a < 1 ∧ b < 0) ∨ (a > 1 ∧ b > 0)" : "(a > 1 ∧ b < 0) ∨ (a < 1 ∧ b > 0)"} ∧ (−c) / b > 0` })
    } else {
        const sign: Sign = b > 0 ? "&lt;" : "&gt;"
        await notify(`ƒ(<var>x</var>) ${sign} 0, ∀ <var>x</var> ∈ ℝ`, { explanation: `${tr("analyze.accordingTo")} b ${sign} 0 ∧ (−c) / b ≤ 0` })
    }
}

async function signLogarithmic({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const sign: Sign = (a < 1 && b < 0) || (a > 1 && b > 0) ? "&lt;" : "&gt;"
    await notify(rootSigns(sign, formatReal(calculateRoot({ a, b, c }, "log"))), { explanation: sign === "&lt;" ? "(a < 1 ∧ b < 0) ∨ (a > 1 ∧ b > 0)" : "(a > 1 ∧ b < 0) ∨ (a < 1 ∧ b > 0)" })
}

const BASE_OPTIONS: TranslationKey[] = ["analyze.options.domain", "analyze.options.range", "analyze.options.xIntersection", "analyze.options.yIntersection", "analyze.options.xValues", "analyze.options.yValues", "analyze.options.signAnalysis", "analyze.options.functionEquations"]

export async function resolveConstant({ c = current("c") }: NumericCoefficientsFor<"c"> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a: 0, b: 0, c }
    await resolveFunction(coefs)

    await runAnalysisMenu(coefs, "poly", [], {
        1: { 1: async () => domain(), 2: async () => range(`= ${decimalOptions(coefs.c)}`, "", tr("analyze.constantValue")), 3: async () => xAxis("constant", decimalOptions(coefs.c)), 4: async () => yAxis(coefs.c, "c", "c"), 5: async () => resolveXValues(coefs) },
        2: { 1: async () => resolveYValues(coefs), 2: async () => resolveSign(coefs), 3: async () => saveEquations(coefs) },
    })
}

export async function resolveAffine({ b = current("b"), c = current("c") }: NumericCoefficientsFor<"b" | "c"> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a: 0, b, c }
    await resolveFunction(coefs)

    const root: number | null = calculateRoot(coefs)

    await runAnalysisMenu(coefs, "poly", ["analyze.options.slope", "analyze.options.root"], {
        1: { 1: async () => curve(0, coefs.b), 2: async () => showRoot(root, "(−c) / b"), 3: async () => domain(), 4: async () => range(), 5: async () => xAxis(root, "(−c) / b") },
        2: { 1: async () => yAxis(coefs.c, "b<var>x</var> + c", "c"), 2: async () => resolveXValues(coefs), 3: async () => resolveYValues(coefs), 4: async () => resolveSign(coefs), 5: async () => saveEquations(coefs) },
    })
}

export async function resolveQuadratic({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a, b, c }
    await resolveFunction(coefs)

    const [Δ, r1, r2] = calculateDelta(coefs),
        [x1, x2] = [formatReal(r1), formatReal(r2)],
        [vx, vy] = vertex(coefs.a, coefs.b, Δ),
        [xV, yV] = [formatReal(vx), formatReal(vy)]

    await runAnalysisMenu(coefs, "poly", ["analyze.options.concavity", "analyze.options.root", "analyze.options.vertex"], {
        1: {
            1: async () => curve(coefs.a),
            2: async () => showDelta(Δ, `${tr("analyze.noRoots")}<br>${complexRoots(coefs.a, coefs.b, Δ)}`, tr("analyze.oneRoot", { x: x1 }), tr("analyze.twoRoots", { x1, x2 })),
            3: async (): Promise<void> => {
                await notify(tr("analyze.vertexPoint", { p1: xV, p2: yV }), { explanation: tr("analyze.vertexExp") })
            },
            4: async () => domain(),
            5: async () => (coefs.a > 0 ? range(`∈ [${yV}, ∞)`, tr("analyze.betweenVertexInfinity")) : range(`∈ (−∞, ${yV}]`, tr("analyze.betweenInfinityVertex"))),
        },
        2: {
            1: async () => showDelta(Δ, tr("analyze.noIntersectionXAxis"), tr("analyze.oneIntersectionXAxis", { p: x1 }), tr("analyze.twoIntersectionsXAxis", { p1: x1, p2: x2 })),
            2: async () => yAxis(coefs.c, "a<var>x</var>² + b<var>x</var> + c", "c"),
            3: async () => resolveXValues(coefs),
            4: async () => resolveYValues(coefs),
            5: async () => resolveSign(coefs),
        },
        3: { 1: async () => saveEquations(coefs) },
    })
}

export async function resolveExponential({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a, b, c }
    await resolveFunction(coefs, "exp")

    const root: number | null = calculateRoot(coefs, "exp")

    await runAnalysisMenu(coefs, "exp", ["analyze.options.curve", "analyze.options.root", "analyze.options.horizontalAsymptote"], {
        1: {
            1: async () => curve(coefs.a, coefs.b, "exp"),
            2: async () => showRoot(root, "ln((−c) / b) / ln(a)", "(−c) / b ≤ 0"),
            3: async () => notify(tr("analyze.horizontalAsymptotePoint", { y: decimalOptions(coefs.c) }), { explanation: "y = c" }),
            4: async () => domain(),
            5: async () => (coefs.b > 0 ? range(`∈ (${decimalOptions(coefs.c)}, ∞)`, tr("analyze.betweenCInfinity")) : range(`∈ (-∞, ${decimalOptions(coefs.c)})`, tr("analyze.betweenInfinityC"))),
        },
        2: { 1: async () => xAxis(root, "ln((−c) / b) / ln(a)", "(−c) / b ≤ 0"), 2: async () => yAxis(add(coefs.b, coefs.c), "b × aˣ + c", "b + c"), 3: async () => resolveXValues(coefs, "exp"), 4: async () => resolveYValues(coefs, "exp"), 5: async () => resolveSign(coefs, "exp") },
        3: { 1: async () => saveEquations(coefs, "exp") },
    })
}

export async function resolveLogarithmic({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a, b, c }
    await resolveFunction(coefs, "log")

    const root: number | null = calculateRoot(coefs, "log")

    await runAnalysisMenu(coefs, "log", ["analyze.options.curve", "analyze.options.root"], {
        1: { 1: async () => curve(coefs.a, coefs.b, "exp"), 2: async () => showRoot(root, "a⁽⁻ᶜ⁄ᵇ⁾"), 3: async () => domain("> 0", "x ≤ 0 ⇒ logₐ(x) ∉ ℝ"), 4: async () => range(), 5: async () => xAxis(root, "a⁽⁻ᶜ⁄ᵇ⁾") },
        2: { 1: async () => yAxis("∄", "b × logₐ(x) + c", "x = 0 ⇒ logₐ(x) ∉ ℝ"), 2: async () => resolveXValues(coefs, "log"), 3: async () => resolveYValues(coefs, "log"), 4: async () => resolveSign(coefs, "log"), 5: async () => saveEquations(coefs, "log") },
    })
}

export async function resolveSine({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a, b, c }
    await resolveFunction(coefs, "sin")

    await runAnalysisMenu(coefs, "sin", ["analyze.options.amplitude", "analyze.options.period"], {
        1: {
            1: async () => amplitude(coefs.b),
            2: async () => showPeriod(coefs.a),
            3: async () => domain(),
            4: async () => range(amplitudeRange(coefs.b, coefs.c), "", "−|b| + c ≤ y ≤ |b| + c"),
            5: async () => xAxis(round(toUnit(Math.asin(negate(coefs.c) / coefs.b)) / coefs.a), "arcsin(−c / b) / a", `|(−c / b)| > 1, ${tr("analyze.withoutRoot")}`),
        },
        2: { 1: async () => yAxis(coefs.c, "b × sin(a · <var>x</var>) + c", "c"), 2: async () => resolveXValues(coefs, "sin"), 3: async () => resolveYValues(coefs, "sin"), 4: async () => resolveSign(coefs, "sin"), 5: async () => saveEquations(coefs, "sin") },
    })
}

export async function resolveCosine({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a, b, c }
    await resolveFunction(coefs, "cos")

    await runAnalysisMenu(coefs, "cos", ["analyze.options.amplitude", "analyze.options.period"], {
        1: {
            1: async () => amplitude(coefs.b),
            2: async () => showPeriod(coefs.a),
            3: async () => domain(),
            4: async () => range(amplitudeRange(coefs.b, coefs.c), "", "−|b| + c ≤ y ≤ |b| + c"),
            5: async () => xAxis(round(toUnit(Math.acos(negate(coefs.c) / coefs.b)) / coefs.a), "arccos(−c / b) / a", `|(−c / b)| > 1, ${tr("analyze.withoutRoot")}`),
        },
        2: { 1: async () => yAxis(add(coefs.b, coefs.c), "b × cos(a · <var>x</var>) + c", "b + c"), 2: async () => resolveXValues(coefs, "cos"), 3: async () => resolveYValues(coefs, "cos"), 4: async () => resolveSign(coefs, "cos"), 5: async () => saveEquations(coefs, "cos") },
    })
}

export async function resolveTangent({ a = current("a"), b = current("b"), c = current("c") }: NumericCoefficientsFor<Variable> = {}): Promise<void> {
    const coefs: NumericCoefficients = { a, b, c }
    await resolveFunction(coefs, "tan")

    await runAnalysisMenu(coefs, "tan", ["analyze.options.verticalAsymptote", "analyze.options.period"], {
        1: { 1: async () => verticalAsymptote(coefs.a), 2: async () => showPeriod(coefs.a, true), 3: async () => domain(), 4: async () => range(), 5: async () => xAxis(round(toUnit(Math.atan(negate(coefs.c)) / coefs.b) / coefs.a), "arctan(−c / b) / a") },
        2: { 1: async () => yAxis(coefs.c, "b × tan(a · <var>x</var>) + c", "c"), 2: async () => resolveXValues(coefs, "tan"), 3: async () => resolveYValues(coefs, "tan"), 4: async () => resolveSign(coefs, "tan"), 5: async () => saveEquations(coefs, "tan") },
    })
}

async function runAnalysisMenu(coefs: NumericCoefficients, kind: FunctionType, extraOptions: TranslationKey[], pageActions: Record<number, Record<number, MenuAction>>): Promise<void> {
    const options: string[] = [...extraOptions, ...BASE_OPTIONS].map(key => tr(key)),
        total = Math.max(1, Math.ceil(options.length / 5)),
        list: string[] = [...options, ...Array.from({ length: total * 5 - options.length }, () => "---")]
    let page = 1,
        limit = 0

    do {
        page = Math.min(Math.max(page, 1), total)
        const currentPage = page,
            answer = await rangeOptions(
                `=== ${tr("ui.menu")} ===<br>${tr("ui.page", { page: currentPage, total })}<br>${tr("main.whatWant")}${Array.from({ length: 5 }, (_, index) => `<br>${index + 1} = ${list.at(index + 5 * (currentPage - 1))}`).join("")}` +
                    `<hr>6 = ${tr("main.review")} | 7 = ${tr("main.change")} | 8 = ${tr("commands.previous")} | 9 = ${tr("commands.next")} | 0 = ${tr("commands.back")}`,
                { commands: true, max: 9, min: 0 },
            )

        if (isValidCommand(answer)) {
            State.loop = "on"
            State.keepChoice = "on"
            return
        }

        if (answer === 0 || answer === 7) {
            State.askCoeffs = answer === 7 ? "on" : "off"
            State.loop = "on"
            return
        }

        if (answer === 8 || answer === 9) {
            page += answer === 8 ? -1 : 1
            continue
        }

        const actions = pageActions[currentPage],
            action = actions?.[answer],
            result = action ? await action() : null
        if (result !== "result" && result != null) return
        if (answer === 6) await resolveFunction(coefs, kind, true)
    } while (!(await hasExceededLimit(limit++)))

    State.loop = "on"
}
