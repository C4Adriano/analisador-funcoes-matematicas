import { Config } from "./config.js"

export function round(value: number, places?: Places): number
export function round(value: number | null, places?: Places): number | null
export function round(value: number | null, places: Places = Config.decimalPlaces): number | null {
    if (value == null || !Number.isFinite(value)) return null
    if (value === 0) return 0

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
        pow = exponent - fractionPart.length,
        shift = pow + places
    if (shift >= 0) return value

    const integerPart = decimalIndex === -1 ? text : text.slice(0, decimalIndex),
        digitsText = `${integerPart}${fractionPart}`
    if (-shift > digitsText.length) return 0

    const digits = BigInt(digitsText),
        divisor = 10n ** BigInt(-shift),
        remainder = digits % divisor,
        half = divisor / 2n

    let rounded = digits / divisor

    if (sign === "-" ? remainder > half : remainder >= half) rounded++

    if (rounded === 0n) return 0

    return Number(`${sign}${rounded}e-${places}`)
}

export function ln(value: number): number {
    return Math.log(value)
}

export function log(value: number, base: number): number {
    return base === 10 ? Math.log10(value) : base === 2 ? Math.log2(value) : ln(value) / ln(base)
}
