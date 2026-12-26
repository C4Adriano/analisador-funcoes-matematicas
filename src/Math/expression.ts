import { isInvalid, isNumber, isText } from "../Base/checks.ts"
import { callFunction, complex, isFunctionName, operate, real, SUFFIXES } from "../Base/quantity.ts"
import { decimal } from "../Lang/writing.ts"

const UNKNOWN_TOKEN = Symbol("unknownToken"),
    ROOT_ALIASES = new Map<string, string>([
        ["√", "sqrt"],
        ["raiz", "sqrt"],
        ["raizQ", "sqrt"],
        ["raizC", "cbrt"],
    ])

function unwrap(result: QuantityResult): Quantity {
    if (result.kind === "invalid") throw new Error("errors.incompatible", { cause: result })
    return result.value
}

export function evaluateExpression(expression = ""): ExpressionResult<typeof UNKNOWN_TOKEN> {
    const source = expression.replaceAll("í", "i")

    if (/[^ %\(\)*+\-.\/0-9A-Z^a-z°√]/v.test(source) || !isText(source)) return { kind: "invalid", error: null }

    let pos = 0
    const tokens = source
        // eslint-disable-next-line sonarjs/regex-complexity
        .matchAll(/(?:\d+\.?\d*|\.\d+)(?:e[+\-]?\d+)?|\*\*|√|[A-Za-z]+|\S/gv)
        .map((match): string | number => (/^\.?\d/v.test(match[0]) ? Number(match[0]) : match[0]))
        .toArray()

    function peek(): string | number | undefined {
        return tokens.at(pos)
    }

    function consume(): string | number | undefined {
        return tokens.at(pos++)
    }

    function parseGroup(): Quantity {
        consume()
        const value = parseExpression()
        if (consume() === ")") return value
        throw new Error("errors.error007")
    }

    function parsePrimary(): Quantity {
        const token = peek()

        if (token === "(") return parseGroup()

        if (isNumber(token)) {
            consume()
            const suffix = peek(),
                build = isText(suffix) ? SUFFIXES.get(suffix) : undefined
            if (build == null) return real(token)
            consume()
            return build(token)
        }

        if (token === "i") {
            consume()
            return complex(0, 1)
        }

        if (isText(token)) {
            const name = ROOT_ALIASES.get(token) ?? token
            if (isFunctionName(name)) {
                consume()
                if (peek() !== "(") throw new Error("errors.error008")
                return unwrap(callFunction(name, parseGroup()))
            }
        }

        if (isText(token) && /^[A-Za-z√]+$/v.test(token)) throw new Error("unknown token", { cause: UNKNOWN_TOKEN })

        throw new Error("errors.error009")
    }

    function parsePercent(): Quantity {
        let value = parsePrimary()
        while (peek() === "%") {
            consume()
            value = unwrap(operate("/", value, real(100)))
        }
        return value
    }

    function parsePower(): Quantity {
        const base = parsePercent()
        if (peek() !== "^" && peek() !== "**") return base

        consume()
        return unwrap(operate("^", base, parseUnary()))
    }

    function parseUnary(): Quantity {
        const token = peek()
        if (token === "-" || token === "+") {
            consume()
            return token === "-" ? unwrap(operate("*", real(-1), parseUnary())) : parseUnary()
        }
        return parsePower()
    }

    function parseBinaryLeft(next: () => Quantity, ops: Operator[]): Quantity {
        let value = next()
        while (isText(peek()) && ops.includes(peek() as Operator)) {
            value = unwrap(operate(consume() as Operator, value, next()))
        }
        return value
    }

    function parseTerm(): Quantity {
        return parseBinaryLeft(parseUnary, ["*", "/"])
    }

    function parseExpression(): Quantity {
        return parseBinaryLeft(parseTerm, ["+", "-"])
    }

    let result: Quantity
    try {
        result = parseExpression()
    } catch (error) {
        if (!Error.isError(error)) return { kind: "invalid", error: null }
        if (error.cause === UNKNOWN_TOKEN) return { kind: "symbol", name: UNKNOWN_TOKEN }
        return { kind: "invalid", error: isInvalid(error.cause) ? error.cause : null }
    }

    return pos === tokens.length ? { kind: "valid", value: result } : { kind: "invalid", error: null }
}

export function evaluateNumber(text: string): number | null {
    const result = evaluateExpression(decimal(text, { type: "number" }))

    return result.kind === "valid" && result.value.kind === "real" && isNumber(result.value.value) ? result.value.value : null
}
