import { isNumber } from "./checks.ts"
import { Config } from "./config.ts"

type Rounded<T extends number | null> = T extends 0 ? 0 : T extends null ? null : number

export function round<T extends number | null>(value: T, places: Places = Config.decimalPlaces): Rounded<T> {
    if (value == null || !isNumber(value)) return null as Rounded<T>
    if (value === 0) return 0 as Rounded<T>

    let text = String(value),
        sign: "+" | "-" = "+"

    if (text.startsWith("-")) {
        sign = "-"
        text = text.slice(1)
    }

    const exponentIndex = text.indexOf("e")
    let exponent = 0

    if (exponentIndex !== -1) {
        exponent = Number(text.slice(exponentIndex + 1))
        text = text.slice(0, exponentIndex)
    }

    const decimalIndex = text.indexOf("."),
        fractionPart = decimalIndex === -1 ? "" : text.slice(decimalIndex + 1),
        shift = exponent - fractionPart.length + places
    if (shift >= 0) return value as unknown as Rounded<T>

    const digitsText = `${decimalIndex === -1 ? text : text.slice(0, decimalIndex)}${fractionPart}`
    if (-shift > digitsText.length) return 0 as Rounded<T>

    const digits = BigInt(digitsText),
        divisor = 10n ** BigInt(-shift),
        remainder = digits % divisor,
        half = divisor / 2n

    let rounded = digits / divisor

    if (sign === "-" ? remainder > half : remainder >= half) rounded++

    if (rounded === 0n) return 0 as Rounded<T>

    return Number(`${sign}${rounded}e-${places}`) as Rounded<T>
}

export function log(value: number, base = Math.E): number {
    return base === Math.E ? Math.log(value) : base === 10 ? Math.log10(value) : base === 2 ? Math.log2(value) : Math.log(value) / Math.log(base)
}
