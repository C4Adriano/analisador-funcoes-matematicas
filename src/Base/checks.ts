export function isText(value: unknown): value is string {
    return typeof value === "string" && value.trim() !== ""
}

export function isNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value)
}

export function isInInterval(value = 0, interval: readonly [number, number] | readonly [number, number, number, number] = [0, 1]): boolean {
    return interval.some((min, index) => index % 2 === 0 && min <= value && value <= (interval.at(index + 1) ?? min))
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value != null && !Array.isArray(value)
}
