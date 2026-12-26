export function isText(value: "" | NonText): false
export function isText(value: string): boolean
export function isText(value: unknown): value is string
export function isText(value: unknown): value is string {
    return typeof value === "string" && value.trim() !== ""
}

export function isNumber(value: NonNumber): false
export function isNumber<T extends number>(value: T): number extends T ? boolean : true
export function isNumber(value: unknown): value is number
export function isNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value)
}

export function isInInterval(value: number, [min, max]: readonly [number, number]): boolean {
    return min <= value && value <= max
}

export function isRecord(value: NonRecord): false
export function isRecord(value: object): true
export function isRecord(value: unknown): value is Record<string, unknown>
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value != null && !Array.isArray(value)
}

export function isValidCommand(value: NonText): false
export function isValidCommand(value: CommandNames): true
export function isValidCommand(value: unknown): value is CommandNames
export function isValidCommand(value: unknown): value is CommandNames {
    return isText(value) && ["config", "exit", "start", "review", "history", "change"].includes(value)
}

export function isLogBase(value: 1): false
export function isLogBase(value: number): boolean
export function isLogBase(value: number): boolean {
    return value > 0 && value !== 1
}

export function isInvalid(value: NonRecord): false
export function isInvalid(value: Invalid): true
export function isInvalid(value: unknown): value is Invalid
export function isInvalid(value: unknown): value is Invalid {
    return isRecord(value) && "kind" in value && value["kind"] === "invalid" && "reason" in value
}
