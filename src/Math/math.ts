import { isNumber, isText } from "../Base/checks.ts"
import { emitChange } from "../Base/events.ts"
import { round } from "../Base/numeric.ts"
// eslint-disable-next-line @typescript-eslint/no-restricted-imports
import { readRow, writeRow } from "../Data/profile.ts"
import { type AlgebraIO, variables } from "./algebra.ts"

const FUNCTION_TYPES = new Set<FunctionType>(["poly", "exp", "log", "sin", "cos", "tan", "csc", "sec", "cot"]),
    DEFAULT_FUNCTION = { a: "a", b: "b", c: "c", type: "poly" } as const satisfies { type: FunctionType } & NamedCoefficients

function isFunctionType(value: FunctionType): true
function isFunctionType(value: NonText): false
function isFunctionType(value: unknown): value is FunctionType
function isFunctionType(value: unknown): value is FunctionType {
    return isText(value) && FUNCTION_TYPES.has(value as FunctionType)
}

function parseSavedCoef<T extends Variable>(raw: unknown, variable: T): NamedCoefficient<T> | null {
    return raw === variable ? variable : isNumber(Number(raw)) ? Number(raw) : null
}

export function settleCoef<T extends Variable>(value: NamedCoefficient<T>): NamedCoefficient<T> {
    return isNumber(value) ? round(value) : value
}

export class MathFunction {
    public type: FunctionType
    public a: NamedCoefficient<"a">
    public b: NamedCoefficient<"b">
    public c: NamedCoefficient<"c">

    public constructor({ type = DEFAULT_FUNCTION.type, a = DEFAULT_FUNCTION.a, b = DEFAULT_FUNCTION.b, c = DEFAULT_FUNCTION.c }: Partial<NamedCoefficients> & { type?: FunctionType } = {}) {
        this.type = type
        this.a = a
        this.b = b
        this.c = c
    }

    public get numericA(): number {
        return Number(this.a)
    }

    public get numericB(): number {
        return Number(this.b)
    }

    public get numericC(): number {
        return Number(this.c)
    }

    public get numericCoefs(): boolean {
        return isNumber(this.numericA) && isNumber(this.numericB) && isNumber(this.numericC)
    }

    public get variableCoefs(): boolean {
        return this.a === "a" || this.b === "b" || this.c === "c"
    }

    public get isConstant(): boolean {
        return this.numericA === 0 && this.numericB === 0
    }

    public get isAffine(): boolean {
        return this.numericA === 0 && this.numericB !== 0
    }

    public get isValidExpLog(): boolean {
        return isNumber(this.numericA) && this.numericA > 0 && this.numericA !== 1 && this.numericB !== 0
    }

    public get isConstantExpLog(): boolean {
        return this.numericA === 0 || this.numericA === 1 || this.numericB === 0
    }

    public get isInvalidExpLog(): boolean {
        return !isNumber(this.numericA) || this.numericA < 0
    }

    public get isValidTrig(): boolean {
        return this.numericA !== 0 && this.numericB !== 0
    }

    public get isConstantTrig(): boolean {
        return this.numericA === 0 || this.numericB === 0
    }

    public async resolveCoefs(solved: NamedCoefficients): Promise<void> {
        this.a = settleCoef<"a">(solved.a)
        this.b = settleCoef<"b">(solved.b)
        this.c = settleCoef<"c">(solved.c)

        await this.save()
    }

    public async refreshCoefs(io: AlgebraIO): Promise<void> {
        this.a = await variables(io, "a")
        this.b = await variables(io, "b")
        this.c = await variables(io, "c")

        await this.save()
    }

    public toCoefficients(): NamedCoefficients {
        return { a: this.a, b: this.b, c: this.c }
    }

    public toNumericCoefficients(): NumericCoefficients {
        const a = this.numericA,
            b = this.numericB,
            c = this.numericC

        if (!isNumber(a) || !isNumber(b) || !isNumber(c)) {
            throw new Error("Function coefficients must be finite numbers")
        }

        return { a, b, c }
    }

    public async save(): Promise<void> {
        emitChange()

        await writeRow("funcs", { func_type: this.type, value_a: isNumber(this.a) ? this.a : null, value_b: isNumber(this.b) ? this.b : null, value_c: isNumber(this.c) ? this.c : null })
    }

    public async load(): Promise<LoadOptions> {
        const row: Record<string, unknown> | null = await readRow("funcs")

        return row == null ? "empty" : this.#apply({ a: row["value_a"] ?? "a", b: row["value_b"] ?? "b", c: row["value_c"] ?? "c", type: row["func_type"] })
    }

    public reset(): void {
        this.a = DEFAULT_FUNCTION.a
        this.b = DEFAULT_FUNCTION.b
        this.c = DEFAULT_FUNCTION.c
        this.type = DEFAULT_FUNCTION.type
    }

    #apply(values: Readonly<Record<"a" | "b" | "c" | "type", unknown>>): LoadOptions {
        const a = parseSavedCoef(values.a, "a"),
            b = parseSavedCoef(values.b, "b"),
            c = parseSavedCoef(values.c, "c"),
            type: unknown = values.type

        if (!isNumber(a) || !isNumber(b) || !isNumber(c) || !isFunctionType(type)) return "corrupted"

        this.a = a
        this.b = b
        this.c = c
        this.type = type

        return "loaded"
    }
}
