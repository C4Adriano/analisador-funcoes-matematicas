/// <reference types="vite/client" />
import type { PLACES, PRECISIONS } from "./Base/quantity.ts"
import type PtBR from "./Lang/i18n/pt-BR.ts"

declare global {
    type NonText = number | boolean | bigint | symbol | object | null | undefined
    type NonNumber = string | boolean | bigint | symbol | object | null | undefined
    type NonRecord = string | number | boolean | bigint | symbol | readonly unknown[] | ((...args: never[]) => unknown) | null | undefined

    type Places = (typeof PLACES)[number]
    type Precision = (typeof PRECISIONS)[number]

    type Variable = "a" | "b" | "c"

    type NamedCoefficient<Name extends Variable = Variable> = number | Name
    type NamedCoefficients = { [Name in Variable]: NamedCoefficient<Name> }
    type NamedCoefficientsFor<K extends Variable> = Partial<Pick<NamedCoefficients, K>>
    type NumericCoefficients = Record<Variable, number>
    type NumericCoefficientsFor<K extends Variable> = Partial<Pick<NumericCoefficients, K>>

    interface Point {
        x: number
        y: number
    }
    type PointPairReturn<T extends 1 | 2 | 3 = 1> = T extends 1 ? [Point] : T extends 2 ? [Point, Point] : [Point, Point, Point]
    type LinearBasis = Record<string, (x: number) => number | null>

    type TrigonometricName = "sin" | "cos" | "tan" | "csc" | "sec" | "cot"
    type TrigonometricFunction = TrigonometricName | ""
    type FunctionType = "poly" | "exp" | "log" | TrigonometricName

    type Toggle = "on" | "off"
    type AngleUnit = "deg" | "rad"
    type CommandNames = "change" | "config" | "exit" | "history" | "review" | "start"
    type DecimalSeparator = "comma" | "dot"
    type ExplicitMulti = Toggle | "zero" | "one"
    type Language = "pt-br" | "pt-pt" | "en-us" | "en-gb" | "es-419" | "es-es"
    type MessageType = "console" | "display" | "error" | "warning"
    type ShowFunction = Toggle | "changed"
    type TextCase = "default" | "uppercase" | "capitalized" | "lowercase"
    type LoadOptions = "loaded" | "empty" | "corrupted"

    type ValueTypeName = "string" | "number"

    interface BaseOptions {
        explanation?: string
        places?: Places
    }

    interface TypedOptions<T extends ValueTypeName = ValueTypeName> extends BaseOptions {
        type?: T
    }

    interface NumericOptions<T extends ValueTypeName = ValueTypeName> extends TypedOptions<T> {
        precision?: Precision
        shouldRound?: boolean
    }

    interface InputOptions<T extends ValueTypeName = ValueTypeName> extends TypedOptions<T> {
        placeholder?: string
        commands?: boolean
    }

    interface RangeOptions extends BaseOptions {
        commands?: boolean
        max?: number
        min?: number
    }

    type PathsOf<T> = T extends string ? never : { [K in keyof T & string]: T[K] extends string ? K : T[K] extends readonly unknown[] ? never : `${K}.${PathsOf<T[K]>}` }[keyof T & string]
    type TranslationKey = PathsOf<typeof PtBR>
    type ResolveValue<T, P extends string> = P extends `${infer Head}.${infer Rest}` ? (Head extends keyof T ? ResolveValue<T[Head], Rest> : never) : P extends keyof T ? T[P] : never
    type ExtractPlaceholders<S extends string> = S extends `${string}{${infer Parameter}}${infer Rest}` ? Parameter | ExtractPlaceholders<Rest> : never
    type PlaceholdersOf<K extends TranslationKey> = ExtractPlaceholders<ResolveValue<typeof PtBR, K> & string>
    type ParametersOf<K extends TranslationKey> = [PlaceholdersOf<K>] extends [never] ? undefined : Record<PlaceholdersOf<K>, string | number>
    type ParametersFor<K extends TranslationKey> = Record<PlaceholdersOf<K>, string | number>
    type TranslationParameters<K extends TranslationKey = TranslationKey> = K extends TranslationKey ? (ParametersOf<K> extends undefined ? [key: K] : [key: K, params: ParametersOf<K>]) : never
    type Translated<K extends TranslationKey> = ResolveValue<typeof PtBR, K>
    type KeysWithoutParameters = { [K in TranslationKey]: [PlaceholdersOf<K>] extends [never] ? K : never }[TranslationKey]
    type EscapeChar<C extends string> = C extends "&" ? "&amp;" : C extends "<" ? "&lt;" : C extends ">" ? "&gt;" : C extends '"' ? "&quot;" : C extends "'" ? "&#39;" : C
    type EscapeHtml<S extends string, Accumulated extends string = ""> = S extends `${infer Head}${infer Tail}` ? EscapeHtml<Tail, `${Accumulated}${EscapeChar<Head>}`> : `${Accumulated}${S}`
    type FillPlaceholders<S extends string, P extends Record<string, string | number>, Accumulated extends string = ""> = S extends `${infer Head}{${infer Name}}${infer Rest}`
        ? FillPlaceholders<Rest, P, `${Accumulated}${Head}${Name extends keyof P ? EscapeHtml<`${P[Name]}`> : `{${Name}}`}`>
        : `${Accumulated}${S}`
    type KeysWithParameters = Exclude<TranslationKey, KeysWithoutParameters>
    type TranslatedWith<K extends TranslationKey, P extends Record<string, string | number>> = FillPlaceholders<Translated<K> & string, P>

    type SimpleResult<TValue = unknown> = { kind: "valid"; value: TValue } | { kind: "invalid" }
    type NotedResult<TValue = unknown, TError = Extract<TranslationKey, `errors.${string}`>> = SimpleResult<TValue> | { kind: "note"; value: TValue; note: TError }

    type Kind = "real" | "complex" | "angle"
    type Operator = "+" | "-" | "*" | "/" | "^"
    type FunctionName = "sin" | "cos" | "tan" | "atan" | "abs" | "arg" | "conj" | "sqrt" | "cbrt"

    interface RealQuantity {
        kind: "real"
        value: number
    }

    interface ComplexQuantity {
        kind: "complex"
        re: number
        im: number
    }

    interface AngleQuantity {
        kind: "angle"
        radians: number
    }

    type Quantity = RealQuantity | ComplexQuantity | AngleQuantity
    type Builder = (value: number) => Quantity

    interface Invalid {
        kind: "invalid"
        reason: "incompatible" | "divZero"
        operator: Operator | FunctionName
        left: Kind
        right: Kind | null
    }

    type QuantityResult = Invalid | { kind: "valid"; value: Quantity }
    type ExpressionError = Invalid | { kind: "notReal"; actual: Kind }
    type ExpressionResult<Name extends symbol> = { kind: "valid"; value: Quantity } | { kind: "symbol"; name: Name } | { kind: "invalid"; error: Invalid | null }

    interface ImportMetaEnv {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        readonly VITE_SUPABASE_URL: string
        // eslint-disable-next-line @typescript-eslint/naming-convention
        readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
    }

    type ErrorCode = "auth" | "config" | "database" | "network" | "validation"

    interface Outcome<T> {
        data: T
        error: { message: string } | null
    }

    type Result<T> = { ok: true; value: T } | { ok: false; error: { code: ErrorCode; message: string } }
}
